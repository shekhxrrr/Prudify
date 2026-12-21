import { z } from "zod";

export const spendBands = [
  "Under $50",
  "$50–$999",
  "$1,000–$9,999",
  "$10,000+",
] as const;
const field = (size: number) =>
  z
    .string()
    .max(size)
    .refine((s) => s.isWellFormed() && !/\p{Cc}/u.test(s))
    .transform((s) => s.trim())
    .optional();
export const contactSchema = z.strictObject({
  email: z.string().trim().max(254).toLowerCase().pipe(z.email()),
  company: field(160),
  role: field(100),
  spend: z.enum(spendBands).optional(),
  interest: z.enum(["report", "call", "prices"]),
});
export const reportId = z.uuidv4();
export const mailStatus = z.enum([
  "accepted",
  "unavailable",
  "failed",
  "limited",
  "unconfirmed",
]);
export const receiptSchema = z.strictObject({
  id: reportId,
  mail: mailStatus,
  interest: contactSchema.shape.interest,
});
export type Contact = z.infer<typeof contactSchema>;
export type Receipt = z.infer<typeof receiptSchema>;
export type MailStatus = z.infer<typeof mailStatus>;
export function optionFor(band: string) {
  if (band === "over-1000") return "call";
  if (band === "under-50" || band === "already-efficient") return "prices";
  return "report";
}
