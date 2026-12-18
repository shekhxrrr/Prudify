# Prudify architecture

## Active path

```mermaid
flowchart LR
  Sources[Official prices and model pages] -->|manual review| TS[TypeScript catalogue]
  TS --> Z[Zod validation]
  Z --> Page[Next.js static page]
  Page --> Browser[Search, filters and model details]
  Z --> Docs[Pricing sources and model tiers]
  Z --> Engine[TypeScript cost engine]
  Reviewed[Validated workload lines] --> Engine
  Engine --> Estimate[Exact USD estimates and comparison data]
  SQL[Postgres migration] --> Tests[Embedded PostgreSQL tests]
```

Next.js App Router supports static rendering for the catalogue and later server-side handlers in the same TypeScript project. This keeps the existing Vercel workflow and avoids a second backend deployment. Page generation validates the catalogue. Only the explorer needs client state. It sorts display prices using numeric comparisons, never floating-point invoice math. No runtime scraping, cookies, analytics, contact collection or model calls occur here.

The UI uses Tailwind, an adapted shadcn/ui button, Manrope headings and IBM Plex Sans with tabular figures. The green accent indicates actions, pale seafoam indicates selection and forest text anchors the numeric table. The cover is original procedural contour artwork with no data meaning. Small screens move provider and position under the model and keep cache details inside the disclosure. Mobile targets are performance 85, accessibility 90 and best practices 90 on the deployment.

## Planned end-to-end path

```mermaid
flowchart TD
 D[Workload description] --> Guard[Size, IP and budget checks]
 Guard --> Groq[Groq JSON extraction]
 Groq --> Validate[Schema validation]
 Guard -->|blocked| Manual[Manual workload form]
 Groq -->|error or timeout| Manual
 Validate -->|invalid| Manual
 Validate -->|mark inferred fields| Review[Edit and confirm multiple lines]
 Manual --> Review
 Review --> Engine[Deterministic TypeScript cost engine]
 Engine --> Results[Breakdown and top three alternatives]
 Engine --> Save[Validated report snapshot]
 Save --> Share[Public allowlist and OG image]
 Results -->|optional contact after viewing| Lead[Private lead and transactional email]
```

Persist structured form edits across reloads. Do not persist raw descriptions in reports. Server validation must enforce provider/model pairs, token limits, task, quality and valid shares. Treat unknown models and invented fields as input failures. Never calculate from an unreviewed parse. The email provider remains undecided.

## Cost engine

`estimate(reviewedLines, options)` in [src/engine/index.ts](src/engine/index.ts) is a synchronous, pure TypeScript function. The catalogue page remains independently usable. The engine reads no credentials, makes no network calls, and uses no clock or random inputs. An endpoint must validate the input again on the server before saving any future report. AI will only propose editable fields.

### Contract

[workload.ts](src/engine/workload.ts) rejects unknown fields and validates 1–100 lines. The line cap bounds the work per report. Counts are whole, safe integers. Use these values after a visitor has reviewed them.

| Field | Meaning |
| --- | --- |
| `provider`, `model_id` | Exact catalogue pair. For instance, `Groq` and `openai/gpt-oss-20b`. |
| `requests` | Positive monthly count. Omit inactive workloads. |
| `input_tokens`, `output_tokens` | Nonnegative per-request averages rounded to whole billable tokens, including applicable reasoning tokens. At least one count must be positive. |
| `task` | `chat`, `classification` (including extraction), `summary`, `code`, `rag` or `agent`. |
| `quality` | `frontier` requires Frontier. `general` allows General or Frontier. `cheapest` also allows Focused for bounded work. |
| `prefix_bps` | Repeated share of **input tokens**. Requires input. |
| `delay_bps` | Share of **requests** that can wait 24 hours. |

Both shares use integer basis points, so 5,000 means 50%. These names and codes match the existing PostgreSQL constraints. The engine returns the validated fields, a one-sentence reason, warnings, scenario details, up to three comparison rows, and report totals. A Zod error identifies the offending line and field. The next milestone will handle form persistence, AI output validation, inferred fields and confirmation.

### How the bill is calculated

1. **Baseline.** Multiply requests by (input tokens × input price + output tokens × output price) and divide by 1,000,000. Use the full prompt length to select each model's own tier, including cached tokens. Assume paid, standard text traffic without pre-existing discounts. Split workloads that straddle a price threshold into separate lines. Averages alone cannot recover that distribution.
2. **Keep, replace or route.** Compare mutually exclusive plans. Rank the other production models that fit the task floor and token limits by whole-line list cost, then by model ID. Return up to three, explicitly tagging which save at list. Evaluate **all** strictly cheaper list models for replacement, since applying discounts can change the winner. Never count the price difference for a full switch and a partial route together. Missing tier evidence can leave fewer than three matches. No tier is silently lowered.
3. **Batch.** For each serving model compare all immediate requests with batching the maximum whole delayable share. Reprice both input and output. A time allowance does not guarantee completion. Pick the cheaper final schedule after cache and commitment costs. Ties retain immediate service. The attribution goes to batch first because it determines which rate card and cache rules apply.
4. **Cache.** Compute eligible whole prefix tokens independently for each serving model and each immediate or batch pool. Remove the ordinary charge for tokens read or explicitly written. Add reads, writes and any storage once. Other input and all output keep their scheduled rates. Skip caching when it cannot beat the alternative, including any commitment discount it would displace. Never reuse the old model's cache after a switch.
5. **Committed capacity.** Per page 3 of the brief, Meterline offers a hypothetical flat **20% off list price**. Assume the residual ordinary input and output qualify. Exclude batch charges, cache reads, writes and storage. Show the conditional discount and both bills for the same plan. By default the headline excludes a contract the visitor has not accepted. Set `includeCommitment: true` to compare plans with that term included. Never add the conditional discount to a headline that already includes it.

