"use client";
import type { Source } from "../server/snapshot";
import { ArrowDownRight, Pencil, TriangleAlert } from "lucide-react";
import type { DisplayReport as CostReport } from "../server/snapshot";
import { money } from "../intake/preview";
import {
  breakdown,
  proportion,
  type EditWorkload,
} from "../results/presentation";
import { WorkloadResult } from "./workload-result";
import { Commitment, Methodology, NextStep } from "./report-guidance";

function Overview({ report: r }: { report: CostReport }) {
  const saved = proportion(r.monthlySavingsUsd, r.currentMonthlyUsd);
  const annual = money(r.annualSavingsUsd);
  return (
    <div className="pr-overview">
      <div className="pr-annual">
        <div>Estimated annual savings</div>
        <strong className={annual.length > 14 ? "pr-long" : ""}>
          {annual}
        </strong>
        <div className="pr-month">
          <b>{money(r.monthlySavingsUsd)}</b> monthly savings
        </div>
      </div>
      <div className="pr-spend">
        <div className="pr-between">
          <h4>Monthly spend</h4>
          {saved.label !== "—" && (
            <span className="pr-reduction">
              {saved.label !== "0%" && (
                <ArrowDownRight size={16} aria-hidden="true" />
              )}
              {saved.label} reduction
            </span>
          )}
        </div>
        {(
          [
            ["Current", r.currentMonthlyUsd],
            ["Optimised", r.optimizedMonthlyUsd],
          ] as const
        ).map(([label, amount]) => (
          <div key={label}>
            <div className="pr-between">
              <span>{label}</span>
              <b>{money(amount)}</b>
            </div>
            <div className="pr-track" aria-hidden="true">
              <span
                style={{ width: proportion(amount, r.currentMonthlyUsd).width }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Contributions({ report: r }: { report: CostReport }) {
  const items = breakdown(r);
  const copy = {
    downgrade:
      "A lower-cost model handles the full workload when it meets the task’s quality floor.",
    batch:
      "Eligible requests that can wait up to 24 hours qualify for lower batch rates.",
    caching:
      "Identical prefixes reduce costs when cheaper reads cover cache writes and storage.",
    routing:
      "A smaller model handles easier requests. The original handles the rest.",
  };
  const unused = {
    downgrade: "No full model switch contributes savings to this plan.",
    routing:
      "The selected plans use one model per workload. No routing savings are added.",
    caching: "No eligible prefix produced net savings at the assumed hit rate.",
    batch: "The selected plans have no savings from delaying requests.",
  };
  return (
    <section aria-labelledby="pr-sources" className="pr-sources">
      <div className="pr-between">
        <h4 id="pr-sources">Where you save</h4>
        <span className="pr-muted">Monthly savings by lever</span>
      </div>
      <div className="pr-stack" aria-hidden="true">
        {items.map((i) => (
          <span
            key={i.key}
            className={"pr-" + i.key}
            style={{ width: i.share.width }}
          />
        ))}
      </div>
      <div className="pr-legend">
        {items.map((i) => (
          <div key={i.key}>
            <div className="pr-key">
              <span aria-hidden="true" className={"pr-" + i.key} />
              {i.label}
            </div>
            <div className="pr-amount">
              <b>{money(i.amount)}</b>
              {i.share.label !== "—" && (
                <span>
                  {i.share.label}
                  <span className="sr-only"> of monthly savings</span>
                </span>
              )}
            </div>
            <p>{i.amount === "0.00" ? unused[i.key] : copy[i.key]}</p>
          </div>
        ))}
      </div>
      <div className="pr-rule">
        <span>
          Each workload uses one model strategy. Totals use exact amounts before
          rounding.
        </span>
        <a
          href="#pr-method"
          onClick={() => {
            const details =
              document.querySelector<HTMLDetailsElement>("#pr-method");
            if (details) details.open = true;
          }}
        >
          See exact amounts
        </a>
      </div>
    </section>
  );
}

export default function CostPreview({
  report,
  onEdit,
  sources,
}: {
  report: CostReport;
  onEdit?: EditWorkload;
  sources?: Source[];
}) {
  const count = report.lines.length;
  const checked = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(report.catalogueChecked));
  const requiresReview = report.qualityReviewRequired;
  const earlyGuidance = report.savingsBand !== "standard" || requiresReview;
  return (
    <section
      className="pr-report"
      id="cost-preview"
      aria-labelledby="preview-heading"
      tabIndex={-1}
    >
      <div className="pr-between pr-heading">
        <div>
          <h3 id="preview-heading">Savings report</h3>
          <p>
            {count} workload{count === 1 ? "" : "s"} · USD ·{" "}
            <span>Prices checked {checked}</span>
          </p>
        </div>
        {onEdit && (
          <button type="button" className="pr-edit" onClick={() => onEdit(1)}>
            <Pencil size={15} aria-hidden="true" />
            Edit workloads
          </button>
        )}
      </div>
      {requiresReview && (
        <p className="pr-alert">
          <TriangleAlert size={20} aria-hidden="true" />
          <span>
            <b>Quality review required.</b> Check the flagged workloads for
            production availability and task quality. Their costs are
            illustrative. Validate them before acting on these totals.
          </span>
        </p>
      )}
      {report.assumptions.refreshRequired.length > 0 && (
        <p className="pr-alert">
          Some cache rates need a fresh price check. The estimate excludes those
          cache savings.
        </p>
      )}
      <div className="pr-panel">
        <Overview report={report} />
        <Contributions report={report} />
      </div>
      {earlyGuidance && onEdit && <NextStep report={report} />}
      <div className="pr-between pr-line-heading">
        <h4>Workload recommendations</h4>
        <span className="pr-muted">Expand to compare models</span>
      </div>
      <div className="pr-panel">
        {report.lines.map((line, index) => (
          <WorkloadResult
            key={index}
            line={line}
            number={index + 1}
            onEdit={onEdit}
            sources={sources}
          />
        ))}
      </div>
      <Commitment report={report} />
      {!earlyGuidance && onEdit && <NextStep report={report} />}
      <Methodology report={report} />
    </section>
  );
}
