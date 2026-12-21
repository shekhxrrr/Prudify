import "server-only";
import { z } from "zod";
import { models } from "../catalogue";
import { providers, levels, tasks } from "../catalogue/schema";
import { type CostReport, taskLabels } from "../engine";
import { breakdown } from "../results/presentation";

// Versioned read model. Object schemas strip other keys recursively. No joined
// lead data, unconstrained JSON objects or dependence on today's model IDs.
const count = z.int().nonnegative();
const text = z.string().min(1).max(2048);
const usd = z.string().regex(/^\d{1,32}\.\d{2,13}$/);
const rate = z.string().regex(/^\d{1,6}(\.\d{1,6})?$/);
const url = z.url({ protocol: /^https$/ });
const provider = z.enum(providers);
const tier = z.enum(levels);
const totals = {
  currentMonthlyUsd: usd,
  optimizedMonthlyUsd: usd,
  monthlySavingsUsd: usd,
  annualSavingsUsd: usd,
  contributionsUsd: z.object({
    downgrade: usd,
    batch: usd,
    caching: usd,
    routing: usd,
    committedCapacity: usd,
  }),
  commitment: z.object({
    eligibleListUsd: usd,
    discountUsd: usd,
    monthlyWithCommitmentUsd: usd,
    monthlyWithoutCommitmentUsd: usd,
  }),
};
const segment = z.object({
  provider,
  modelId: text,
  model: text,
  requests: count,
  monthlyUsd: usd,
  batchNote: text,
  pricingSource: url,
  pools: z
    .array(
      z.object({
        mode: z.enum(["batch", "standard"]).transform((v): string => v),
        requests: count,
        hits: count,
        cacheNote: text,
      }),
    )
    .min(1)
    .max(2),
});
const plan = z.object({ segments: z.array(segment).min(1).max(2) });
const alternative = z.object({
  provider,
  modelId: text,
  name: text,
  tier,
  band: text,
  inputPerMillionUsd: rate,
  outputPerMillionUsd: rate,
  listMonthlyUsd: usd,
  reason: text,
  tradeOff: text,
  pricingSource: url,
  evidence: url,
});
const workload = z.object({
  provider,
  model_id: text,
  task: z.enum(Object.keys(taskLabels) as (keyof typeof taskLabels)[]),
  quality: z.enum(["cheapest", "general", "frontier"]),
  requests: count.positive(),
  input_tokens: count,
  output_tokens: count,
  prefix_bps: count.max(10000),
  delay_bps: count.max(10000),
});
const line = z.object({
  ...totals,
  workload,
  currentModel: text,
  currentTier: tier,
  selected: z.enum(["keep", "downgrade", "routing"]),
  qualityReviewRequired: z.boolean(),
  reason: text,
  warnings: z.array(text),
  alternatives: z.array(alternative).max(3),
  routingNote: text,
  scenarios: z.object({
    keep: plan,
    downgrade: plan.nullable(),
    routing: plan.nullable(),
  }),
});
const display = z.object({
  ...totals,
  engineVersion: text,
  catalogueChecked: z.iso.date(),
  currency: z.literal("USD").transform((v): string => v),
  savingsBand: z
    .enum([
      "under-50",
      "standard",
      "over-1000",
      "needs-review",
      "already-efficient",
    ])
    .transform((v): string => v),
  qualityReviewRequired: z.boolean(),
  lines: z.array(line).min(1).max(100),
  scenario: z.object({
    cacheHitBps: count.max(10000),
    deepSeekPeriod: text,
    asOf: z.iso.date(),
  }),
  assumptions: z.object({
    baseline: text,
    cache: text,
    annual: text,
    commitment: text,
    routing: text,
    refreshRequired: z.array(text),
  }),
});
const source = z.object({
  provider,
  id: text,
  name: text,
  source: url,
  evidence: url,
  notes: text,
  tiers: z.record(z.enum(tasks), tier),
});
const schema = z.object({
  format: z.literal(1),
  report: display,
  sources: z.array(source).min(1).max(300),
});
export type Source = z.infer<typeof source>;
export type DisplayReport = z.infer<typeof display>;
export type SavedView = z.infer<typeof schema>;

export function publicView(payload: unknown): SavedView {
  const result = schema.parse(payload);
  const { report, sources } = result;
  breakdown(report);
  for (const l of report.lines) {
    breakdown(l);
    const chosen = l.scenarios[l.selected];
    if (
      !chosen ||
      !sources.some(
        (s) =>
          s.id === l.workload.model_id && s.provider === l.workload.provider,
      ) ||
      chosen.segments.some(
        (part) =>
          !sources.some(
            (s) => s.id === part.modelId && s.provider === part.provider,
          ),
      )
    )
      throw Error("Incomplete report");
  }
  return result;
}

export function snapshot(report: CostReport) {
  const used = new Set(
    report.lines.flatMap((l) => [
      l.workload.model_id,
      ...l.scenarios[l.selected]!.segments.map((s) => s.modelId),
    ]),
  );
  const stored = {
    format: 1,
    report,
    sources: models.filter((m) => used.has(m.id)).map((m) => source.parse(m)),
  };
  // Refuse an unreadable snapshot before starting a write.
  publicView(stored);
  return stored;
}
