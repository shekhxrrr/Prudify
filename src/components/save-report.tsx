"use client";
import { useRef, useState, type FormEvent } from "react";
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Link2,
  LockKeyhole,
} from "lucide-react";
import {
  contactSchema,
  optionFor,
  receiptSchema,
  spendBands,
  type Receipt,
} from "../lib/lead";
import type { DisplayReport } from "../server/snapshot";
import { Sharing } from "./sharing";

const delivery = {
  accepted:
    "Our email provider accepted the report email. Check your inbox and spam folder.",
  unavailable:
    "Email is unavailable for this address. Copy the link below to keep it.",
  failed: "The email provider declined the request. Copy your link below.",
  limited: "The email limit was reached. Copy your link below.",
  unconfirmed: "We couldn’t confirm email submission. Keep the link below.",
};
export function SaveReport({ report }: { report: DisplayReport }) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const operation = useRef<{ payload: string; id: string } | null>(null);
  const busy = useRef(false);
  const option = optionFor(report.savingsBand);
  const [interested, setInterested] = useState(false);
  function reveal(optIn: boolean) {
    setInterested(optIn);
    setOpen(true);
    requestAnimationFrame(() => document.getElementById("pr-email")?.focus());
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy.current) return;
    const data = new FormData(e.currentTarget);
    const parsed = contactSchema.safeParse({
      email: data.get("email"),
      company: data.get("company") || undefined,
      role: data.get("role") || undefined,
      spend: data.get("spend") || undefined,
      interest: interested ? option : "report",
    });
    if (!parsed.success) {
      setError(
        parsed.error.issues[0]?.path[0] === "email"
          ? "Enter a valid email address."
          : "Check your company, role and spend band. Remove any special control characters.",
      );
      return;
    }
    busy.current = true;
    setPending(true);
    setError("");
    try {
      const fields = {
        contact: parsed.data,
        workloads: report.lines.map((l) => l.workload),
      };
      const payload = JSON.stringify(fields);
      if (operation.current?.payload !== payload)
        operation.current = { payload, id: crypto.randomUUID() };
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        signal: AbortSignal.timeout(21000),
        body: JSON.stringify({ ...fields, requestId: operation.current.id }),
      });
      if (!response.ok) {
        if (response.status === 429)
          setError(
            "Save limit reached. Wait a minute and try again. Daily limits reset at midnight UTC.",
          );
        else if (response.status === 422)
          setError(
            "Check your contact details and workload sizes, then recalculate before saving.",
          );
        else if (response.status === 403)
          setError(
            "Open the calculator at its configured website address and try again.",
          );
        else throw Error();
        return;
      }
      const result = receiptSchema.parse(await response.json());
      if (result.interest !== parsed.data.interest) throw Error();
      operation.current = null;
      setReceipt(result);
      requestAnimationFrame(() =>
        document.getElementById("pr-receipt")?.focus(),
      );
    } catch {
      setError(
        "We couldn’t confirm the save. Your estimate is still here. Retry with the same details.",
      );
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  if (receipt)
    return (
      <div className="pr-save">
        <div id="pr-receipt" role="status" tabIndex={-1}>
          <h4>
            <CheckCircle2 size={22} aria-hidden="true" />
            Report saved
          </h4>
          {receipt.interest === "call" && (
            <p>
              Meterline received your call inquiry. No time has been booked.
            </p>
          )}
          {receipt.interest === "prices" && (
            <p>
              Your price-drop signup is recorded for these workloads. Automated
              monitoring is currently off.
            </p>
          )}
          <p>{delivery[receipt.mail]}</p>
        </div>
        <Sharing url={window.location.origin + "/r/" + receipt.id} open />
        <p className="pr-fine">
          Anyone with this link can see the workloads and costs. Your contact
          details stay private.
        </p>
      </div>
    );
  const action =
    option === "call"
      ? "Request a Meterline call"
      : option === "prices"
        ? "Sign up for price drops"
        : "Save and share report";
  return (
    <div className="pr-save">
      <h4>
        <Link2 size={22} aria-hidden="true" />
        {open ? "Save your report" : "Keep your results"}
      </h4>
      <p>
        Get a shareable link to these workloads, prices and recommendations.
      </p>
      {!open ? (
        <div className="pr-choices">
          <button
            type="button"
            className="pr-action"
            aria-label={action}
            onClick={() => reveal(option !== "report")}
          >
            {action}
            <ArrowRight aria-hidden="true" size={16} />
          </button>
          {option !== "report" && (
            <button
              type="button"
              className="pr-plain"
              onClick={() => reveal(false)}
            >
              Just save my report
            </button>
          )}
        </div>
      ) : (
        <form onSubmit={submit} method="post" aria-label="Save report">
          <fieldset disabled={pending}>
            <label>
              Email address
              <input
                id="pr-email"
                type="email"
                required
                name="email"
                autoComplete="email"
                maxLength={254}
                placeholder="you@company.com"
              />
            </label>
            <details>
              <summary>
                Company details (optional)
                <ChevronDown size={17} aria-hidden="true" />
              </summary>
              <div className="pr-fields">
                <label>
                  Company
                  <input
                    autoComplete="organization"
                    name="company"
                    maxLength={160}
                  />
                </label>
                <label>
                  Role
                  <input
                    autoComplete="organization-title"
                    name="role"
                    maxLength={100}
                  />
                </label>
                <label>
                  Monthly LLM spend
                  <select name="spend" defaultValue="">
                    <option value="">Choose a range</option>
                    {spendBands.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
              </div>
            </details>
            {option !== "report" && (
              <label className="pr-consent">
                <input
                  type="checkbox"
                  checked={interested}
                  onChange={(e) => setInterested(e.target.checked)}
                />
                <span>
                  {option === "call"
                    ? "I’d like Meterline to contact me about a call. This is an inquiry only."
                    : "Sign me up for price-drop alerts for these workloads. Automated monitoring is currently off."}
                </span>
              </label>
            )}
            <p className="pr-fine">
              <LockKeyhole aria-hidden="true" size={15} />
              Saving stores your details and requests a report email. Anyone
              with the link can see your workloads and costs. Contact details
              stay private.
            </p>
            <button className="pr-action" type="submit">
              {pending
                ? "Saving…"
                : interested
                  ? option === "call"
                    ? "Save and request a call"
                    : "Save and sign up"
                  : "Save report"}
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </fieldset>
          <span className="sr-only" role="status">
            {pending ? "Saving report" : ""}
          </span>
          {error && <p role="alert">{error}</p>}
        </form>
      )}
    </div>
  );
}
