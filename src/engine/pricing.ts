import type { Card, Model } from "../catalogue/schema.ts";
import type { Scenario, Workload } from "./workload.ts";
import { rate, share, usd } from "./money.ts";

export function priceCard(m: Model, line: Workload, scenario: Scenario) {
  const alt = m.alternate;
  if (alt && "aboveInput" in alt && line.input_tokens > alt.aboveInput)
    return { rates: alt.rates, band: "long" };
  if (alt && "period" in alt)
    return scenario.deepSeekPeriod === alt.period
      ? { rates: alt.rates, band: alt.period }
      : { rates: m.standard, band: "peak" };
  return { rates: m.standard, band: "standard" };
}
export function listCost(
  r: Pick<Card, "input" | "output">,
  line: Workload,
  requests: number,
) {
  return (
    BigInt(requests) *
    (BigInt(line.input_tokens) * rate(r.input) +
      BigInt(line.output_tokens) * rate(r.output))
  );
}

type CacheQuote = {
  reason: string;
  prefixTokens: number;
  hits: number;
  writes: number;
  readCharge: bigint;
  writeCharge: bigint;
  storage: bigint;
  displacedInput: bigint;
};
function quoteCache(
  model: Model,
  card: Card,
  line: Workload,
  s: Scenario,
  count: number,
  batched: boolean,
): CacheQuote {
  const off = (reason: string): CacheQuote => ({
    reason,
    prefixTokens: 0,
    hits: 0,
    writes: 0,
    readCharge: 0n,
    writeCharge: 0n,
    storage: 0n,
    displacedInput: 0n,
  });
  const { cache, batch } = card;
  if (!line.prefix_bps) return off("No shared prefix");
  if (typeof cache === "string") return off("Cache pricing " + cache);
  if (model.reviewBefore && s.asOf >= model.reviewBefore)
    return off("Refresh cache prices before use");
  const asyncRates = batched && typeof batch !== "string" ? batch : null;
  if (asyncRates && (asyncRates.cacheStack !== "yes" || !asyncRates.read))
    return off(
      "Batch and cache combination " +
        (asyncRates.cacheStack === "no" ? "unsupported" : "unverified"),
    );
  const repeated = share(line.input_tokens, line.prefix_bps);
  // Groq publishes a range across models. Use its upper bound as a guard.
  const minimum = model.provider === "Groq" ? 1024 : (cache.minimum ?? 1);
  if (repeated < minimum)
    return off("Prefix below " + minimum + " usable tokens");
  // Test admission on the shared input first, then cap actual billable hits.
  const block = cache.blockTokens ?? 1;
  const reusable = Math.min(
    repeated,
    line.input_tokens - (cache.uncachedTailTokens ?? 0),
  );
  const prefix = Math.floor(reusable / block) * block;
  if (prefix <= 0) return off("No complete reusable prefix");
  if (cache.storagePerHour && !s.confirmedFlashLiteStorageHours)
    return off("Confirm Flash-Lite eligibility and storage hours first");
  const cold = model.provider === "DeepSeek" ? 2 : 1;
  const hits = Math.min(share(count, s.cacheHitBps), count - cold);
  if (hits <= 0) return off("No whole hits after warm-up");

  const inputRate = rate(asyncRates?.input ?? card.input);
  const readRate = rate(asyncRates?.read ?? cache.read);
  const write = cache.writes[0]; // shortest listed TTL
  const writes = write ? count - hits : 0;
  let writeRate = write ? rate(write.price) : 0n;
  if (asyncRates && write) {
    // OpenAI and Anthropic scale writes by the same factor as batch input.
    const adjusted = writeRate * inputRate;
    const base = rate(card.input);
    if (adjusted % base !== 0n)
      throw new RangeError("Inexact batch cache rate");
    writeRate = adjusted / base;
  }
  const tokens = BigInt(prefix);
  const storage = cache.storagePerHour
    ? tokens *
      rate(cache.storagePerHour) *
      BigInt(s.confirmedFlashLiteStorageHours!)
    : 0n;
  const displacedInput = tokens * BigInt(hits + writes) * inputRate;
  const readCharge = tokens * BigInt(hits) * readRate;
  const writeCharge = tokens * BigInt(writes) * writeRate;
  // A list-priced prefix can receive the commitment instead of caching.
  const foregoneDiscount =
    !batched && s.includeCommitment ? displacedInput / 5n : 0n;
  if (readCharge + writeCharge + storage >= displacedInput - foregoneDiscount)
    return off("Reuse does not cover the cache cost");
  return {
    reason: cache.rule,
    prefixTokens: prefix,
    hits,
    writes,
    readCharge,
    writeCharge,
    storage,
    displacedInput,
  };
}

