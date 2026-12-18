import { expect, it } from "vitest";
import { models } from "../src/catalogue";
import {
  estimate,
  taskLabels,
  toMicros,
  workloadsSchema,
  type EngineOptions,
  type Workload,
} from "../src/engine";

const base: Workload = {
  provider: "OpenAI",
  model_id: "gpt-6.3-astra",
  requests: 1000,
  input_tokens: 2000,
  output_tokens: 100,
  task: "classification",
  quality: "general",
  prefix_bps: 0,
  delay_bps: 0,
};
function forModel(id: string, changes: Partial<Workload> = {}): Workload {
  const m = models.find((m) => m.id === id)!;
  return { ...base, model_id: id, provider: m.provider, ...changes };
}
function keep(
  id: string,
  patch: Partial<Workload> = {},
  options: EngineOptions = {},
) {
  return estimate([forModel(id, patch)], options).lines[0]!.scenarios.keep;
}
const mixed = { ...base, prefix_bps: 5000, delay_bps: 5000 };

it("prices each baseline and aggregates two independent workloads", () => {
  const small = forModel("ministral-3b-2512", { quality: "cheapest" });
  const result = estimate([base, small]);
  // 2M input + 0.1M output, once at 8/40 and once at 0.1/0.1.
  expect(result.lines.map((l) => l.currentMonthlyUsd)).toEqual([
    "20.00",
    "0.21",
  ]);
  expect(result).toMatchObject({
    currentMonthlyUsd: "20.21",
    optimizedMonthlyUsd: "0.46",
    monthlySavingsUsd: "19.75",
    annualSavingsUsd: "237.00",
  });
});
it("never counts the original model's cache or a rejected route after replacement", () => {
  const result = estimate([
    { ...base, quality: "cheapest", prefix_bps: 10000 },
  ]);
  const line = result.lines[0]!;
  expect(line.scenarios.keep.contributionsUsd.caching).toBe("5.60");
  expect(line.scenarios.routing).not.toBeNull();
  // A fully cached alternative can beat the cheapest list price.
  expect(line.selected).toBe("downgrade");
  expect(line.contributionsUsd.routing).toBe("0.00");
  expect(line.scenarios.downgrade!.segments[0]!.modelId).toBe(
    "claude-haiku-5-5",
  );
  expect(line.contributionsUsd.caching).toBe("0.065");
  expect(line.optimizedMonthlyUsd).toBe("0.185");
  const noCache = estimate([{ ...base, task: "chat", prefix_bps: 7500 }])
    .lines[0]!;
  expect(noCache.scenarios.keep.contributionsUsd.caching).toBe("4.20");
  expect(noCache.scenarios.downgrade!.segments[0]!.modelId).toBe(
    "mistral-small-2603",
  );
  expect(noCache.contributionsUsd.caching).toBe("0.00");
  expect(noCache.optimizedMonthlyUsd).toBe("0.36");
});
it("reconciles full migration, batch, cache and residual commitment to an independent bill", () => {
  // Haiku list 0.25. Sync: 0.075 ordinary, 0.03125 writes, 0.0025 reads.
  // Batch costs 0.054375 inclusive. Commitment saves 20% of 0.075.
  const r = estimate([mixed], { includeCommitment: true });
  expect(r.contributionsUsd).toEqual({
    downgrade: "19.75",
    routing: "0.00",
    batch: "0.0625",
    caching: "0.024375",
    committedCapacity: "0.015",
  });
  expect(r.optimizedMonthlyUsd).toBe("0.148125");
  expect(r.monthlySavingsUsd).toBe("19.851875");
  expect(r.annualSavingsUsd).toBe("238.2225");
  expect(r.commitment.monthlyWithoutCommitmentUsd).toBe("0.163125");
  expect(r.lines[0]!.scenarios.downgrade!.segments[0]!.pools[1]).toMatchObject({
    writes: 250,
    hits: 250,
    writeUsd: "0.015625",
    readUsd: "0.00125",
  });
});
it("routes only the pilot share while preserving the remaining model's prices", () => {
  const r = estimate([mixed], {
    includeCommitment: true,
    allowFullSwitch: false,
  });
  const line = r.lines[0]!;
  expect(line.selected).toBe("routing");
  expect(
    line.scenarios.routing!.segments.map((p) => [
      p.modelId,
      p.requests,
      p.delayable,
    ]),
  ).toEqual([
    [base.model_id, 700, 350],
    ["claude-haiku-5-5", 300, 150],
  ]);
  expect(r.contributionsUsd).toEqual({
    downgrade: "0.00",
    routing: "5.925",
    batch: "3.51875",
    caching: "0.0073125",
    committedCapacity: "1.4045",
  });
  expect(r.optimizedMonthlyUsd).toBe("9.1444375");
});
it("conserves whole requests across a non-divisible route and batch split", () => {
  const r = estimate([{ ...mixed, requests: 11, delay_bps: 3333 }], {
    allowFullSwitch: false,
  });
  const legs = r.lines[0]!.scenarios.routing!.segments;
  expect(legs.map((x) => [x.requests, x.delayable])).toEqual([
    [8, 3],
    [3, 0],
  ]);
  expect(
    estimate([{ ...mixed, requests: 1 }]).lines[0]!.scenarios.routing,
  ).toBeNull();
});
it("leaves capacity conditional on an already efficient line and discounts list only", () => {
  const row = forModel("ministral-3b-2512", { quality: "cheapest" });
  const r = estimate([row]);
  expect(r).toMatchObject({
    savingsBand: "already-efficient",
    monthlySavingsUsd: "0.00",
    commitment: {
      eligibleListUsd: "0.21",
      discountUsd: "0.042",
      monthlyWithCommitmentUsd: "0.168",
    },
  });
  expect(r.lines[0]!.scenarios.downgrade).toBeNull();
  expect(estimate([row], { includeCommitment: true }).optimizedMonthlyUsd).toBe(
    "0.168",
  );
  expect(
    estimate([{ ...row, delay_bps: 10000 }], { includeCommitment: true }),
  ).toMatchObject({
    optimizedMonthlyUsd: "0.105",
    commitment: { discountUsd: "0.00" },
  });
});
it("uses strict boundaries for the low- and high-savings messages", () => {
  // At $0.10 per million, batching 1,000 input tokens saves $0.00005 per call.
  const row = forModel("ministral-3b-2512", {
    input_tokens: 1000,
    output_tokens: 0,
    quality: "cheapest",
    delay_bps: 10000,
  });
  expect(
    [999999, 1000000, 20000000, 20000001].map(
      (requests) => estimate([{ ...row, requests }]).savingsBand,
    ),
  ).toEqual(["under-50", "standard", "standard", "over-1000"]);
});
it("ranks three eligible alternatives by token mix with reasons and stable ties", () => {
  const { alternatives } = estimate([base]).lines[0]!;
  expect(alternatives.map((q) => q.modelId)).toEqual([
    "claude-haiku-5-5",
    "gpt-6-luna",
    "mistral-small-2603",
  ]);
  for (const option of alternatives) {
    expect(option.tier).toBe("General");
    expect(option.reason).toContain("Classification/extraction");
    expect(option.tradeOff.length).toBeGreaterThan(40);
    expect(option.evidence).toMatch(/^https:/);
    expect(option.pricingSource).toMatch(/^https:/);
  }
  const outputHeavy = estimate([
    { ...base, task: "code", input_tokens: 1000, output_tokens: 6000 },
  ]);
  expect(outputHeavy.lines[0]!.alternatives[0]).toMatchObject({
    modelId: "openai/gpt-oss-20b",
    listMonthlyUsd: "2.33",
    inputPerMillionUsd: "0.17",
    outputPerMillionUsd: "0.36",
  });
});
it("never relaxes frontier quality to fill three seats or route easy traffic", () => {
  const r = estimate([{ ...base, task: "chat", quality: "frontier" }])
    .lines[0]!;
  expect(r.alternatives.map((a) => a.tier)).toEqual(["Frontier", "Frontier"]);
  expect(r.scenarios.routing).toBeNull();
  const missing = estimate([{ ...base, quality: "frontier" }]);
  expect(missing).toMatchObject({
    savingsBand: "needs-review",
    qualityReviewRequired: true,
  });
  expect(missing.lines[0]).toMatchObject({
    selected: "keep",
    alternatives: [],
    scenarios: { routing: null, downgrade: null },
  });
});
it("excludes previews from recommendations while allowing their cost as a baseline", () => {
  const r = estimate([
    forModel("qwen/qwen3.8-27b", { prefix_bps: 10000, delay_bps: 10000 }),
  ]).lines[0]!;
  expect(r.scenarios.keep.optimizedMonthlyUsd).toBe("2.00");
  expect(r.scenarios.keep.segments[0]!.batchNote).toContain("unsupported");
  expect(r.scenarios.routing).toBeNull();
  expect(r.warnings.join(" ")).toMatch(/Preview/);
});
it("enforces context, input-only limits and per-model output ceilings", () => {
  const g = "gemini-3.5-flash-lite";
  expect(
    keep(g, { input_tokens: 1048576, output_tokens: 65536 }),
  ).toBeDefined();
  expect(() =>
    keep("gemini-4-neon", { input_tokens: 1048576, output_tokens: 1 }),
  ).toThrow(/context/);
  expect(() =>
    keep("openai/gpt-oss-20b", { input_tokens: 10, output_tokens: 65537 }),
  ).toThrow(/Output/);
  const row = {
    ...base,
    task: "code" as const,
    input_tokens: 400000,
    output_tokens: 70000,
  };
  const r = estimate([row]).lines[0]!;
  for (const a of r.alternatives)
    expect(["Groq", "Google"]).not.toContain(a.provider);
  expect(r.alternatives).toHaveLength(3);
});
it("rejects bad identifiers, fields, fractions, shares and invalid workloads", () => {
  for (const patch of [
    { provider: "Groq" },
    { model_id: "missing" },
    { requests: 0 },
    { requests: 0.5 },
    { requests: 1e19 },
    { task: "other" },
    { quality: "ultra" },
    { input_tokens: -1 },
    { output_tokens: "1" },
    { prefix_bps: 10001 },
    { delay_bps: -1 },
    { input_tokens: 0, output_tokens: 0 },
    { input_tokens: 0, prefix_bps: 5 },
    { contact: "private" },
  ])
    expect(workloadsSchema.safeParse([{ ...base, ...patch }]).success).toBe(
      false,
    );
  for (const bad of [
    [],
    null,
    Array(101).fill(base),
    [base, { ...base, requests: NaN }],
  ])
    expect(() => estimate(bad)).toThrow();
  expect(() => estimate([base], { easyBps: 10000 })).toThrow();
  expect(() => estimate([base], { cacheHitBps: 10001 })).toThrow();
  expect(() =>
    estimate([base], { confirmedFlashLiteStorageHours: 0 }),
  ).toThrow();
});
it("keeps sub-microdollars through aggregation and rejects unsafe storage conversions", () => {
  const tiny = forModel("ministral-3b-2512", {
    quality: "cheapest",
    requests: 1,
    input_tokens: 1,
    output_tokens: 0,
  });
  const a = estimate(Array(10).fill(tiny));
  expect(a.lines[0]!.currentMonthlyUsd).toBe("0.0000001");
  expect(a.currentMonthlyUsd).toBe("0.000001");
  expect(toMicros(a.currentMonthlyUsd)).toBe(1);
  expect(toMicros("1.0000005")).toBe(1000001);
  const huge = estimate([{ ...base, requests: Number.MAX_SAFE_INTEGER }]);
  expect(huge.currentMonthlyUsd).toBe("180143985094819.82");
  expect(() => toMicros(huge.currentMonthlyUsd)).toThrow(RangeError);
});
it("applies long-prompt bands only above each boundary to all tokens", () => {
  for (const [id, boundary, standard, long] of [
    [base.model_id, 272000, "2.18", "4.358016"],
    ["claude-haiku-5-5", 100000, "0.01005", "0.0502505"],
  ] as const) {
    expect(
      keep(id, { requests: 1, input_tokens: boundary }).currentMonthlyUsd,
    ).toBe(standard);
    expect(
      keep(id, { requests: 1, input_tokens: boundary + 1 }).currentMonthlyUsd,
    ).toBe(long);
    expect(
      keep(id, { input_tokens: boundary + 1, prefix_bps: 10000 }).segments[0]!
        .band,
    ).toBe("long");
  }
});
it("honours OpenAI and Anthropic cache minima, misses and write premiums", () => {
  for (const [id, minimum] of [
    [base.model_id, 1024],
    ["claude-fable-5-2", 512],
  ] as const) {
    const patch = { prefix_bps: 10000, input_tokens: minimum };
    expect(
      keep(id, { ...patch, input_tokens: minimum - 1 }).contributionsUsd
        .caching,
    ).toBe("0.00");
    expect(keep(id, patch).segments[0]!.pools[0]).toMatchObject({
      prefixTokens: minimum,
      hits: 500,
      writes: 500,
    });
    expect(
      keep(id, patch, { cacheHitBps: 1000 }).contributionsUsd.caching,
    ).toBe("0.00");
    expect(
      keep(id, { ...patch, requests: 1 }, { cacheHitBps: 10000 })
        .contributionsUsd.caching,
    ).toBe("0.00");
  }
});
it("prices OpenAI batch reads and writes at their published rates", () => {
  const r = keep(base.model_id, { delay_bps: 10000, prefix_bps: 10000 });
  expect(r.segments[0]!.pools[0]).toMatchObject({
    mode: "batch",
    readUsd: "0.20",
    writeUsd: "5.00",
  });
  expect(r.optimizedMonthlyUsd).toBe("7.20");
});
it("disables Gemini 4 cache on short prefixes and after its pricing review date", () => {
  const patch = { input_tokens: 4096, prefix_bps: 10000, delay_bps: 10000 };
  const id = "gemini-4-carbon";
  expect(keep(id, patch).contributionsUsd.caching).toBe("1.9437");
  expect(
    keep(id, { ...patch, input_tokens: 4095 }).contributionsUsd.caching,
  ).toBe("0.00");
  expect(keep(id, patch, { asOf: "2027-01-12" }).contributionsUsd.caching).toBe(
    "0.00",
  );
});
it("requires verified Flash-Lite eligibility and charges storage even on batch", () => {
  const id = "gemini-3.5-flash-lite";
  const patch = { input_tokens: 10000, prefix_bps: 10000, delay_bps: 10000 };
  expect(keep(id, patch).contributionsUsd.caching).toBe("0.00");
  const cached = keep(id, patch, { confirmedFlashLiteStorageHours: 10 });
  expect(cached.segments[0]!.pools[0]).toMatchObject({
    storageUsd: "0.10",
    readUsd: "0.075",
  });
  expect(cached.contributionsUsd.caching).toBe("0.575");
  expect(
    keep(id, patch, { confirmedFlashLiteStorageHours: 100 }).contributionsUsd
      .caching,
  ).toBe("0.00");
});
it("uses complete Mistral blocks and skips unpriced cache and unknown stacking", () => {
  const patch = { input_tokens: 127, prefix_bps: 10000 };
  const id = "mistral-large";
  expect(keep(id, patch).segments[0]!.pools[0]!.prefixTokens).toBe(64);
  expect(
    keep(id, { ...patch, input_tokens: 63 }).contributionsUsd.caching,
  ).toBe("0.00");
  expect(keep("mistral-small-2603", patch).contributionsUsd.caching).toBe(
    "0.00",
  );
  expect(
    keep(id, { ...patch, delay_bps: 10000 }).contributionsUsd.caching,
  ).toBe("0.00");
  expect(
    keep(
      id,
      {
        input_tokens: 2000,
        output_tokens: 0,
        prefix_bps: 10000,
        delay_bps: 10000,
      },
      { cacheHitBps: 9000 },
    ).contributionsUsd.batch,
  ).toBe("0.00");
});
it("uses DeepSeek time bands, two cold requests and no guessed batch rate", () => {
  const id = "deepseek-flash";
  const patch = {
    requests: 3,
    input_tokens: 1000,
    output_tokens: 0,
    prefix_bps: 10000,
    delay_bps: 10000,
  };
  const peak = keep(id, patch, { cacheHitBps: 10000 });
  expect(peak.optimizedMonthlyUsd).toBe("0.000606");
  expect(peak.contributionsUsd.batch).toBe("0.00");
  expect(peak.segments[0]!.pools[0]!.hits).toBe(1);
  expect(
    keep(id, patch, { cacheHitBps: 10000, deepSeekPeriod: "off-peak" })
      .optimizedMonthlyUsd,
  ).toBe("0.000303");
});
it("never stacks Groq cache or commitment on the same batch tokens", () => {
  const id = "openai/gpt-oss-20b";
  const r = keep(
    id,
    { delay_bps: 5000, prefix_bps: 10000 },
    { includeCommitment: true },
  );
  expect(r.contributionsUsd).toMatchObject({
    batch: "0.094",
    caching: "0.04",
    committedCapacity: "0.0206",
  });
  expect(r.optimizedMonthlyUsd).toBe("0.2214");
  expect(r.segments[0]!.pools[1]).toMatchObject({
    hits: 0,
    eligibleUsd: "0.00",
  });
  expect(
    keep(id, { input_tokens: 1023, prefix_bps: 10000 }).contributionsUsd
      .caching,
  ).toBe("0.00");
});
it("produces repeatable JSON without changing caller data or reading the clock", () => {
  const input = Object.freeze([Object.freeze({ ...mixed })]);
  const r = estimate(input);
  expect(JSON.parse(JSON.stringify(r))).toStrictEqual(r);
  expect(estimate(input)).toStrictEqual(r);
  expect(r.lines[0]!.workload).not.toBe(input[0]);
});

