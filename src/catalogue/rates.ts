import type { Card } from "./schema.ts";
import { micros } from "./schema.ts";
// Scale only where the published multiplier is exact.
function scale(amount: string, numerator: number, denominator = 1) {
  const product = micros(amount) * BigInt(numerator);
  if (product % BigInt(denominator))
    throw new Error("Rate needs additional precision");
  const n = product / BigInt(denominator);
  return (
    String(n / 1000000n) +
    "." +
    String(n % 1000000n).padStart(6, "0")
  ).replace(/\.?0+$/, "");
}
const half = (amount: string) => scale(amount, 1, 2);
function batch(
  input: string,
  output: string,
  cacheStack: "yes" | "no" | "unknown",
  read?: string,
) {
  return {
    input: half(input),
    output: half(output),
    cacheStack,
    ...(read ? { read: half(read) } : {}),
  };
}
export function openAI(input: string, output: string, read: string): Card {
  return {
    input,
    output,
    cache: {
      read,
      minimum: 1024,
      writes: [
        { minutes: 30, price: scale(input, 5, 4) },
        { minutes: 720, price: scale(input, 5, 2) },
      ],
      storagePerHour: null,
      rule: "Price a written prefix separately. The batch table also halves cache rates.",
    },
    batch: batch(input, output, "yes", read),
  };
}
export function claude(input: string, output: string, read: string): Card {
  return {
    input,
    output,
    cache: {
      read,
      minimum: 512,
      writes: [
        { minutes: 5, price: scale(input, 5, 4) },
        { minutes: 60, price: scale(input, 2) },
      ],
      storagePerHour: null,
      rule: "Cache writes replace base input on written tokens. Batch halves writes and reads.",
    },
    batch: batch(input, output, "yes", read),
  };
}
export function gemini(
  input: string,
  output: string,
  read: string,
  lite = false,
): Card {
  return {
    input,
    output,
    cache: {
      read,
      minimum: lite ? null : 4096,
      uncachedTailTokens: lite ? 0 : 2050,
      writes: [],
      storagePerHour: lite ? "1" : null,
      rule: lite
        ? "Explicit storage billed per million tokens per hour. Verify minimum before use."
        : "Implicit hits only. The last 2,050 tokens stay uncached. Recheck write fee before January 12, 2027.",
    },
    batch: batch(input, output, "yes", read),
  };
}
export function mistral(input: string, output: string, read?: string): Card {
  return {
    input,
    output,
    cache: read
      ? {
          read,
          minimum: 64,
          blockTokens: 64,
          writes: [],
          storagePerHour: null,
          rule: "Match the prefix and cache key. Only full 64-token blocks qualify.",
        }
      : "unknown",
    batch: batch(input, output, "unknown"),
  };
}
export function deepseek(input: string, output: string, read: string): Card {
  return {
    input,
    output,
    cache: {
      read,
      minimum: null,
      writes: [],
      storagePerHour: null,
      rule: "Automatic disk persistence. Hits require an entire matching cached unit.",
    },
    batch: "unknown",
  };
}
export function groq(input: string, output: string, read?: string): Card {
  return {
    input,
    output,
    cache: read
      ? {
          read,
          minimum: null,
          writes: [],
          storagePerHour: null,
          rule: "Use the displayed read rate. The guide gives a 128–1,024 token minimum range. Prudify requires 1,024.",
        }
      : "unsupported",
    batch: read ? batch(input, output, "no") : "unsupported",
  };
}
