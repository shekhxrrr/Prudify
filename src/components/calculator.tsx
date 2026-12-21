"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  ArrowRight,
  ListFilter,
  Plus,
  Sparkles,
  LoaderCircle,
} from "lucide-react";
import { Button } from "./ui/button";
import WorkloadLine from "./workload-line";
import CostPreview from "./cost-preview";
import {
  appendIntake,
  blank,
  edit,
  isExtracted,
  isPristine,
  maxDescription,
  maxExtracted,
  maxLines,
  restore,
  serialize,
  storageKey,
  validate,
  type Row,
} from "../intake/draft";
import { requestDraft } from "../intake/client";
import { preview } from "../intake/preview";
import type { CostReport } from "../engine";
import "./calculator.css";
import "./results.css";

const textKey = "prudify.description.v1";
const storageError =
  "Browser storage is unavailable. Keep this page open to retain your changes.";
function focusAfterRender(selector: string) {
  requestAnimationFrame(() => {
    const target = document.querySelector<HTMLElement>(selector);
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({
      block: selector === "#cost-preview" ? "start" : "center",
    });
  });
}

export default function Calculator() {
  const [rows, setRows] = useState<Row[]>([blank()]);
  const [plain, setPlain] = useState(false);
  const [text, setText] = useState("");
  const [ready, setReady] = useState(false);
  const [storageNotice, setStorageNotice] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [report, setReport] = useState<CostReport | null>(null);
  const review = rows.some(isExtracted);
  const errorList = rows.map((row) =>
    attempted ? validate(row.values).errors : {},
  );
  const invalid = errorList.some((errors) => Object.keys(errors).length);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        const saved = restore(localStorage.getItem(storageKey));
        setRows(saved.rows);
        if (saved.reset)
          setStorageNotice(
            "The saved workload format has changed or is damaged. Please enter the workloads again.",
          );
        const draft = sessionStorage.getItem(textKey);
        if (draft && draft.length <= maxDescription) setText(draft);
        setPlain(sessionStorage.getItem(textKey + ".mode") === "plain");
      } catch {
        setStorageNotice(storageError);
      }
      setReady(true);
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  function mode(next: boolean) {
    setPlain(next);
    setNotice("");
    try {
      sessionStorage.setItem(textKey + ".mode", next ? "plain" : "manual");
    } catch {
      setStorageNotice(storageError);
    }
  }
  function describe(next: string) {
    setText(next);
    setReport(null);
    setNotice("");
    try {
      if (next) sessionStorage.setItem(textKey, next);
      else sessionStorage.removeItem(textKey);
    } catch {
      setStorageNotice(storageError);
    }
  }
  function change(next: Row[], structural = false) {
    setRows(next);
    setConfirmed(false);
    setReport(null);
    setNotice("");
    if (structural) setAttempted(false);
    try {
      if (next.length === 1 && isPristine(next[0]!))
        localStorage.removeItem(storageKey);
      else localStorage.setItem(storageKey, serialize(next));
      if (storageNotice && storageNotice !== storageError) setStorageNotice("");
    } catch {
      setStorageNotice(storageError);
    }
  }
  function add() {
    if (rows.length >= maxLines) return;
    change([...rows, blank()], true);
    focusAfterRender("#workload-" + (rows.length + 1) + "-provider");
  }
  function remove(index: number) {
    const next =
      rows.length === 1 ? [blank()] : rows.filter((_, i) => index !== i);
    change(next, true);
    focusAfterRender(
      "#workload-" + Math.min(index + 1, next.length) + "-provider",
    );
  }
  async function parse(e: FormEvent) {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    setReport(null);
    setConfirmed(false);
    setNotice("");
    const result = await requestDraft(text);
    setBusy(false);
    mode(false);
    if ("error" in result) {
      setNotice(
        result.error +
          " Use manual input below. Your description is still in Plain English.",
      );
      focusAfterRender("#wl-notice");
      return;
    }
    const next = appendIntake(rows, result.rows);
    if (!next) {
      setNotice(
        "This would exceed 100 workloads. Your existing entries are unchanged.",
      );
      focusAfterRender("#wl-notice");
      return;
    }
    const first = next.length - result.rows.length + 1;
    change(next, true);
    setNotice(
      "Review " +
        (result.rows.length === 1
          ? "workload " + first
          : "workloads " + first + " to " + next.length) +
        ". Check the inferred values and fill in any blanks.",
    );
    focusAfterRender("#wl-notice");
  }
  function calculate(e: FormEvent) {
    e.preventDefault();
    setAttempted(true);
    setNotice("");
    try {
      const result = preview(
        rows,
        confirmed,
        new Date().toISOString().slice(0, 10),
      );
      setReport(result);
      focusAfterRender(
        result
          ? "#cost-preview"
          : "#calculator [aria-invalid=true]:not(:disabled)",
      );
    } catch {
      setReport(null);
      setNotice(
        "We couldn’t calculate this estimate. Check the workload values and try again.",
      );
      focusAfterRender("#wl-notice");
    }
  }
  return (
    <section className="wrap" id="calculator" aria-labelledby="calc-title">
      <div className="wl-heading">
        <h2 id="calc-title">Cost calculator</h2>
        <div className="wl-switch" role="group" aria-label="Input method">
          <button
            type="button"
            aria-pressed={!plain}
            disabled={!ready || busy}
            onClick={() => mode(false)}
          >
            <ListFilter size={17} />
            Manual input
          </button>
          <button
            type="button"
            aria-pressed={plain}
            disabled={!ready || busy}
            onClick={() => mode(true)}
          >
            <Sparkles size={16} />
            Plain English
          </button>
        </div>
      </div>
      {storageNotice && (
        <p role="status" className="wl-warning">
          {storageNotice}
        </p>
      )}
      {notice && (
        <p role="status" tabIndex={-1} id="wl-notice">
          {notice}
        </p>
      )}
      {plain ? (
        <form className="wl-card wl-ai" onSubmit={parse} aria-busy={busy}>
          <label htmlFor="workload-text">Describe your workloads</label>
          <p id="text-help">
            Include model names, monthly requests and average input and output
            tokens. You can describe up to {maxExtracted} workloads at once.
          </p>
          <textarea
            id="workload-text"
            rows={5}
            maxLength={maxDescription}
            required
            value={text}
            disabled={busy}
            placeholder="We use GPT-OSS 20B on Groq to tag 40,000 tickets a month. Each request averages 600 input and 60 output tokens. Half the requests can wait 24 hours."
            aria-describedby="text-help text-privacy"
            onChange={(e) => describe(e.target.value)}
          />
          <div className="wl-text-tools">
            <button
              type="button"
              disabled={!text || busy}
              onClick={() => describe("")}
            >
              Clear text
            </button>
            <span>{text.length.toLocaleString("en-US")} / 2,000</span>
          </div>
          <div className="wl-actions">
            <p id="text-privacy">
              This tab keeps the draft. Extracting sends your description to
              Groq and adds editable workloads. Leave out personal details and
              secrets.
            </p>
            <Button
              type="submit"
              className="wl-primary"
              disabled={!ready || !text.trim() || busy}
            >
              {busy ? (
                <>
                  <LoaderCircle
                    className="motion-safe:animate-spin"
                    size={18}
                  />
                  Extracting…
                </>
              ) : (
                <>
                  Extract workloads <ArrowRight size={17} />
                </>
              )}
            </Button>
          </div>
        </form>
      ) : (
        <form onSubmit={calculate} noValidate>
          <fieldset
            disabled={!ready}
            className="wl-list"
            aria-label="Workload inputs"
          >
            {rows.map((row, index) => (
              <WorkloadLine
                key={index}
                row={row}
                index={index}
                errors={errorList[index]!}
                single={rows.length === 1}
                change={(field, value) =>
                  change(
                    rows.map((r, i) =>
                      i === index ? edit(r, field, value) : r,
                    ),
                  )
                }
                remove={() => remove(index)}
              />
            ))}
          </fieldset>
          {review && (
            <div className="wl-review">
              <label>
                <input
                  type="checkbox"
                  checked={confirmed}
                  aria-invalid={attempted && !confirmed}
                  aria-describedby={
                    attempted && !confirmed ? "wl-confirm-error" : undefined
                  }
                  onChange={(e) => {
                    setConfirmed(e.target.checked);
                    setReport(null);
                  }}
                />
                I’ve reviewed the extracted workloads and their assumptions.
              </label>
              {attempted && !confirmed && (
                <p id="wl-confirm-error" className="wl-error" role="alert">
                  Confirm your review before calculating.
                </p>
              )}
            </div>
          )}
          {invalid && (
            <p className="wl-error" role="alert">
              Check the highlighted fields before calculating.
            </p>
          )}
          <div className="wl-actions">
            <Button
              className="wl-add"
              variant="ghost"
              disabled={!ready || rows.length >= maxLines}
              onClick={add}
            >
              <Plus size={18} />{" "}
              {rows.length >= maxLines ? "100 workload limit" : "Add workload"}
            </Button>
            <Button type="submit" className="wl-primary" disabled={!ready}>
              Calculate savings <ArrowRight size={17} />
            </Button>
          </div>
          <p className="wl-local">
            {storageNotice === storageError
              ? ""
              : "Workloads are saved in this browser. "}
            Calculations run on your device.
          </p>
        </form>
      )}
      {!plain && report && (
        <CostPreview
          report={report}
          onEdit={(number) =>
            focusAfterRender("#workload-" + number + "-provider")
          }
        />
      )}
    </section>
  );
}
