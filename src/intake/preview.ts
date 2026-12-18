import { estimate } from "../engine/index.ts";
import { checked } from "../catalogue/index.ts";
import { reviewed, type Row } from "./draft.ts";

export function preview(rows: Row[], confirmed: boolean, today: string) {
  const lines = reviewed(rows, confirmed);
  if (!lines) return null;
  return estimate(lines, { asOf: today < checked ? checked : today });
}

// Format exact engine strings without Number conversion or rounding a small saving to zero.
export function money(amount: string) {
  const [whole, decimal] = amount.split(".");
  const cents =
    BigInt(whole!) * 100n +
    BigInt(decimal!.slice(0, 2)) +
    (decimal![2] && decimal![2] >= "5" ? 1n : 0n);
  if (!cents && /[1-9]/.test(amount)) return "<$0.01";
  return (
    "$" +
    (cents / 100n).toLocaleString("en-US") +
    "." +
    String(cents % 100n).padStart(2, "0")
  );
}
