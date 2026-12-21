import type { Source } from "../server/snapshot";
import { useState } from "react";
import Image from "next/image";
import { ArrowUpRight, ChevronDown, Pencil } from "lucide-react";
import { models } from "../catalogue";
import type { Model } from "../catalogue/schema";
import { taskLabels } from "../engine";
import { qualityLabels } from "../intake/draft";
import { money } from "../intake/preview";
import {
  breakdown,
  proportion,
  unitPrice,
  type Line,
  type EditWorkload,
} from "../results/presentation";

const logos = {
  OpenAI: "openai",
  Anthropic: "claude-color",
  Google: "gemini-color",
  DeepSeek: "deepseek-color",
  Mistral: "mistral-color",
  Groq: "groq",
} satisfies Record<Model["provider"], string>;

function Identity({
  provider,
  name,
}: {
  provider: Model["provider"];
  name: string;
}) {
  return (
    <span className="pr-identity">
      <Image
        src={"/providers/" + logos[provider] + ".svg"}
        width={21}
        height={21}
        alt=""
        unoptimized
      />
      <span>
        <b>{name}</b>
        <span>{provider}</span>
      </span>
    </span>
  );
}

function Sources({
  price,
  quality,
  name,
}: {
  price: string;
  quality: string;
  name: string;
}) {
  return (
    <span className="pr-links">
      <a href={price} target="_blank" rel="noopener noreferrer">
        Pricing<span className="sr-only"> for {name} (new tab)</span>{" "}
        <ArrowUpRight size={14} aria-hidden="true" />
      </a>
      <a href={quality} target="_blank" rel="noopener noreferrer">
        Quality evidence<span className="sr-only"> for {name} (new tab)</span>{" "}
        <ArrowUpRight size={14} aria-hidden="true" />
      </a>
    </span>
  );
}

export function PlanDetails({
  line,
  sources = models,
}: {
  line: Line;
  sources?: Source[];
}) {
  const evidenceFor = (id: string, provider: string) =>
    sources.find((m) => m.id === id && m.provider === provider)!;
  const { workload: w, alternatives, qualityReviewRequired: review } = line;
  const task = taskLabels[w.task];
  const current = evidenceFor(w.model_id, w.provider);
  const { segments } = line.scenarios[line.selected]!;
  const pricing = breakdown(line);
  return (
    <div className="pr-detail">
      <div className="pr-reason">
        <div>
          <h5>{review ? "Check before switching" : "Why this plan"}</h5>
          <p>{line.reason}</p>
          <p>
            {w.input_tokens.toLocaleString("en-US")} input and{" "}
            {w.output_tokens.toLocaleString("en-US")} output tokens per request
            · {w.prefix_bps / 100}% repeated input · {w.delay_bps / 100}% can
            wait 24 hours
          </p>
          {line.selected === "routing" && <p>{line.routingNote}</p>}
        </div>
        <div>
          <h5>Quality for {task}</h5>
          <p>
            {qualityLabels[w.quality]} · Current tier <b>{line.currentTier}</b>
          </p>
          <Sources
            price={current.source}
            quality={current.evidence}
            name={current.name}
          />
        </div>
      </div>
      {line.warnings.length > 0 && (
        <ul className="pr-notes">
          {line.warnings.map((warning) => (
            <li key={warning}>{warning}</li>
          ))}
        </ul>
      )}
      <h5>{review ? "Illustrative pricing" : "How to run this workload"}</h5>
      {segments.map((s) => {
        const model = evidenceFor(s.modelId, s.provider);
        return (
          <div key={s.modelId} className="pr-segment">
            <div>
              <b>
                {s.provider} · {s.model}
              </b>{" "}
              · {model.tiers[task]} tier
              <p>
                {s.requests.toLocaleString("en-US")} requests ·{" "}
                {money(s.monthlyUsd)}/month
              </p>
              <Sources
                price={s.pricingSource}
                quality={model.evidence}
                name={s.model}
              />
            </div>
            <div>
              <p>
                {s.batchNote}. {model.notes}
              </p>
              {s.pools.map((pool) => (
                <p key={pool.mode}>
                  <b>
                    {pool.requests.toLocaleString("en-US")} {pool.mode} requests
                  </b>{" "}
                  · {pool.hits.toLocaleString("en-US")} cache hits.{" "}
                  {pool.cacheNote}
                </p>
              ))}
            </div>
          </div>
        );
      })}
      <details className="pr-audit">
        <summary>
          Exact workload amounts in USD{" "}
          <ChevronDown size={16} aria-hidden="true" />
        </summary>
        <dl className="pr-values">
          {(
            [
              ["Current", line.currentMonthlyUsd],
              ["Optimised", line.optimizedMonthlyUsd],
              ["Monthly savings", line.monthlySavingsUsd],
              ["Annual savings", line.annualSavingsUsd],
              ...pricing.map((i) => [i.label, i.amount] as const),
            ] as const
          ).map(([label, amount]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{"$" + amount}</dd>
            </div>
          ))}
        </dl>
      </details>
      {alternatives.length > 0 ? (
        <>
          <h5>Alternative models</h5>
          <p>
            Ranked by monthly list cost for this workload, before batch, caching
            or routing. Rates are per million tokens. A higher list price can
            still give a lower final bill.
          </p>
          <ol className="pr-options">
            {alternatives.map((alt) => {
              const chosen =
                !review &&
                segments.some(
                  (s) =>
                    s.modelId === alt.modelId && s.provider === alt.provider,
                );
              return (
                <li
                  key={alt.modelId}
                  className={chosen ? "pr-chosen" : undefined}
                >
                  <div className="pr-between">
                    <Identity name={alt.name} provider={alt.provider} />
                    {chosen && (
                      <span className="pr-tag">
                        {line.selected === "routing"
                          ? "Routing partner"
                          : "Recommended"}
                      </span>
                    )}
                  </div>
                  <div className="pr-listprice">
                    <b>{money(alt.listMonthlyUsd)}</b> / month at list
                  </div>
                  <p>
                    Input <b>{unitPrice(alt.inputPerMillionUsd)}</b> · Output{" "}
                    <b>{unitPrice(alt.outputPerMillionUsd)}</b> · {alt.band}
                  </p>
                  <p>{alt.reason}</p>
                  <p>{alt.tradeOff}</p>
                  <Sources
                    price={alt.pricingSource}
                    quality={alt.evidence}
                    name={alt.name}
                  />
                </li>
              );
            })}
          </ol>
        </>
      ) : (
        <p>
          No alternative meets the production, task quality and token
          requirements.
        </p>
      )}
    </div>
  );
}

