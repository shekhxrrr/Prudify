import { z } from "zod";
import { models, checked } from "../catalogue/index.ts";
import { providers } from "../catalogue/schema.ts";
import {
  workloadSchema,
  workloadsSchema,
  taskLabels,
  type Workload,
} from "../engine/workload.ts";

export const qualityLabels = {
  frontier: "Must stay frontier",
  general: "Good enough is fine",
  cheapest: "Cheapest that works",
} as const satisfies Record<Workload["quality"], string>;

export const fields = [
  "provider",
  "model_id",
  "task",
  "quality",
  "requests",
  "input_tokens",
  "output_tokens",
  "prefix_pct",
  "delay_pct",
] as const;
export type Field = (typeof fields)[number];
export const maxDescription = 2000;
export const maxExtracted = 6;
export const maxLines = 100;
export const status = z.enum([
  "stated",
  "inferred",
  "missing",
  "ambiguous",
  "unsupported",
]);
export type Mark = z.infer<typeof status>;
const numeric = z.string().max(24);
export const valuesSchema = z
  .strictObject({
    provider: z.union([z.literal(""), z.enum(providers)]),
    model_id: z.string().max(120),
    task: z.union([z.literal(""), workloadSchema.shape.task]),
    quality: z.union([z.literal(""), workloadSchema.shape.quality]),
    requests: numeric,
    input_tokens: numeric,
    output_tokens: numeric,
    prefix_pct: numeric,
    delay_pct: numeric,
  })
  .refine(
    (v) =>
      !v.model_id ||
      models.some((m) => m.provider === v.provider && m.id === v.model_id),
  );
export type Values = z.infer<typeof valuesSchema>;
const marksSchema = z.partialRecord(z.enum(fields), status);
const rowSchema = z.strictObject({
  values: valuesSchema,
  marks: marksSchema,
  extracted: z.literal(true).optional(),
});
export type Row = z.infer<typeof rowSchema>;
export type Errors = Partial<Record<Field, string>>;

export function blank(): Row {
  return {
    values: {
      provider: "",
      model_id: "",
      task: "",
      quality: "",
      requests: "",
      input_tokens: "",
      output_tokens: "",
      prefix_pct: "0",
      delay_pct: "0",
    },
    marks: {},
  };
}

export function edit(row: Row, field: Field, value: string): Row {
  const values = { ...row.values, [field]: value };
  const marks = { ...row.marks };
  delete marks[field];
  if (field === "provider" && value !== row.values.provider) {
    values.model_id = "";
    delete marks.model_id;
  }
  return { ...row, values, marks };
}
export function isExtracted(row: Row) {
  return !!row.extracted || Object.keys(row.marks).length > 0;
}
export function isPristine(row: Row) {
  const empty = blank();
  return (
    !isExtracted(row) &&
    fields.every((key) => row.values[key] === empty.values[key])
  );
}
export function appendIntake(current: Row[], incoming: Row[]) {
  const kept = current.length === 1 && isPristine(current[0]!) ? [] : current;
  if (kept.length + incoming.length > maxLines) return null;
  return [...kept, ...incoming];
}

export const counts = ["requests", "input_tokens", "output_tokens"] as const;
export const shares = ["prefix_pct", "delay_pct"] as const;
export function parseCount(raw: string) {
  const s = raw.trim();
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(s)) return NaN;
  const n = Number(s.replaceAll(",", ""));
  return Number.isSafeInteger(n) ? n : NaN;
}
export function basisPoints(raw: string) {
  const match = /^(\d{1,3})(?:\.(\d{1,2}))?$/.exec(raw.trim());
  if (!match) return NaN;
  const n = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  return n <= 10000 ? n : NaN;
}
export function validate(v: Values) {
  const errors: Errors = {};
  for (const field of fields) if (!v[field].trim()) errors[field] = "Required";
  for (const field of counts) {
    if (!errors[field] && !Number.isSafeInteger(parseCount(v[field])))
      errors[field] = "Enter a whole number of 0 or more.";
  }
  if (parseCount(v.requests) === 0)
    errors.requests = "Enter at least 1 request.";
  for (const field of shares) {
    if (!errors[field] && !Number.isFinite(basisPoints(v[field])))
      errors[field] = "Use 0 to 100 with up to two decimals.";
  }
  const line = workloadSchema.safeParse({
    provider: v.provider,
    model_id: v.model_id,
    task: v.task,
    quality: v.quality,
    requests: parseCount(v.requests),
    input_tokens: parseCount(v.input_tokens),
    output_tokens: parseCount(v.output_tokens),
    prefix_bps: basisPoints(v.prefix_pct),
    delay_bps: basisPoints(v.delay_pct),
  });
  if (!line.success) {
    for (const issue of line.error.issues) {
      const key = issue.path[0];
      const field =
        key === "prefix_bps"
          ? "prefix_pct"
          : key === "delay_bps"
            ? "delay_pct"
            : (key as Field);
      if (fields.includes(field)) errors[field] ??= issue.message;
    }
  }
  return { errors, line: line.data };
}

// Keep the explicit review boundary independent of which tab happens to be visible.
export function reviewed(rows: Row[], confirmed: boolean) {
  if (!confirmed && rows.some(isExtracted)) return null;
  const parsed = workloadsSchema.safeParse(
    rows.map((row) => validate(row.values).line),
  );
  return parsed.success ? parsed.data : null;
}

// Drafts may be incomplete. The final engine schema is stricter than this storage shape.
export const storageKey = "prudify.workloads.v1";
const stored = z.strictObject({
  version: z.literal(1),
  snapshot: z.literal(checked),
  rows: z.array(rowSchema).min(1).max(maxLines),
});
export function serialize(rows: Row[]) {
  return JSON.stringify({ version: 1, snapshot: checked, rows });
}
export function restore(source: string | null) {
  if (source === null) return { rows: [blank()], reset: false };
  try {
    if (source.length <= 120000) {
      const result = stored.safeParse(JSON.parse(source));
      if (result.success) return { rows: result.data.rows, reset: false };
    }
  } catch {
    /* corrupted JSON */
  }
  return { rows: [blank()], reset: true };
}

export const intakeResult = z
  .strictObject({ rows: z.array(rowSchema).min(1).max(maxExtracted) })
  .refine(({ rows }) =>
    rows.every(
      (row) =>
        row.extracted &&
        fields.every((f) => {
          const mark = row.marks[f];
          return (
            mark &&
            Boolean(row.values[f]) ===
              (mark === "inferred" || mark === "stated")
          );
        }),
    ),
  );
export const taskOptions = Object.entries(taskLabels);
export const qualityOptions = Object.entries(qualityLabels);
