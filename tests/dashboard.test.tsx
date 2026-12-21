import { it, expect } from "vitest";
import { renderToStaticMarkup as render } from "react-dom/server";
import {
  estimate,
  type Workload,
  type CostReport,
  taskLabels,
} from "../src/engine";
import { money, preview } from "../src/intake/preview";
import { edit, type Row } from "../src/intake/draft";
import { breakdown, proportion, unitPrice } from "../src/results/presentation";
import { PlanDetails } from "../src/components/workload-result";
import CostPreview from "../src/components/cost-preview";

const first: Workload = {
  provider: "OpenAI",
  model_id: "gpt-6.3-astra",
  task: "classification",
  quality: "general",
  requests: 1000,
  input_tokens: 2000,
  output_tokens: 100,
  prefix_bps: 5000,
  delay_bps: 5000,
};
const groq: Workload = {
  ...first,
  provider: "Groq",
  model_id: "openai/gpt-oss-20b",
  requests: 40000,
  input_tokens: 600,
  output_tokens: 60,
  prefix_bps: 2000,
};
const small: Workload = {
  ...first,
  provider: "Mistral",
  model_id: "ministral-3b-2512",
  quality: "cheapest",
  input_tokens: 1000,
  output_tokens: 0,
  prefix_bps: 0,
  delay_bps: 0,
};
const page = (report: CostReport) =>
  render(<CostPreview report={report} onEdit={() => {}} />);
const details = (r: CostReport) => render(<PlanDetails line={r.lines[0]!} />);
const single = estimate([first]);

