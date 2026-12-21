import { SaveReport } from "./save-report";
import { ChevronDown, ArrowUpRight } from "lucide-react";
import type { DisplayReport as CostReport } from "../server/snapshot";
import { money } from "../intake/preview";
import { levers } from "../results/presentation";
import { models } from "../catalogue";

type Props = { report: CostReport };
function offer(r: CostReport) {
  const c = r.commitment;
  return [
    ["Without commitment", c.monthlyWithoutCommitmentUsd],
    ["Eligible list charges", c.eligibleListUsd],
    ["Extra savings at 20%", c.discountUsd],
    ["With commitment", c.monthlyWithCommitmentUsd],
  ] as const;
}
export function Commitment({ report: r }: Props) {
  return (
    <section className="pr-offer">
      <div className="pr-title">
        <h4>Meterline committed capacity</h4>
        <span className="pr-tag">Optional</span>
      </div>
      <p>
        This hypothetical offer requires a capacity commitment. The 20% discount
        applies only to remaining list charges on this plan. Batch and cache
        charges are excluded. The headline savings assume no commitment.
      </p>
      <dl className="pr-values">
        {offer(r).map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>
              {money(value)}
              <span>/mo</span>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function NextStep({ report: r }: Props) {
  const band = r.savingsBand;
  const high = band === "over-1000";
  const watch = band === "under-50" || band === "already-efficient";
  const review = r.qualityReviewRequired;
  const names = [...new Set(r.lines.map((line) => line.currentModel))];
  const title = review
    ? "Validate the flagged workloads first"
    : high
      ? "Review your savings with Meterline"
      : band === "already-efficient"
        ? "You’re already cost-efficient"
        : watch
          ? "Weigh the effort before switching"
          : "Test the plan on real requests";
  return (
    <section className={"pr-next" + (high ? " pr-high" : "")}>
      <div className="pr-advice">
        <h4>{title}</h4>
        {review && (
          <p>
            Confirm the current model’s availability and test representative
            outputs against your quality requirement. Then update the inputs and
            recalculate.
          </p>
        )}
        {high && (
          <>
            <p>
              Estimated monthly savings exceed $1,000. Meterline can help assess
              which requests to route and whether steady demand justifies a
              capacity commitment.
            </p>
            <details>
              <summary>
                Prepare for a Meterline call{" "}
                <ChevronDown size={17} aria-hidden="true" />
              </summary>
              <p>
                Bring a recent invoice and examples of easy and difficult
                requests. Compare the {money(r.optimizedMonthlyUsd)} monthly
                estimate with your bill.{" "}
                {r.commitment.eligibleListUsd === "0.00" ? (
                  "This plan has no eligible list charges. Ask how to pilot routing without losing quality."
                ) : (
                  <>
                    Ask how much of the {money(r.commitment.eligibleListUsd)} in
                    eligible charges you could reliably commit to and how to
                    test routing without losing quality.
                  </>
                )}
              </p>
              <p>
                Send an inquiry to discuss your workloads. A meeting time is
                arranged separately.
              </p>
            </details>
          </>
        )}
        {watch && (
          <>
            <p>
              {band === "already-efficient"
                ? "No eligible plan reduces your bill at these prices and quality settings."
                : "Estimated savings are below $50 a month. Testing and migration could cost more than you save."}{" "}
              A price-drop alert could help you decide when to check again. You
              can sign up with your report.
            </p>
            <details>
              <summary>
                See which prices to watch{" "}
                <ChevronDown size={17} aria-hidden="true" />
              </summary>
              <p>
                Recheck these models after a price change. Compare input, output
                and cache rates using the same workload.
              </p>
              <div className="pr-links">
                {names.map((name) => (
                  <a
                    key={name}
                    href={models.find((m) => m.name === name)!.source}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {name} pricing <ArrowUpRight size={14} aria-hidden="true" />
                  </a>
                ))}
              </div>
            </details>
          </>
        )}
        {!review && band === "standard" && (
          <p>
            Start with one workload. Compare quality and latency on a
            representative sample, then check billed tokens, cache hits and
            batch completion before expanding.
          </p>
        )}
      </div>
      <SaveReport report={r} />
    </section>
  );
}

export function Methodology({ report: r }: Props) {
  const a = r.assumptions;
  const facts = [
    [
      "Starting point",
      a.baseline +
        " The engine uses the applicable context band and " +
        r.scenario.deepSeekPeriod +
        " DeepSeek rates. Follow the pricing links in each workload to verify the snapshot from " +
        r.catalogueChecked +
        ".",
    ],
    [
      "Model selection",
      "Keep the model, switch the whole workload or route part of it. Compare the final bills of eligible plans. Alternatives must meet the task tier, production and token requirements. Tiers reflect documented capabilities. Test quality on your data.",
    ],
    [
      "Routing trial",
      a.routing +
        " Whole requests round down. Switching and routing are mutually exclusive within a workload.",
    ],
    [
      "Batch before caching",
      "The selected models determine which discounts are available. Compare standard processing with batching the share that can wait 24 hours. Use batch only if it reduces the final cost after caching. Unsupported discounts contribute zero.",
    ],
    [
      "Cache eligibility",
      "Assume a " +
        r.scenario.cacheHitBps / 100 +
        "% hit rate on eligible repeated prefixes, subject to provider minimums and pricing rules. " +
        a.cache,
    ],
    [
      "Optional capacity",
      a.commitment +
        " Keeping it separate prevents overlap with batch savings, cache reads and writes.",
    ],
    [
      "Annual estimate",
      a.annual +
        " Annual savings use the exact monthly saving multiplied by 12. No savings are guaranteed.",
    ],
    [
      "Reading the charts",
      "Spend bars use current spend as 100%. The four segments divide the unrounded monthly saving. Currency rounds half up to cents and percentages to two decimal places. Rounded figures may differ slightly when added. With zero savings there are no contribution percentages.",
    ],
  ];
  const amounts = [
    ["Current monthly spend", r.currentMonthlyUsd],
    ["Optimised monthly spend", r.optimizedMonthlyUsd],
    ["Monthly savings", r.monthlySavingsUsd],
    ["Annual savings", r.annualSavingsUsd],
    ...levers.map(([key, label]) => [label, r.contributionsUsd[key]] as const),
    ...offer(r),
  ] as const;
  return (
    <details className="pr-method" id="pr-method">
      <summary>
        Assumptions and exact amounts{" "}
        <ChevronDown size={18} aria-hidden="true" />
      </summary>
      <h5>Exact amounts in USD</h5>
      <dl className="pr-values">
        {amounts.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{"$" + value}</dd>
          </div>
        ))}
      </dl>
      <div className="pr-facts">
        {facts.map(([name, fact]) => (
          <div key={name}>
            <h5>{name}</h5>
            <p>{fact}</p>
          </div>
        ))}
      </div>
    </details>
  );
}
