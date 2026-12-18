import { z } from "zod";
export const providers = [
  "OpenAI",
  "Anthropic",
  "Google",
  "Mistral",
  "DeepSeek",
  "Groq",
] as const;
export const tasks = [
  "Chat",
  "Classification/extraction",
  "Summarisation",
  "Code generation",
  "RAG/Q&A",
  "Agentic/multi-step",
] as const;
export const levels = ["Frontier", "General", "Focused"] as const;
const url = z.url({ protocol: /^https$/ });
// Exact decimal USD strings per million tokens. Reject floating point input.
const price = z.string().regex(/^(0|[1-9]\d{0,5})(\.\d{1,6})?$/);
const positive = price.refine((x) => /[1-9]/.test(x));
const pair = { input: positive, output: positive };
const absent = z.enum(["unknown", "unsupported"]);
const cache = z.union([
  absent,
  z.strictObject({
    read: positive,
    minimum: z.int().positive().nullable(),
    // Eligibility and billing granularity are separate constraints.
    blockTokens: z.int().positive().optional(),
    uncachedTailTokens: z.int().nonnegative().optional(),
    writes: z.array(
      z.strictObject({ minutes: z.int().positive(), price: positive }),
    ),
    storagePerHour: price.nullable(),
    rule: z.string().min(10),
  }),
]);
export const card = z.strictObject({
  ...pair,
  cache,
  batch: z.union([
    absent,
    z.strictObject({
      ...pair,
      cacheStack: z.enum(["yes", "no", "unknown"]),
      read: positive.optional(),
    }),
  ]),
});
export type Card = z.infer<typeof card>;
const entry = z.strictObject({
  provider: z.enum(providers),
  name: z.string().min(2),
  id: z.string().min(3),
  position: z.enum(["Flagship", "Upper", "Mid-tier", "Smallest"]),
  status: z.enum(["Production", "Preview"]),
  context: z.string().min(2),
  outputLimit: z.string().nullable(),
  source: url,
  evidence: url,
  notes: z.string().min(20),
  tiers: z.record(z.enum(tasks), z.enum(levels)),
  standard: card,
  alternate: z
    .union([
      z.strictObject({ aboveInput: z.int().positive(), rates: card }),
      z.strictObject({ period: z.literal("off-peak"), rates: card }),
    ])
    .optional(),
  reviewBefore: z.iso.date().optional(),
});
export type Model = z.infer<typeof entry>;
export const catalogueSchema = z
  .array(entry)
  .nonempty()
  .superRefine((items, ctx) => {
    const seen = new Set<string>();
    for (const [i, item] of items.entries()) {
      const key = item.provider + "/" + item.id;
      if (seen.has(key))
        ctx.addIssue({
          code: "custom",
          path: [i, "id"],
          message: "Duplicate model",
        });
      seen.add(key);
    }
  });
export function micros(usd: string): bigint {
  const [whole, fraction = ""] = price.parse(usd).split(".");
  return BigInt(whole!) * 1_000_000n + BigInt(fraction.padEnd(6, "0"));
}
