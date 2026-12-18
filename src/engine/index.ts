import { models, checked } from "../catalogue/index.ts";
import type { Model } from "../catalogue/schema.ts";
import { dollar, share, usd } from "./money.ts";
import { combine, listCost, priceCard, segment } from "./pricing.ts";
import {
  capacityError,
  currentModel,
  meetsFloor,
  scenarioSchema,
  taskLabels,
  workloadsSchema,
  type EngineOptions,
  type Scenario,
  type Workload,
} from "./workload.ts";

export {
  workloadSchema,
  workloadsSchema,
  scenarioSchema,
  taskLabels,
} from "./workload.ts";
export type { Workload, EngineOptions } from "./workload.ts";
export { toMicros } from "./money.ts";

type Strategy = "keep" | "downgrade" | "routing";
type Segment = ReturnType<typeof segment>;
function plan(strategy: Strategy, parts: Segment[]) {
  return {
    strategy,
    cost: combine(parts.map((p) => p.cost)),
    segments: parts.map((p) => p.detail),
  };
}
type Plan = ReturnType<typeof plan>;

function quote(m: Model, line: Workload, s: Scenario) {
  const { rates, band } = priceCard(m, line, s);
  return { m, rates, band, list: listCost(rates, line, line.requests) };
}
type Quote = ReturnType<typeof quote>;
function option(q: Quote, current: Quote, line: Workload) {
  const { m, rates, band } = q;
  const task = taskLabels[line.task];
  const tier = m.tiers[task];
  const cheaper = q.list < current.list;
  const migration =
    m.provider === current.m.provider
      ? "Same provider. Retest prompts and response formats."
      : "Provider change. Check data handling, token counts and latency.";
  return {
    provider: m.provider,
    modelId: m.id,
    name: m.name,
    tier,
    band,
    inputPerMillionUsd: rates.input,
    outputPerMillionUsd: rates.output,
    listMonthlyUsd: usd(q.list),
    cheaperAtList: cheaper,
    reason:
      tier +
      " tier for " +
      task +
      " meets the requested floor " +
      (cheaper ? "at a lower list cost." : "without a list price saving."),
    tradeOff:
      migration +
      " " +
      m.notes +
      (m.outputLimit === null ? " Separate output ceiling unverified." : ""),
    pricingSource: m.source,
    evidence: m.evidence,
  };
}

function savings(current: bigint, p: Plan) {
  const { list, batch, caching, committed, total, eligible } = p.cost;
  const delta = current - list;
  const downgrade = p.strategy === "downgrade" ? delta : 0n;
  const routing = p.strategy === "routing" ? delta : 0n;
  if (
    downgrade + routing + batch + caching + committed !== current - total ||
    total < 0n ||
    delta < 0n
  )
    throw new Error("Unbalanced cost plan");
  return {
    current,
    optimized: total,
    downgrade,
    routing,
    batch,
    caching,
    committed,
    eligible,
  };
}
type Amounts = ReturnType<typeof savings>;
function totals(a: Amounts) {
  const saved = a.current - a.optimized;
  const offer = a.eligible / 5n;
  return {
    currentMonthlyUsd: usd(a.current),
    optimizedMonthlyUsd: usd(a.optimized),
    monthlySavingsUsd: usd(saved),
    annualSavingsUsd: usd(saved * 12n),
    contributionsUsd: {
      downgrade: usd(a.downgrade),
      routing: usd(a.routing),
      batch: usd(a.batch),
      caching: usd(a.caching),
      committedCapacity: usd(a.committed),
    },
    commitment: {
      eligibleListUsd: usd(a.eligible),
      discountUsd: usd(offer),
      monthlyWithCommitmentUsd: usd(a.optimized + a.committed - offer),
      monthlyWithoutCommitmentUsd: usd(a.optimized + a.committed),
    },
  };
}
function describe(p: Plan, line: Workload, qualifies: boolean) {
  const first = p.segments[0]!;
  if (p.strategy === "downgrade")
    return (
      "Switch to " +
      first.model +
      " because it meets the " +
      taskLabels[line.task] +
      " quality floor at a lower estimated monthly cost."
    );
  if (p.strategy === "routing")
    return (
      "Route " +
      p.segments[1]!.requests +
      " easier requests to " +
      p.segments[1]!.model +
      " and keep the rest on " +
      first.model +
      " to reduce spend while both models meet the task floor."
    );
  if (!qualifies)
    return "Use the current model for the cost baseline only because its production status or task tier needs review.";
  const actions = [];
  if (p.cost.batch) actions.push("batch eligible requests");
  if (p.cost.caching) actions.push("reuse the shared prefix");
  if (p.cost.committed) actions.push("apply the conditional capacity discount");
  return actions.length
    ? "Keep " +
        first.model +
        " and " +
        actions.join(", ") +
        " for the lowest estimated spend among the allowed plans."
    : "Keep " +
        first.model +
        " because no eligible plan reduces the estimated bill.";
}

// Resolve list-cost ties with stable model IDs, independent of host locale.
function byPrice(a: Quote, b: Quote) {
  if (a.list !== b.list) return a.list < b.list ? -1 : 1;
  return a.m.id < b.m.id ? -1 : a.m.id > b.m.id ? 1 : 0;
}
function best(previous: Plan | null, candidate: Plan) {
  return previous && previous.cost.total <= candidate.cost.total
    ? previous
    : candidate;
}