export function WorkloadResult({
  line,
  number,
  onEdit,
  sources,
}: {
  line: Line;
  number: number;
  onEdit?: EditWorkload;
  sources?: Source[];
}) {
  const [open, setOpen] = useState(false);
  const w = line.workload;
  const plan = line.scenarios[line.selected]!;
  const review = line.qualityReviewRequired;
  const strategy = review
    ? "Review required"
    : { keep: "Keep", downgrade: "Switch to", routing: "Split traffic" }[
        line.selected
      ];
  const saved = proportion(line.monthlySavingsUsd, line.currentMonthlyUsd);
  return (
    <details className="pr-row" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>
        <span className="pr-task">
          <span>
            Workload {number} · {w.requests.toLocaleString("en-US")} requests
          </span>
          <b>{taskLabels[w.task]}</b>
        </span>
        <span className="pr-current">
          <span>Current · {money(line.currentMonthlyUsd)}/mo</span>
          <Identity provider={w.provider} name={line.currentModel} />
        </span>
        <span className="pr-selected">
          <span className={review ? "pr-review" : ""}>
            {strategy} · {money(line.optimizedMonthlyUsd)}/mo
          </span>
          {plan.segments.map((s) => (
            <Identity key={s.modelId} provider={s.provider} name={s.model} />
          ))}
        </span>
        <span className="pr-saved">
          <span>{review ? "Illustrative savings" : "Monthly savings"}</span>
          <span className="pr-amount">
            <b>{money(line.monthlySavingsUsd)}</b>
            {saved.label !== "—" && <span>{saved.label}</span>}
          </span>
        </span>
        <ChevronDown size={19} aria-hidden="true" />
      </summary>
      {open && (
        <div className="pr-inside">
          <PlanDetails line={line} sources={sources} />
          {onEdit && (
            <button
              type="button"
              className="pr-edit"
              onClick={() => onEdit(number)}
            >
              <Pencil size={14} aria-hidden="true" />
              Edit workload {number}
            </button>
          )}
        </div>
      )}
    </details>
  );
}
