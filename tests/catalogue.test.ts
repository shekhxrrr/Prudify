import { describe, expect, it } from "vitest";
import { models, checked } from "../src/catalogue";
import {
  providers,
  catalogueSchema,
  micros,
  tasks,
} from "../src/catalogue/schema";
import { publicSnapshot } from "../src/lib/report";
const first = models[0]!;
function byId(id: string) {
  return models.find((m) => m.id === id)!;
}
describe("Pricing evidence", () => {
  it("keeps 18 distinct entries and flags the two-endpoint DeepSeek gap", () => {
    expect(models).toHaveLength(18);
    for (const provider of providers) {
      const group = models.filter((m) => m.provider === provider);
      if (provider === "DeepSeek")
        expect(group.map((m) => m.id).sort()).toEqual([
          "deepseek-flash",
          "deepseek-v4-pro",
        ]);
      else
        expect(group.map((m) => m.position)).toEqual(
          expect.arrayContaining(["Flagship", "Mid-tier", "Smallest"]),
        );
    }
  });
  it("rejects repeated identifiers", () =>
    expect(catalogueSchema.safeParse([first, first]).success).toBe(false));
  it("requires positive exact rates and a known provider", () => {
    for (const input of [undefined, "-1", "0", 0.5, "", "1e3", "NaN"])
      expect(
        catalogueSchema.safeParse([
          { ...first, standard: { ...first.standard, input } },
        ]).success,
      ).toBe(false);
    expect(
      catalogueSchema.safeParse([{ ...first, provider: "other" }]).success,
    ).toBe(false);
  });
  it("rejects missing task placements and insecure evidence links", () => {
    for (const patch of [
      { tiers: {} },
      { evidence: "http://invalid.test" },
      { source: "" },
    ])
      expect(catalogueSchema.safeParse([{ ...first, ...patch }]).success).toBe(
        false,
      );
    expect(Object.keys(first.tiers)).toHaveLength(tasks.length);
  });
  it("keeps fractional cache prices exact in microdollars", () => {
    expect(micros("0.003")).toBe(3000n);
    expect(micros("0.0625")).toBe(62500n);
    expect(() => micros("0.0000001")).toThrow();
  });
  it("separates unknown rates from unsupported rates", () => {
    expect(byId("deepseek-flash").standard.batch).toBe("unknown");
    expect(byId("qwen/qwen3.8-27b")).toMatchObject({
      status: "Preview",
      standard: { batch: "unsupported", cache: "unsupported" },
    });
  });
  it("preserves prompt-length thresholds and alternate output fees", () => {
    expect(byId("claude-haiku-5-5").alternate).toMatchObject({
      aboveInput: 100000,
      rates: { output: "2.5" },
    });
    expect(first.alternate).toMatchObject({
      aboveInput: 272000,
      rates: { output: "60" },
    });
  });
  it("preserves distinct DeepSeek peak and off-peak cache prices", () => {
    expect(byId("deepseek-flash")).toMatchObject({
      standard: { cache: { read: "0.006" } },
      alternate: { period: "off-peak", rates: { cache: { read: "0.003" } } },
    });
  });
  it("describes batch compatibility without claiming an engine calculation", () => {
    expect(byId("openai/gpt-oss-20b").standard.batch).toEqual({
      cacheStack: "no",
      input: "0.085",
      output: "0.18",
    });
    expect(first.standard.batch).toMatchObject({
      cacheStack: "yes",
      read: "0.2",
    });
  });
});
const sample = {
  id: "aacc5512-d05e-4bf4-be9b-2b064c4a233d",
  catalogue_checked: checked,
  current_micros: 100,
  optimized_micros: 80,
  report_lines: [
    {
      model_id: first.id,
      input_tokens: 20,
      output_tokens: 5,
      requests: 10,
      current_micros: 100,
      optimized_micros: 80,
    },
  ],
};
it("strips contact and private nested data from public snapshots", () => {
  expect(
    publicSnapshot.parse({
      ...sample,
      email: "a@example.org",
      company: "private",
      report_lines: [
        {
          ...sample.report_lines[0],
          calculation: { notes: "private" },
          description: "raw",
        },
      ],
    }),
  ).toEqual(sample);
});
it("rejects free text in a public model identifier", () => {
  expect(
    publicSnapshot.safeParse({
      ...sample,
      report_lines: [{ ...sample.report_lines[0], model_id: "a@example.org" }],
    }).success,
  ).toBe(false);
});