function analyze(line: Workload, s: Scenario) {
  const source = currentModel(line)!; // pair already checked by workloadsSchema
  const current = quote(source, line, s);
  const suitable = (m: Model) =>
    m.status === "Production" && meetsFloor(m, line);
  const alternatives = models
    .filter((m) => m !== source && suitable(m) && !capacityError(m, line))
    .map((m) => quote(m, line, s))
    .sort(byPrice);
  const delayed = share(line.requests, line.delay_bps);
  const easy = share(line.requests, s.easyBps);
  // Allocate from the already rounded delayable budget to conserve whole requests.
  const easyDelayed = Number(
    (BigInt(delayed) * BigInt(easy)) / BigInt(line.requests),
  );
  const keep = plan("keep", [segment(source, line, s, line.requests, delayed)]);
  let downgrade: Plan | null = null,
    routing: Plan | null = null;
  const retained =
    easy && suitable(source)
      ? segment(source, line, s, line.requests - easy, delayed - easyDelayed)
      : null;
  for (const { m, list } of alternatives) {
    if (list >= current.list) break;
    downgrade = best(
      downgrade,
      plan("downgrade", [segment(m, line, s, line.requests, delayed)]),
    );
    if (retained && m.position === "Smallest") {
      routing = best(
        routing,
        plan("routing", [retained, segment(m, line, s, easy, easyDelayed)]),
      );
    }
  }
  // A price-only baseline is never endorsed as meeting an unsupported floor.
  let selected = keep;
  if (
    s.allowFullSwitch &&
    downgrade &&
    (downgrade.cost.total < selected.cost.total || !suitable(source))
  )
    selected = downgrade;
  if (routing) selected = best(selected, routing);

  const warnings: string[] = [];
  if (source.status === "Preview")
    warnings.push(
      "Preview priced for comparison only. Do not rely on production availability.",
    );
  if (!meetsFloor(source, line))
    warnings.push("Current model lacks evidence for the requested task tier.");
  if (alternatives.length < 3)
    warnings.push(
      "Fewer than three other production models match the tier and token limits.",
    );
  if (!suitable(source) && selected === keep)
    warnings.push(
      "No qualifying lower-list switch selected. Review quality before using this estimate.",
    );
  if (current.band === "peak" || current.band === "off-peak")
    warnings.push(
      "All current requests use DeepSeek " +
        current.band +
        " pricing. Check the time mix against the invoice.",
    );
  if (
    source.outputLimit === null ||
    selected.segments.some((part) => part.provider === "Mistral")
  )
    warnings.push(
      "Mistral context checked. Confirm the separate output limit.",
    );
  if (line.delay_bps)
    warnings.push(
      "Batch prices assume successful completion within the allowed window.",
    );
  const amounts = savings(current.list, selected);
  const summary = (p: Plan | null) =>
    p && {
      ...totals(savings(current.list, p)),
      segments: p.segments,
    };
  return {
    amounts,
    report: {
      workload: line,
      currentModel: source.name,
      currentTier: source.tiers[taskLabels[line.task]],
      selected: selected.strategy,
      qualityReviewRequired: selected === keep && !suitable(source),
      reason: describe(selected, line, suitable(source)),
      warnings,
      ...totals(amounts),
      alternatives: alternatives
        .slice(0, 3)
        .map((q) => option(q, current, line)),
      scenarios: {
        keep: summary(keep)!,
        downgrade: summary(downgrade),
        routing: summary(routing),
      },
      routingNote: routing
        ? "Only the easier share moves to a qualifying small model. Validate the split with labelled requests."
        : !easy
          ? "No whole requests available for routing."
          : !retained
            ? "The retained model needs quality or availability review."
            : "No entry-level model meets the task floor at a lower list price.",
    },
  };
}

/** Estimates already reviewed text workloads. Raw AI output must never be passed here. */
export function estimate(input: unknown, options: EngineOptions = {}) {
  const scenario = scenarioSchema.parse(options);
  const lines = workloadsSchema
    .parse(input)
    .map((line) => analyze(line, scenario));
  const sum: Amounts = {
    current: 0n,
    optimized: 0n,
    downgrade: 0n,
    routing: 0n,
    batch: 0n,
    caching: 0n,
    committed: 0n,
    eligible: 0n,
  };
  for (const { amounts } of lines) {
    for (const key of Object.keys(sum) as (keyof Amounts)[])
      sum[key] += amounts[key];
  }
  const saving = sum.current - sum.optimized;
  const qualityReviewRequired = lines.some(
    (l) => l.report.qualityReviewRequired,
  );
  return {
    engineVersion: "2.0.0",
    catalogueChecked: checked,
    currency: "USD",
    ...totals(sum),
    savingsBand:
      saving === 0n
        ? qualityReviewRequired
          ? "needs-review"
          : "already-efficient"
        : saving < 50n * dollar
          ? "under-50"
          : saving > 1000n * dollar
            ? "over-1000"
            : "standard",
    qualityReviewRequired,
    scenario,
    assumptions: {
      order: [
        "downgrade OR routing OR keep",
        "batch",
        "caching",
        "committedCapacity",
      ],
      baseline:
        "Standard text list prices with the same billable token counts on each model. Existing discounts, tools, taxes and migration costs are excluded.",
      routing:
        "The default pilot keeps 70% on the current model and sends 30% to a small model to limit exposure until labelled evaluations support a different split. No paid router is assumed.",
      cache:
        "Assumed hits per pool require identical prefixes within the cache lifetime. Cold misses and applicable write charges are included.",
      commitment:
        "Hypothetical Meterline offer of 20% on remaining list charges only. Do not add the discount twice.",
      annual: "Twelve months at the same traffic and snapshot prices.",
      refreshRequired: models
        .filter((m) => m.reviewBefore && scenario.asOf >= m.reviewBefore)
        .map((m) => m.id),
    },
    lines: lines.map((l) => l.report),
  };
}
export type CostReport = ReturnType<typeof estimate>;