// Price one disjoint pool of requests. All money here uses the same fixed scale.
function pool(
  m: Model,
  card: Card,
  line: Workload,
  s: Scenario,
  requests: number,
  batched: boolean,
) {
  const batch = batched && typeof card.batch !== "string" ? card.batch : null;
  const list = listCost(card, line, requests);
  const scheduled = batch ? listCost(batch, line, requests) : list;
  const c = quoteCache(m, card, line, s, requests, batched);
  const eligible = batched ? 0n : scheduled - c.displacedInput;
  const cached =
    scheduled - c.displacedInput + c.readCharge + c.writeCharge + c.storage;
  const committed = s.includeCommitment ? eligible / 5n : 0n;
  const total = cached - committed;
  return {
    list,
    batch: list - scheduled,
    caching: scheduled - cached,
    committed,
    eligible,
    total,
    detail: {
      mode: batched ? "batch" : "standard",
      requests,
      inputRate: (batch ?? card).input,
      outputRate: (batch ?? card).output,
      prefixTokens: c.prefixTokens,
      hits: c.hits,
      writes: c.writes,
      cacheNote: c.reason,
      readUsd: usd(c.readCharge),
      writeUsd: usd(c.writeCharge),
      storageUsd: usd(c.storage),
      eligibleUsd: usd(eligible),
      monthlyUsd: usd(total),
    },
  };
}

export type Cost = Pick<
  ReturnType<typeof pool>,
  "list" | "batch" | "caching" | "committed" | "eligible" | "total"
>;
export function combine(groups: Cost[]): Cost {
  const sum = {
    list: 0n,
    batch: 0n,
    caching: 0n,
    committed: 0n,
    eligible: 0n,
    total: 0n,
  };
  for (const part of groups) {
    sum.list += part.list;
    sum.batch += part.batch;
    sum.caching += part.caching;
    sum.committed += part.committed;
    sum.eligible += part.eligible;
    sum.total += part.total;
  }
  return sum;
}

export function segment(
  m: Model,
  line: Workload,
  s: Scenario,
  requests: number,
  delayable: number,
) {
  const { rates, band } = priceCard(m, line, s);
  const immediate = pool(m, rates, line, s, requests, false);
  let pools = [immediate];
  let batchNote = "No whole requests can wait";
  if (delayable && typeof rates.batch === "string")
    batchNote = "Batch pricing " + rates.batch;
  else if (delayable) {
    const split = [pool(m, rates, line, s, delayable, true)];
    if (requests > delayable)
      split.unshift(pool(m, rates, line, s, requests - delayable, false));
    if (combine(split).total < immediate.total) {
      pools = split;
      batchNote = "Batch only the delayable share";
    } else
      batchNote = "Immediate processing costs the same or less after discounts";
  }
  const cost = combine(pools);
  return {
    cost,
    detail: {
      provider: m.provider,
      modelId: m.id,
      model: m.name,
      band,
      requests,
      delayable,
      batchNote,
      pools: pools.map((p) => p.detail),
      pricingSource: m.source,
      monthlyUsd: usd(cost.total),
    },
  };
}