The lowest final bill among those plans wins. Ties prefer keeping the model, then switching without a router. If the baseline lacks the requested quality evidence or is a preview, a qualifying cheaper-list switch takes precedence. Otherwise the engine explicitly flags any unresolved baseline for review and avoids routing through it. Savings on an unresolved baseline are pricing illustrations only. Comparison rows use list cost. A winning plan can therefore use a different model from the first row. A null scenario means that no eligible move exists under that strategy. Display the selected line's contributions only. Alternative scenarios share the same baseline.

### Scenario assumptions

- The default routing pilot uses **30% easy and 70% retained**. This limits exposure while testing a smaller model on a minority of traffic. It is a design assumption without measured success rates. Both legs must meet the user's task floor. Restrict the new leg to a cheaper model at the Smallest position. Set `easyBps` to zero to disable routing, or use a measured share below 10,000. Use `allowFullSwitch: false` to examine a limited migration. A full switch often wins when both models qualify for every request. The engine assumes free rule-based routing and identical average lengths across legs. Validate on labelled requests before rollout.
- Round the total delayable count and easy count down once. Assume the two properties are independent. Assign floor(delayable × easy / total) delayed requests to the easy leg and the remainder to the original. Each request appears exactly once. Trying only all-immediate and maximum-batch schedules keeps the estimate explainable. There is no search over every possible intermediate schedule.
- A repeated prefix gives length, not hit frequency. `cacheHitBps` defaults to **5,000**, a midpoint sensitivity scenario when telemetry is absent. Use zero for a no-hit check. Each pool has at least one cold request. Assume exact eligible boundaries and that modeled hits occur within the relevant lifetime. Sparse traffic, eviction, latency, changing tools and tokenizer differences can lower real savings. Use provider usage logs to calibrate.
- `asOf` defaults to the catalogue check date for reproducible replay. Pass an explicit ISO date for a fresh estimate. It controls the scheduled cache guard, not live price discovery. Review `assumptions.refreshRequired` and refresh the catalogue before relying on stale terms. `deepSeekPeriod` applies to all DeepSeek traffic in a run. The default peak estimate is the higher cost bound and may overstate the existing bill. Rerun with `"off-peak"` for the lower bound.
- Provider prices are snapshot estimates in USD. Context labels use decimal K and M. Where a provider only publishes context in the catalogue, confirm the output cap. No allowance is made for tools, taxes, free quotas, migration costs, service surcharges or differing tokenizers. Confirm quality with representative evaluations. See [model tiers](MODEL_TIERS.md).

### Provider rules checked 2026-12-17

The [pricing register](PRICING_SOURCES.md) holds all rates and model links. The source for every rate remains the same validated catalogue used by the explorer.

