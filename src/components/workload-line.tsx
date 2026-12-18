import { ChevronDown, Layers, Trash2, RotateCcw } from "lucide-react";
import { models } from "../catalogue";
import { providers } from "../catalogue/schema";
import {
  basisPoints,
  qualityOptions,
  taskOptions,
  type Field,
  type Row,
  type Errors,
} from "../intake/draft";
import { Button } from "./ui/button";

const labels: Record<Field, string> = {
  provider: "Provider",
  model_id: "Model",
  task: "Task type",
  quality: "Quality requirement",
  requests: "Requests per month",
  input_tokens: "Input tokens per request",
  output_tokens: "Output tokens per request",
  prefix_pct: "Repeated share of input tokens",
  delay_pct: "Requests that can wait 24 hours",
};
const placeholders: Partial<Record<Field, string>> = {
  provider: "Select provider",
  model_id: "Select model",
  task: "Select task",
  quality: "Select quality",
  requests: "e.g. 40,000",
  input_tokens: "e.g. 1,200",
  output_tokens: "e.g. 300",
};
const marks = {
  inferred: "Inferred",
  stated: "From text",
  missing: "Missing",
  ambiguous: "Unclear",
  unsupported: "Unsupported",
};
const providerOptions = providers.map((p) => [
  p,
  p === "Google" ? "Google (Gemini)" : p,
]);

type Props = {
  index: number;
  row: Row;
  errors: Errors;
  single: boolean;
  change: (field: Field, value: string) => void;
  remove: () => void;
};
export default function WorkloadLine({
  index,
  row,
  errors,
  single,
  change,
  remove,
}: Props) {
  const number = index + 1;
  const { values } = row;
  const choices = models
    .filter((m) => m.provider === values.provider)
    .map((m) => [m.id, m.name + (m.status === "Preview" ? " (preview)" : "")]);

  function control(field: Field, options?: string[][]) {
    const id = "workload-" + number + "-" + field;
    const mark = row.marks[field],
      error = errors[field];
    const percent = field === "prefix_pct" || field === "delay_pct";
    const value = values[field];
    const n = percent ? basisPoints(value) / 100 : 0;
    const level = Number.isFinite(n) ? n : 0;
    const props = {
      id,
      value,
      "aria-invalid": !!error,
      "aria-required": true,
      "aria-describedby":
        [mark ? id + "-mark" : "", error ? id + "-error" : ""]
          .filter(Boolean)
          .join(" ") || undefined,
    };
    const label = (
      <div className="wl-label">
        <label htmlFor={id}>{labels[field]}</label>
        {mark && (
          <span id={id + "-mark"} data-origin={mark}>
            {marks[mark]}
          </span>
        )}
      </div>
    );
    return (
      <div className={"wl-field" + (percent ? " wl-share" : "")}>
        {label}
        {options ? (
          <div className="wl-select">
            <select
              {...props}
              disabled={field === "model_id" && !values.provider}
              onChange={(e) => change(field, e.target.value)}
            >
              <option value="">
                {field === "model_id" && !values.provider
                  ? "Choose provider first"
                  : placeholders[field]}
              </option>
              {options.map(([key, title]) => (
                <option key={key} value={key}>
                  {title}
                </option>
              ))}
            </select>
            <ChevronDown size={16} aria-hidden="true" />
          </div>
        ) : (
          <div className="wl-input">
            <input
              {...props}
              type="text"
              inputMode={percent ? "decimal" : "numeric"}
              autoComplete="off"
              maxLength={24}
              placeholder={placeholders[field]}
              onChange={(e) => change(field, e.target.value)}
            />
            {percent && <span aria-hidden="true">%</span>}
          </div>
        )}
        {percent && (
          <input
            type="range"
            aria-label={labels[field] + " slider"}
            aria-valuetext={
              Number.isFinite(n) ? level + " percent" : "Enter a percentage"
            }
            min="0"
            max="100"
            step="1"
            value={Math.round(level)}
            style={{
              backgroundImage:
                "linear-gradient(to right, #008367 " +
                level +
                "%, #dbe8e2 " +
                level +
                "%)",
            }}
            onChange={(e) => change(field, e.target.value)}
          />
        )}
        {error && (
          <span className="wl-error" id={id + "-error"}>
            {error}
          </span>
        )}
      </div>
    );
  }

  return (
    <fieldset className="wl-card" aria-labelledby={"wl-heading-" + number}>
      <div className="wl-top">
        <h3 id={"wl-heading-" + number}>
          <Layers size={18} aria-hidden="true" />
          Workload {number}
        </h3>
        <Button
          variant="ghost"
          className="wl-remove"
          onClick={remove}
          aria-label={(single ? "Clear" : "Remove") + " workload " + number}
        >
          {single ? <RotateCcw size={15} /> : <Trash2 size={15} />}{" "}
          {single ? "Clear" : "Remove"}
        </Button>
      </div>
      <div className="wl-body">
        <div className="wl-selects">
          {control("provider", providerOptions)}
          {control("model_id", choices)}
          {control("task", taskOptions)}
          {control("quality", qualityOptions)}
        </div>
        <div className="wl-counts">
          {control("requests")}
          {control("input_tokens")}
          {control("output_tokens")}
        </div>
        <div className="wl-shares">
          {control("prefix_pct")}
          {control("delay_pct")}
        </div>
      </div>
    </fieldset>
  );
}
