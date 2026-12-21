import type { DisplayReport as CostReport } from "../server/snapshot";
import { dollar } from "../engine/money.ts";

export type Line = CostReport["lines"][number];
export type EditWorkload = (number: number) => void;
export const levers = [
  ["downgrade", "Model downgrade"],
  ["batch", "Batch processing"],
  ["caching", "Prompt caching"],
  ["routing", "Model routing"],
] as const;

// Parse engine strings on the engine's own 10^-13 USD scale. Never use
// rounded cents (or the database projection) to compare or total charges.
function units(amount: string) {
  const match = /^(\d+)\.(\d{2,13})$/.exec(amount);
  if (!match) throw new TypeError("Expected an exact USD amount");
  return BigInt(match[1]!) * dollar + BigInt(match[2]!.padEnd(13, "0"));
}

export function proportion(part: string, total: string) {
  const p = units(part);
  const t = units(total);
  if (p > t) throw new RangeError("Amount exceeds total");
  if (t === 0n) return { label: "—", width: "0%" };
  // Round the label to a hundredth of a percentage point. Give the visual
  // its own resolution and no artificial minimum width for tiny values.
  const bps = (p * 10000n + t / 2n) / t;
  const label =
    bps === 0n && p
      ? "<0.01%"
      : bps === 10000n && p < t
        ? ">99.99%"
        : String(bps / 100n) +
          (bps % 100n
            ? "." +
              String(bps % 100n)
                .padStart(2, "0")
                .replace(/0$/, "")
            : "") +
          "%";
  const visual = (p * 100000000n) / t;
  return {
    label,
    width:
      String(visual / 1000000n) +
      "." +
      String(visual % 1000000n).padStart(6, "0") +
      "%",
  };
}

export function breakdown(report: CostReport | Line) {
  const saved = units(report.monthlySavingsUsd);
  const items = levers.map(([key, label]) => {
    const amount = report.contributionsUsd[key];
    return {
      key,
      label,
      amount,
      share: proportion(amount, report.monthlySavingsUsd),
    };
  });
  if (
    units(report.contributionsUsd.committedCapacity) !== 0n ||
    items.reduce((sum, item) => sum + units(item.amount), 0n) !== saved ||
    units(report.currentMonthlyUsd) - units(report.optimizedMonthlyUsd) !==
      saved
  ) {
    throw new Error("Expected balanced savings without a commitment");
  }
  return items;
}

export function unitPrice(rate: string) {
  const [whole, fraction = ""] = rate.split(".");
  return "$" + whole + "." + fraction.padEnd(2, "0");
}
