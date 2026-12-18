import { micros } from "../catalogue/schema.ts";

// USD per million to 10^-13 USD per token. One guard digit keeps 20% exact
// even if a future price uses all six decimal places in the catalogue.
const scale = 10_000_000_000_000n;
export const dollar = scale;
export const rate = (price: string) => micros(price) * 10n;
export function share(count: number, bps: number) {
  return Number((BigInt(count) * BigInt(bps)) / 10_000n);
}

export function usd(value: bigint): string {
  if (value < 0n) throw new RangeError("Negative cost or duplicated savings");
  const fraction = (value % scale)
    .toString()
    .padStart(13, "0")
    .replace(/0+$/, "");
  return String(value / scale) + "." + fraction.padEnd(2, "0");
}

// Use only at the M1 database boundary. The report retains exact decimals.
export function toMicros(amount: string): number {
  const parts = /^(\d+)\.(\d{2,13})$/.exec(amount);
  if (!parts) throw new RangeError("Expected an engine USD amount");
  const units = BigInt(parts[1]!) * scale + BigInt(parts[2]!.padEnd(13, "0"));
  const rounded = (units + 5_000_000n) / 10_000_000n;
  if (rounded > BigInt(Number.MAX_SAFE_INTEGER))
    throw new RangeError("Report exceeds safe database projection range");
  return Number(rounded);
}
