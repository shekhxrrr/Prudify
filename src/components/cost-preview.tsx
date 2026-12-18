import type { CostReport } from "../engine";
import { money } from "../intake/preview";

export default function CostPreview({ report }: { report: CostReport }) {
  const details = [
    ["Current monthly spend", report.currentMonthlyUsd],
    ["Optimised monthly spend", report.optimizedMonthlyUsd],
    ["Monthly savings", report.monthlySavingsUsd],
    ["Annual savings", report.annualSavingsUsd],
  ] as const;
  return (
    <section
      className="wl-results"
      id="cost-preview"
      aria-labelledby="preview-heading"
      tabIndex={-1}
    >
      <h3 id="preview-heading">Your estimate</h3>
      {report.qualityReviewRequired && (
        <p className="wl-warning">
          Check the quality requirement. At least one workload has no qualifying
          lower-cost switch. Its costs are illustrative.
        </p>
      )}
      <dl>
        {details.map(([label, amount]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd title={"Exact USD " + amount}>{money(amount)}</dd>
          </div>
        ))}
      </dl>
      {report.savingsBand === "already-efficient" && (
        <p>Your workload already looks efficient at these rates.</p>
      )}
      {report.savingsBand === "under-50" && (
        <p>
          Estimated savings are under $50 a month. Check whether switching is
          worth the effort.
        </p>
      )}
      <p>
        USD at list prices checked {report.catalogueChecked}. Annual savings
        assume steady usage. Figures are rounded after calculation and exclude a
        capacity commitment.
      </p>
      {report.assumptions.refreshRequired.length > 0 && (
        <p>
          Some cache prices need review. Savings on those cache rates are
          excluded.
        </p>
      )}
      <details>
        <summary>Assumptions and exact amounts</summary>
        <p>
          Each plan keeps, switches or routes requests before comparing batch
          and cache prices. A routing trial sends 30% of requests to a smaller
          model. Eligible prefixes assume a 50% hit rate. A separate 20%
          commitment would apply only to remaining list charges.
        </p>
        {details.map(([label, amount]) => (
          <p key={label}>
            {label} · {"$" + amount}
          </p>
        ))}
        {report.lines.map((item, i) => (
          <div key={i}>
            <strong>
              Workload {i + 1} · {item.currentModel}
            </strong>
            <p>{item.reason}</p>
            {item.warnings.map((w) => (
              <p key={w}>{w}</p>
            ))}
          </div>
        ))}
      </details>
    </section>
  );
}
