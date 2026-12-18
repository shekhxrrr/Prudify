import { it, expect } from "vitest";
import { models } from "../src/catalogue";
import { estimate } from "../src/engine";
import {
  blank,
  edit,
  validate,
  reviewed,
  appendIntake,
  serialize,
  restore,
  basisPoints,
  parseCount,
  type Row,
} from "../src/intake/draft";
import { money, preview } from "../src/intake/preview";

const sample: Row = {
  marks: {},
  values: {
    provider: "OpenAI",
    model_id: "gpt-6.3-astra",
    requests: "1,000",
    input_tokens: "2000",
    output_tokens: "100",
    prefix_pct: "50",
    delay_pct: "50",
    task: "classification",
    quality: "general",
  },
};
const date = "2026-12-18";
it("maps grouped integer counts and exact percentage points to the engine contract", () => {
  expect(validate(sample.values).line).toEqual({
    provider: "OpenAI",
    model_id: "gpt-6.3-astra",
    requests: 1000,
    input_tokens: 2000,
    output_tokens: 100,
    prefix_bps: 5000,
    delay_bps: 5000,
    task: "classification",
    quality: "general",
  });
  expect([
    basisPoints("0"),
    basisPoints("0.01"),
    basisPoints("56.7"),
    basisPoints("100.00"),
  ]).toEqual([0, 1, 5670, 10000]);
  expect(parseCount("5,000,001")).toBe(5000001);
});
it("rejects missing counts, bad grouping, fractions, unsafe integers and malformed shares", () => {
  for (const v of [
    "",
    "-1",
    "1.2",
    "1e2",
    "4,5",
    "9007199254740992",
    "0x20",
    "NaN",
  ]) {
    expect(
      validate({ ...sample.values, requests: v }).errors.requests,
    ).toBeTruthy();
    expect(
      validate({ ...sample.values, input_tokens: v }).line,
    ).toBeUndefined();
  }
  for (const v of ["-1", "0.001", "100.01", "101", " ", "1e1", "25%"]) {
    expect(
      validate({ ...sample.values, delay_pct: v }).errors.delay_pct,
    ).toBeTruthy();
    expect(validate({ ...sample.values, prefix_pct: v }).line).toBeUndefined();
  }
  expect(
    validate({ ...sample.values, requests: "0" }).errors.requests,
  ).toBeTruthy();
  expect(
    validate({ ...sample.values, input_tokens: "0" }).errors.prefix_pct,
  ).toBeTruthy();
  expect(
    validate({
      ...sample.values,
      input_tokens: "0",
      output_tokens: "0",
      prefix_pct: "0",
    }).errors.input_tokens,
  ).toBeTruthy();
  expect(preview([blank()], false, date)).toBeNull();
});
it("resets dependent models and rejects stale provider pairs or context overflow", () => {
  const changed = edit(
    {
      ...sample,
      marks: { provider: "stated", model_id: "stated", requests: "inferred" },
    },
    "provider",
    "Groq",
  );
  expect(changed.values.model_id).toBe("");
  expect(changed.marks).toEqual({ requests: "inferred" });
  expect(
    validate({ ...sample.values, provider: "Groq" }).errors.model_id,
  ).toBeTruthy();
  expect(
    validate({ ...sample.values, input_tokens: "2000000" }).errors.input_tokens,
  ).toBeTruthy();
  expect(
    validate({ ...sample.values, output_tokens: "130000" }).errors
      .output_tokens,
  ).toBeTruthy();
  for (const m of models)
    expect(
      validate({ ...sample.values, provider: m.provider, model_id: m.id }).line,
    ).toBeTruthy();
});
it("keeps incomplete edits and field provenance through a reload without confirming", () => {
  const edited = edit(
    { ...sample, marks: { quality: "inferred" } },
    "output_tokens",
    "",
  );
  const saved = serialize([sample, edited]);
  expect(restore(saved)).toEqual({ rows: [sample, edited], reset: false });
  expect(reviewed(restore(saved).rows, true)).toBeNull();
  expect(
    reviewed(
      restore(serialize([{ ...sample, marks: { task: "stated" } }])).rows,
      false,
    ),
  ).toBeNull();
});
it("recovers from stale snapshots, corrupt storage, injected fields and bad model IDs", () => {
  const valid = serialize([sample]);
  for (const saved of [
    "{",
    "[]",
    " ".repeat(120001),
    valid.replace("gpt-6.3-astra", "unknown"),
    valid.replace('"version":1', '"version":9'),
    valid.replace(/"snapshot":"[^"]+"/, '"snapshot":"1900-01-01"'),
    valid.replace('"marks":{}', '"marks":{},"raw":"secret"'),
  ]) {
    expect(restore(saved)).toEqual({ rows: [blank()], reset: true });
  }
  expect(restore(null).reset).toBe(false);
});
it("appends to existing work without overwriting, silently truncating or exceeding 100", () => {
  expect(appendIntake([blank()], [sample])).toEqual([sample]);
  const partial = edit(blank(), "requests", "3");
  expect(appendIntake([partial], [sample])).toEqual([partial, sample]);
  expect(appendIntake(Array(100).fill(sample), [sample])).toBeNull();
  expect(reviewed([], true)).toBeNull();
  expect(reviewed(Array(101).fill(sample), true)).toBeNull();
});
it("reproduces the M2 hand calculation offline including the full alternative set", () => {
  const result = preview([sample], false, date)!;
  expect(result).toMatchObject({
    currentMonthlyUsd: "20.00",
    optimizedMonthlyUsd: "0.163125",
    monthlySavingsUsd: "19.836875",
    annualSavingsUsd: "238.0425",
  });
  expect(result.lines[0]!.alternatives).toHaveLength(3);
  expect(result.contributionsUsd).toEqual({
    downgrade: "19.75",
    routing: "0.00",
    batch: "0.0625",
    caching: "0.024375",
    committedCapacity: "0.00",
  });
});
it("produces the same multi-line plans as a direct engine call and honours cache review dates", () => {
  const second: Row = {
    marks: {},
    values: {
      ...sample.values,
      provider: "Google",
      model_id: "gemini-4-neon",
      task: "chat",
      requests: "540",
      input_tokens: "10000",
      prefix_pct: "75.65",
    },
  };
  const rows = [sample, second];
  const result = preview(rows, false, "2027-01-12");
  expect(result).toEqual(
    estimate(reviewed(rows, true), { asOf: "2027-01-12" }),
  );
  expect(result!.assumptions.refreshRequired).toContain("gemini-4-neon");
});
it("displays exact cent rounding even for very large and sub-cent values", () => {
  expect(money("0.00")).toBe("$0.00");
  expect(money("0.0000000000001")).toBe("<$0.01");
  expect(money("1.995")).toBe("$2.00");
  expect(money("9007199254740993.125")).toBe("$9,007,199,254,740,993.13");
});
