import { z } from "zod";
import { models } from "../catalogue";
const count = z.int().nonnegative();
const amounts = { current_micros: count, optimized_micros: count };
const line = z
  .object({
    model_id: z.string().refine((id) => models.some((m) => m.id === id)),
    requests: count.positive(),
    input_tokens: count,
    output_tokens: count,
    ...amounts,
  })
  .refine((l) => l.optimized_micros <= l.current_micros);
// Deliberately strip unknown fields at BOTH levels. Never spread a joined database row.
export const publicSnapshot = z
  .object({
    id: z.uuid(),
    catalogue_checked: z.iso.date(),
    ...amounts,
    report_lines: z.array(line).min(1),
  })
  .refine((r) => r.optimized_micros <= r.current_micros);