| Provider | Engine policy |
| --- | --- |
| OpenAI | [Explicit breakpoints](https://developers.openai.com/api/docs/guides/prompt-caching) at 1,024 or more shared tokens. Use 30-minute writes on misses. [Batch](https://developers.openai.com/api/docs/pricing) halves reads and writes. Above 272,000 input tokens the entire request uses the long card. |
| Anthropic | [Minimum 512 tokens](https://platform.claude.com/docs/en/build-with-claude/prompt-caching) for these entries. Charge five-minute writes on misses. [Batch](https://platform.claude.com/docs/en/about-claude/pricing) halves writes and reads. Success depends on reuse during that lifetime. Haiku switches cards above 100,000 total input tokens. |
| Google | [Gemini 4](https://ai.google.dev/gemini-api/docs/caching?generate-content=true) needs a shared prefix of at least 4,096 in this estimate. At most input minus 2,050 tokens receive the read discount. Disable cache savings from 2027-01-12 until rates are refreshed. Flash-Lite has [published read and storage prices](https://ai.google.dev/gemini-api/docs/pricing#gemini-3.5-flash-lite) but no confirmed minimum here. Skip by default. Only set `confirmedFlashLiteStorageHours` after verifying eligibility for each applicable prefix. Assume one stored copy per independent pool for the stated 1–744 hours. Charge the full storage rate even on batch. |
| Mistral | [Round down to full 64-token blocks](https://docs.mistral.ai/inference/conversations/advanced/prompt-caching) where a read price exists. No verified cache rate for Small or Ministral, and no stacking where compatibility is unknown. [Batch](https://docs.mistral.ai/inference/batch-processing) is a conditional estimate for work that can wait. |
| DeepSeek | [Two initial misses](https://api-docs.deepseek.com/guides/kv_cache/) allow shared-prefix detection, then assume matching persisted units. [Peak and off-peak](https://api-docs.deepseek.com/quick_start/pricing/) have separate rates. No verified batch price. Only two current direct models are listed, leaving the third position unresolved. |
| Groq | Use model-page read rates. The [guide](https://console.groq.com/docs/prompt-caching) gives a 128–1,024 minimum range. Require 1,024 conservatively. [Batch](https://console.groq.com/docs/batch) replaces cache pricing for those requests. Exclude the Qwen preview from recommendations. |

### Money and reconciliation

[money.ts](src/engine/money.ts) converts the catalogue's decimal prices to integer units of 10⁻¹³ USD per token with BigInt. Six places for the rate and six for the per-million conversion leave one extra decimal for 20%. No per-request currency rounding occurs. JSON exposes exact decimal USD strings with at least two places. Sum at full precision before rounding for display. `toMicros` rounds half up only for database projection and rejects values outside the safe integer range. Keep exact amounts in calculation JSON. Independently rounded line projections can differ from the rounded total by a microdollar.

For each scenario, current cost minus final cost must equal the sum of the five contributions. An imbalance throws. Annual savings are twelve times the unrounded monthly difference, assuming constant rates and volume. A zero-saving eligible plan is already efficient. Savings below $50 and above $1,000 use separate bands. Both endpoints stay in the middle band by design. Check `qualityReviewRequired` before presenting a claim.

### Worked example

The README fixture sends 1,000 classification requests with 2,000 input and 100 output tokens each. GPT-6.3 Astra costs $20 at list. A qualifying Haiku switch brings it to $0.25. Half the requests can wait, so batch saves $0.0625. A shared 1,000-token prefix hits on 250 of 500 calls in each pool. Synchronous prefix writes cost $0.03125 and reads cost $0.0025. Both charges halve on the batch pool. Net cache savings are $0.024375. The default bill is $0.163125, or $19.836875 saved monthly. Only $0.075 remains eligible for Meterline. The optional discount is $0.015, giving $0.148125 if included. The route scenario contributes zero to this full-switch plan.

## Abuse and cost safety

No live API endpoint exists yet. The SQL functions are prerequisites, not end-to-end enforcement. Use a dedicated free-tier key with paid upgrades disabled. The candidate [GPT-OSS 20B](https://console.groq.com/docs/model/openai/gpt-oss-20b) supports [structured output](https://console.groq.com/docs/structured-outputs). Published [free plan limits](https://console.groq.com/docs/rate-limits) checked 2026-12-17 were 10 RPM, 100 requests/day, 8K TPM and 200K tokens/day. Verify account limits before use. These are ceilings, not availability guarantees.

Proposed server controls, subject to testing: limit the body before parsing to 8 KiB, limit description to 2,000 characters and output to 1,024 tokens including reasoning. Verify the whole tokenized request fits the provider allowance. Allow five intake or three lead requests per minute per trusted IP. Hash normalized platform IPs server-side with HMAC-SHA256, expire counters after 24 hours and avoid logging bodies, digests and credentials. Fixed windows can burst at boundaries. No automatic retry. Abort after eight seconds and show editable manual input with the reason.

Before dispatch, reserve a conservative worst case including system prompt, schema, all input and capped output at full uncached rates, rounded up. Use server-owned limits and rates only. Deny dispatch if rates or bounds are uncertain. The SQL upsert locks the global UTC bucket, enforces a maximum of 5,000,000 micro-USD, and issues a unique reservation. A trusted final usage record can refund unused allocation once. On ambiguous failure keep the hold. Block AI on denial, outage or quota exhaustion. Manual use remains available. Do not share the key with other apps. Keep billing off even with accounting active. Test midnight boundaries and simultaneous HTTP requests before enabling.

## Data and scale

Anonymous and authenticated browser roles have no direct data access. Use a server-only service client, never a generic browser-facing query proxy. Report UUIDs are random bearer links, not authentication. Snapshot engine version, catalogue date, lines, amounts and validated computation terms in one transaction. Keep lead consent separate. Never return calculations wholesale. Revalidate with publicSnapshot, which strips contact fields and accepts only recognised IDs. Preserve historic IDs when retiring models. Store token shares as basis points (10,000 = 100%). The schema permits inserts and reads for reports but no ordinary service updates. Budget mutation is restricted to functions with a fixed search path.

At 10,000 reports/day, cache versioned public views and social images, pool database connections and queue idempotent email jobs. Watch peak latency, invalid intake frequency and budget denials without recording prompts. Prune expired IP buckets and define a retention policy before collecting contacts. Measure contention on the global budget row. Keep a hard shared limit if scaling workers. Free AI quotas cannot serve 10,000 calls/day, so capacity planning must retain the manual path.