// Independent parser so the conservation check cannot inherit the engine's arithmetic.
function units(x: string) {
  const [whole, frac] = x.split(".");
  return BigInt(whole! + frac!.padEnd(13, "0"));
}
it("balances every plan across the catalogue, six task types and all quality floors", () => {
  const tasks = Object.keys(taskLabels) as Workload["task"][];
  for (const [i, m] of models.entries())
    for (const [t, task] of tasks.entries())
      for (const quality of ["frontier", "general", "cheapest"] as const) {
        const row = forModel(m.id, {
          task,
          quality,
          requests: 37 + i,
          input_tokens: 10613,
          output_tokens: 97,
          prefix_bps: 7462,
          delay_bps: [0, 1, 3333, 6500, 9999, 10000][t]!,
        });
        const r = estimate([row], {
          includeCommitment: i % 2 === 0,
          cacheHitBps: 8999,
        });
        const line = r.lines[0]!;
        for (const plan of Object.values(line.scenarios)) {
          if (!plan) continue;
          const deltas = Object.values(plan.contributionsUsd).map(units);
          const net = units(plan.optimizedMonthlyUsd);
          const saving = units(plan.monthlySavingsUsd);
          expect(deltas.every((d) => d >= 0n)).toBe(true);
          expect(deltas.reduce((a, b) => a + b, 0n)).toBe(saving);
          expect(net + saving).toBe(units(r.currentMonthlyUsd));
          expect(units(plan.annualSavingsUsd)).toBe(12n * saving);
          expect(
            units(plan.contributionsUsd.downgrade) *
              units(plan.contributionsUsd.routing),
          ).toBe(0n);
          const pools = plan.segments.flatMap((x) => x.pools);
          expect(pools.reduce((sum, p) => sum + p.requests, 0)).toBe(
            row.requests,
          );
          expect(pools.reduce((sum, p) => sum + units(p.monthlyUsd), 0n)).toBe(
            net,
          );
          expect(
            pools
              .filter((p) => p.mode === "batch")
              .reduce((sum, p) => sum + p.requests, 0),
          ).toBeLessThanOrEqual(
            Math.floor((row.requests * row.delay_bps) / 10000),
          );
        }
        expect(line.scenarios[line.selected]!.optimizedMonthlyUsd).toBe(
          r.optimizedMonthlyUsd,
        );
        for (const a of line.alternatives) {
          expect(a.modelId).not.toBe(m.id);
          expect(a.modelId).not.toMatch(/qwen/);
          if (quality === "frontier") expect(a.tier).toBe("Frontier");
          if (quality === "general") expect(a.tier).not.toBe("Focused");
        }
      }
});