it("renders the four engine totals, the exact difference and the reduction for Astra", () => {
  const html = page(single);
  for (const s of [
    "$20.00",
    "$0.16",
    "$19.84",
    "$238.04",
    "$0.163125",
    "$19.836875",
    "99.18%",
    "width:0.815625%",
  ])
    expect(html).toContain(s);
});
it("matches the reviewed Groq classification result, including the unrounded annual estimate", () => {
  const r = estimate([groq]);
  expect([
    r.currentMonthlyUsd,
    r.optimizedMonthlyUsd,
    r.monthlySavingsUsd,
    r.annualSavingsUsd,
  ]).toEqual(["4.944", "2.70", "2.244", "26.928"]);
  expect(page(r)).toContain("$26.93");
  expect(details(r)).toContain("Claude Haiku 5.5");
});
it("reconciles the combined report across individual plans before rounding", () => {
  const report = estimate([first, groq]);
  expect(report.monthlySavingsUsd).toBe("22.080875");
  expect(breakdown(report).map((i) => i.amount)).toEqual([
    "21.094",
    "0.9625",
    "0.024375",
    "0.00",
  ]);
  for (const line of report.lines) expect(breakdown(line)).toHaveLength(4);
  expect(page(report).match(/class="pr-row"/g)).toHaveLength(2);
});
it("rejects duplicate savings and an altered spend even at the last engine digit", () => {
  expect(() =>
    breakdown({
      ...single,
      contributionsUsd: {
        ...single.contributionsUsd,
        routing: "0.0000000000001",
      },
    }),
  ).toThrow();
  expect(() =>
    breakdown({ ...single, optimizedMonthlyUsd: "0.1631250000001" }),
  ).toThrow();
});
it("displays a real split when the engine selects routing and counts no downgrade", () => {
  const r = estimate([first], { allowFullSwitch: false });
  const l = r.lines[0]!;
  expect(l.selected).toBe("routing");
  expect(l.contributionsUsd.downgrade).toBe("0.00");
  const html = details(r);
  for (const s of [
    "700 requests",
    "300 requests",
    "Routing partner",
    "GPT-6.3 Astra",
    "Claude Haiku 5.5",
  ])
    expect(html).toContain(s);
  expect(page(r)).toContain("Split traffic");
});
it("preserves ranked list costs, official links, quality evidence and trade-offs", () => {
  const html = details(single);
  const alternatives = single.lines[0]!.alternatives;
  expect(alternatives).toHaveLength(3);
  let previous = -1;
  for (const q of alternatives) {
    const pos = html.indexOf(">" + q.name + "<", previous + 1);
    expect(pos).toBeGreaterThan(previous);
    previous = pos;
    for (const s of [
      money(q.listMonthlyUsd),
      unitPrice(q.inputPerMillionUsd),
      unitPrice(q.outputPerMillionUsd),
      q.tier,
      q.pricingSource,
      q.evidence,
      q.tradeOff.split(".")[0]!,
    ])
      expect(html).toContain(s);
  }
  expect(html.match(/>Recommended</g)).toHaveLength(1);
  expect(html).toContain("monthly list cost");
});
it("shows only the two qualifying frontier chat alternatives", () => {
  const r = estimate([{ ...first, task: "chat", quality: "frontier" }]);
  expect(details(r).match(/class="pr-identity"/g)).toHaveLength(2);
  expect(details(r)).toContain("Fewer than three");
  expect(r.lines[0]!.alternatives.every((q) => q.tier === "Frontier")).toBe(
    true,
  );
});
it("explains an empty shortlist without endorsing a model below the floor", () => {
  const r = estimate([
    { ...first, quality: "frontier", prefix_bps: 0, delay_bps: 0 },
  ]);
  expect(page(r)).toContain("Quality review required");
  expect(page(r)).not.toContain("already cost-efficient");
  expect(details(r)).toContain("No alternative meets");
  expect(details(r)).not.toContain("Recommended");
});
it("keeps a quality warning visible alongside positive savings on another line", () => {
  const r = estimate([{ ...first, quality: "frontier" }, groq]);
  expect(page(r)).toContain("Illustrative savings");
  expect(page(r)).toContain("Validate the flagged workloads first");
});
it("handles zero savings and a keep plan without invented contribution percentages", () => {
  const r = estimate([small]);
  expect(r.savingsBand).toBe("already-efficient");
  expect(
    breakdown(r).every((i) => i.share.label === "—" && i.share.width === "0%"),
  ).toBe(true);
  expect(page(r)).toContain("already cost-efficient");
  expect(page(r)).toContain("price-drop alert");
  expect(details(r)).toContain("no eligible plan reduces");
});
it("keeps unsupported preview discounts out of the chart", () => {
  const r = estimate([
    {
      ...groq,
      model_id: "qwen/qwen3.8-27b",
      quality: "frontier",
      delay_bps: 10000,
      prefix_bps: 10000,
    },
  ]);
  expect(breakdown(r).every((i) => i.amount === "0.00")).toBe(true);
  expect(details(r)).toMatch(/unsupported/i);
  expect(page(r)).toContain("Review required");
});
it("shows sub-cent savings and the full exact figure", () => {
  const r = estimate([{ ...small, requests: 1, delay_bps: 10000 }]);
  expect(page(r)).toContain("&lt;$0.01");
  expect(page(r)).toContain("$0.00005");
  expect(page(r)).toContain("50% reduction");
});
it("keeps cents and grouping beyond the safe projection to database microdollars", () => {
  const r = estimate([{ ...first, requests: Number.MAX_SAFE_INTEGER }]);
  expect(page(r)).toContain("$180,143,985,094,819.82");
  expect(page(r)).toContain("99.18%");
});
it("uses exact percentage boundaries without displaying tiny nonzero shares as zero or full", () => {
  expect(proportion("0.00", "0.00")).toEqual({ label: "—", width: "0%" });
  expect(proportion("1.00", "3.00")).toEqual({
    label: "33.33%",
    width: "33.333333%",
  });
  expect(proportion("0.0000000000001", "1.00").label).toBe("<0.01%");
  expect(proportion("0.9999999999999", "1.00").label).toBe(">99.99%");
  expect(proportion("1.00", "1.00").label).toBe("100%");
  expect(proportion("0.00005", "1.00").label).toBe("0.01%");
  expect(() => proportion("2.00", "1.00")).toThrow();
  expect(() => proportion("NaN", "1.00")).toThrow();
});
it("retains precision for model rates", () => {
  expect(unitPrice("8")).toBe("$8.00");
  expect(unitPrice("0.050001")).toBe("$0.050001");
});
it("presents commitment separately on remaining list charges and rejects a stacked headline", () => {
  expect(single.commitment).toEqual({
    monthlyWithoutCommitmentUsd: "0.163125",
    eligibleListUsd: "0.075",
    discountUsd: "0.015",
    monthlyWithCommitmentUsd: "0.148125",
  });
  for (const amount of Object.values(single.commitment))
    expect(page(single)).toContain("$" + amount);
  expect(() =>
    breakdown(estimate([first], { includeCommitment: true })),
  ).toThrow();
  expect(
    estimate([{ ...small, delay_bps: 10000 }]).commitment.discountUsd,
  ).toBe("0.00");
});
it.each([
  [999999, "Weigh the effort"],
  [1000000, "Test the plan"],
  [20000000, "Test the plan"],
  [20000001, "Prepare for a Meterline call"],
] as const)(
  "uses exact savings for %i batch requests at the CTA boundaries",
  (requests, message) => {
    const html = page(estimate([{ ...small, requests, delay_bps: 10000 }]));
    expect(html).toContain(message);
    expect(html).not.toContain("<form");
  },
);
it("uses the same result for manual and confirmed AI rows and rejects changed unconfirmed input", () => {
  const manual: Row = {
    marks: {},
    values: {
      provider: "Groq",
      model_id: groq.model_id,
      task: "classification",
      quality: "general",
      requests: "40000",
      input_tokens: "600",
      output_tokens: "60",
      prefix_pct: "20",
      delay_pct: "50",
    },
  };
  const ai: Row = {
    ...manual,
    extracted: true,
    marks: { quality: "inferred" },
  };
  const today = single.catalogueChecked;
  expect(preview([ai], false, today)).toBeNull();
  expect(page(preview([manual], false, today)!)).toBe(
    page(preview([ai], true, today)!),
  );
  const changed = edit(ai, "requests", "80000");
  expect(preview([changed], false, today)).toBeNull();
  expect(preview([changed], true, today)!.currentMonthlyUsd).toBe("9.888");
});
it("renders the engine reason across all six tasks and three quality levels", () => {
  for (const task of Object.keys(taskLabels))
    for (const quality of ["general", "cheapest", "frontier"]) {
      const report = estimate([{ ...first, task, quality }]);
      expect(details(report)).toContain(
        report.lines[0]!.reason.replaceAll("&", "&amp;"),
      );
    }
});
