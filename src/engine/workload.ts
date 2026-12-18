import { z } from "zod";
import { checked, models } from "../catalogue/index.ts";
import { providers, type Model } from "../catalogue/schema.ts";

// Keys match the check constraints in 001_foundation.sql.
export const taskLabels = {
  chat: "Chat",
  classification: "Classification/extraction",
  summary: "Summarisation",
  code: "Code generation",
  rag: "RAG/Q&A",
  agent: "Agentic/multi-step",
} as const satisfies Record<string, keyof Model["tiers"]>;

const score = { Focused: 1, General: 2, Frontier: 3 } as const;
const floor = {
  cheapest: score.Focused,
  general: score.General,
  frontier: score.Frontier,
};
const bps = z.int().min(0).max(10_000);

export const scenarioSchema = z.strictObject({
  // Scenario inputs, never inferred from prefix length or user spending.
  cacheHitBps: bps.default(5000),
  easyBps: z.int().min(0).max(9999).default(3000),
  deepSeekPeriod: z.enum(["peak", "off-peak"]).default("peak"),
  includeCommitment: z.boolean().default(false),
  allowFullSwitch: z.boolean().default(true),
  // Supply only after confirming explicit cache eligibility with the provider.
  confirmedFlashLiteStorageHours: z.int().min(1).max(744).optional(),
  asOf: z.iso
    .date()
    .refine((date) => date >= checked, "No earlier price history")
    .default(checked),
});
export type Scenario = z.output<typeof scenarioSchema>;
export type EngineOptions = z.input<typeof scenarioSchema>;

const fields = z.strictObject({
  provider: z.enum(providers),
  model_id: z.string().min(1).max(120),
  requests: z.int().positive(),
  input_tokens: z.int().nonnegative(),
  output_tokens: z.int().nonnegative(),
  task: z.enum(["chat", "classification", "summary", "code", "rag", "agent"]),
  quality: z.enum(["frontier", "general", "cheapest"]),
  prefix_bps: bps,
  delay_bps: bps,
});
export type Workload = z.infer<typeof fields>;

export function currentModel(line: Workload) {
  return models.find(
    (m) => m.provider === line.provider && m.id === line.model_id,
  );
}

// Catalogue labels use decimal K and M. An input-only limit is separate from output.
function tokens(label: string) {
  const parts = /^(\d+)(K|M)?(?: input)?$/.exec(label.replaceAll(",", ""));
  if (!parts) throw new Error("Unrecognised catalogue limit: " + label);
  return (
    Number(parts[1]) *
    (parts[2] === "M" ? 1_000_000 : parts[2] === "K" ? 1000 : 1)
  );
}
export function capacityError(
  m: Model,
  line: Pick<Workload, "input_tokens" | "output_tokens">,
) {
  if (m.outputLimit && line.output_tokens > tokens(m.outputLimit))
    return "Output exceeds the standard model limit";
  const total =
    line.input_tokens + (m.context.endsWith(" input") ? 0 : line.output_tokens);
  if (total > tokens(m.context))
    return "Request exceeds the model context window";
  return null;
}
export function meetsFloor(m: Model, line: Workload) {
  return score[m.tiers[taskLabels[line.task]]] >= floor[line.quality];
}

export const workloadSchema = fields.superRefine((line, ctx) => {
  if (!line.input_tokens && !line.output_tokens)
    ctx.addIssue({
      code: "custom",
      path: ["input_tokens"],
      message: "Enter at least one billable token",
    });
  if (line.prefix_bps && !line.input_tokens)
    ctx.addIssue({
      code: "custom",
      path: ["prefix_bps"],
      message: "A prefix needs input tokens",
    });
  const model = currentModel(line);
  if (!model) {
    ctx.addIssue({
      code: "custom",
      path: ["model_id"],
      message: "Unknown provider and model combination",
    });
    return;
  }
  const problem = capacityError(model, line);
  if (problem)
    ctx.addIssue({
      code: "custom",
      path: [problem.startsWith("Output") ? "output_tokens" : "input_tokens"],
      message: problem,
    });
});
export const workloadsSchema = z.array(workloadSchema).min(1).max(100);