it("leaves the final 2050 Gemini 4 tokens at ordinary rates on every request", () => {
  const id = "gemini-4-neon";
  const full = keep(id, { input_tokens: 10000, prefix_bps: 10000 });
  expect(full.segments[0]!.pools[0]!.prefixTokens).toBe(7950);
  expect(full.contributionsUsd.caching).toBe("11.32875");
  const partial = keep(id, { input_tokens: 10000, prefix_bps: 5000 });
  expect(partial.segments[0]!.pools[0]!.prefixTokens).toBe(5000);
});
it("selects the cheaper of caching and commitment when write fees nearly erase the discount", () => {
  const patch = { prefix_bps: 10000, output_tokens: 0 };
  const uncommitted = keep(base.model_id, patch, { cacheHitBps: 2500 });
  expect(uncommitted.contributionsUsd.caching).toBe("0.80");
  const committed = keep(base.model_id, patch, {
    cacheHitBps: 2500,
    includeCommitment: true,
  });
  expect(committed.contributionsUsd).toMatchObject({
    caching: "0.00",
    committedCapacity: "3.20",
  });
  expect(committed.optimizedMonthlyUsd).toBe("12.80");
});
it("sums each lever across lines without adding rejected plans", () => {
  const r = estimate(
    [
      mixed,
      {
        ...mixed,
        task: "code",
        quality: "cheapest",
        input_tokens: 2000,
        output_tokens: 3000,
      },
    ],
    { includeCommitment: true },
  );
  expect(r.lines).toHaveLength(2);
  for (const [key, value] of Object.entries(r.contributionsUsd)) {
    const k = key as keyof typeof r.contributionsUsd;
    expect(units(value)).toBe(
      r.lines.reduce((acc, line) => acc + units(line.contributionsUsd[k]), 0n),
    );
  }
  expect(units(r.currentMonthlyUsd) - units(r.optimizedMonthlyUsd)).toBe(
    units(r.monthlySavingsUsd),
  );
});
