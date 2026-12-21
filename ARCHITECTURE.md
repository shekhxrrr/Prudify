# Prudify architecture

## Application paths

```mermaid
flowchart TD
 Sources[Official rates and evidence] --> Catalogue[Validated TypeScript catalogue]
 Catalogue --> Docs[Pricing and quality documents]
 Catalogue --> Explorer[Static Next.js page and filters]
 Catalogue --> Engine[Deterministic engine]
 Browser[Plain English in this tab] -->|explicit extraction| API[POST /api/intake]
 API --> Limits[Size and origin checks, HMAC and PostgreSQL limits]
 Limits -->|reserved| Groq[GPT-OSS 20B strict JSON]
 Groq --> Verify[Zod and catalogue checks]
 Limits -->|denied| Manual[Manual editor]
 Groq -->|error or timeout| Manual
 Verify -->|invalid| Manual
 Verify -->|editable draft| Manual
 Manual <--> Draft[Versioned local storage]
 Manual -->|review and validate| Engine
 Engine --> Report[Local dashboard and ranked alternatives]
 Report -->|optional save| Submit[POST /api/reports]
 Submit --> Gate[Validate and rate limit]
 Gate --> Compute[Recompute reviewed inputs]
 Compute --> Transaction[Supabase transaction]
 Transaction --> Contact[Private lead and opt-in]
 Transaction --> Snapshot[Report and ordered calculations]
 Transaction -->|fresh eligible save| Email[Resend report link]
 Snapshot --> View[Validated public projection]
 View --> Public[Shared report and preview image]
```

Next.js App Router keeps the interactive React page, typed schemas and a Node-only API in one Vercel project. The pricing explorer and calculator work without credentials. The catalogue is checked at module load and when regenerating pricing documentation. Input changes never fetch prices. The server handles extraction, explicit report submission and public reads. Both calculator and report service import the same deterministic engine.

Tailwind, the adapted shadcn/ui button and scoped calculator styles share Manrope headings, IBM Plex Sans, forest text and seafoam surfaces. The original contour artwork has no numerical meaning. Labels, field-specific errors, focus movement, keyboard controls and editable numeric counterparts to the sliders support accessible review. Desktop widths follow the existing wrapper. The deployed mobile Lighthouse targets remain performance 85, accessibility 90 and best practices 90.

## Workload editor and review

1. Choose a provider, then a model. Changing provider clears the dependent model. The six tasks and three quality options map to the engine codes. Average counts accept whole tokens and properly grouped thousands. Repeated input and delayable requests are separate percentages. Manual rows start with both optimisations at zero. Typed percentages accept up to two decimal places, sliders use whole percentage steps, and string conversion yields integer basis points.
2. The versioned browser draft stores 1–100 structured rows and field provenance in localStorage, including unfinished edits. The current catalogue date and model pairs must match on restoration. Invalid snapshots reset with a warning. The free-text draft and chosen mode use sessionStorage for tab reloads. No confirmation, credential, calculation or raw description is written to localStorage. Clearing the last workload removes the saved rows. Clear text separately. Devices with blocked storage can still calculate in memory. Other users of the same browser profile may see saved rows.
3. Plain English sends only the description after a button press. The [prompt and strict response schema](PROMPTS.md) contain the current catalogue IDs and no prices. Only explicit fields or marked suggestions can enter review. Absent, ambiguous and unsupported entries stay blank. The server checks present fields even on partial lines and runs full validation on complete lines. It rejects mismatches, invalid shape, extra fields and overflow as a unit, avoiding a partial estimate. Matching a name in the description cannot prove the model attached a value to the correct workload. The review checkbox remains required after every edit and reload for extracted lines, including when all fields have been changed.
4. Successful extraction replaces an untouched empty row or appends to the current draft. Repeated submissions append again. Every draft change removes the old estimate. On failure the editor reopens with earlier rows intact. No retry or auto-calculation occurs. Inputs remain editable with AI disabled.
5. Calculate revalidates all rows, then calls the same engine with a UTC date bounded below by the catalogue snapshot. It returns four USD totals, exact amounts, explanations and warnings. Rounding uses BigInt for display only. A positive sub-half-cent value displays as less than a cent. The dashboard reads those values and the engine’s ranked alternatives directly. Supabase receives the reviewed rows only when a user submits the separate save form.

## Results dashboard

The calculator owns the reviewed draft and the current `CostReport`. The dashboard mounts outside the input form after a successful calculation. Editing the draft, changing the description, attempting extraction or toggling review clears stale results. Returning to an editor field changes focus without erasing inputs. Unsaved reports stay in memory. The explorer, sticky header and page width remain under the existing site styles.

- `cost-preview.tsx` renders the headline, labelled monthly bars and four-part contribution chart. The baseline is 100% of current spend. Each segment uses its share of total monthly savings. No minimum width inflates a small amount. Adjacent text carries the same information without colour, hover or chart interpretation. A zero denominator produces an empty bar and omits the share.
- `src/results/presentation.ts` reads decimal strings on the engine’s integer scale. For the default, uncommitted report, four contributions must sum to current less optimised monthly spend, with zero committed contribution. The engine checks every plan, and the presentation layer checks the aggregate and each expanded row. No new provider arithmetic is introduced. Percentages round half up to 0.01 percentage points. Inequalities preserve small positive shares and near-full shares. CSS widths truncate at six decimal places of a percentage point. Exact figures are available independently of the visual. Unit prices preserve precision beyond cents.
- `workload-result.tsx` reads the selected scenario’s segments directly, including whole request counts and processing pools. It mounts details on expansion so 100 workloads do not create 300 comparison cards on initial render. The top three are the original eligible list-price ranking. A selected option is highlighted only by matching provider and model ID. The selected plan may differ from the cheapest list option. A short list stays short, with the engine’s explanation.
- `report-guidance.tsx` reads the optional commitment comparison from the same plan. The working estimate always uses the default uncommitted scenario. Quality or availability concerns appear before totals, including in mixed reports. The engine’s unrounded band chooses the call checklist above $1,000, migration caution below $50, an efficiency message for eligible zero savings, or a validation pilot at intermediate savings including both boundaries. Unresolved zero savings gets review guidance. Price-watch links and the call checklist require no credentials. `NextStep` opens a separate contact form after the estimate. The normal save action opts into neither follow-up. Choosing an inquiry or alert marks that option visibly and the visitor can clear it before submitting.
- Native disclosures support keyboard use. The labelled report receives focus below sticky navigation. Edit buttons return to the matching provider field and all provider sources open separately. Container queries respond to the local width. The report adds no animation, chart dependency, network pricing fetch, remote images or LLM calls. Opening a provider link is an explicit navigation.

## Cost engine

`estimate(reviewedLines, options)` in [src/engine/index.ts](src/engine/index.ts) is a synchronous, pure TypeScript function. The catalogue page remains independently usable. The engine reads no credentials, makes no network calls, and uses no clock or random inputs. The save route revalidates the input before persisting a report. AI proposes editable fields only.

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

Both shares use integer basis points, so 5,000 means 50%. These names and codes match the existing PostgreSQL constraints. The engine returns the validated fields, a one-sentence reason, warnings, scenario details, up to three comparison rows, and report totals. A Zod error identifies the offending line and field. The input layer handles draft storage, extraction validation, provenance and confirmation.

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

The endpoint uses a dedicated Groq Free organisation with billing disabled. The published [production model list](https://console.groq.com/docs/models), [strict output support](https://console.groq.com/docs/structured-outputs), [chat parameters](https://console.groq.com/docs/api-reference) and [free limits](https://console.groq.com/docs/rate-limits) were reviewed on 2026-12-18. Account-level availability must still be checked. At review, GPT-OSS 20B listed 10 RPM, 100 requests/day, 8,000 TPM and 200,000 tokens/day. Shared quotas can run out sooner. No paid fallback, provider retries, tools or browser API key are enabled.

- The Node handler accepts JSON POST only, checks supplied Origin against the HTTP authority and rejects cross-site browser requests. This is a browser safeguard. Scripts can omit Origin, so server quotas apply independently. Reject encoded bodies, limit streamed bytes to 8 KiB before JSON parsing, and require one well-formed description of at most 2,000 UTF-16 units. Only structured output up to 64 KiB with a normal stop and at most six workload lines can pass.
- On direct [Vercel ingress](https://vercel.com/docs/headers/request-headers), use the platform's single `x-vercel-forwarded-for` address. Reject missing or malformed addresses, normalize IPv6 including IPv4-mapped addresses and HMAC with a server-only secret. Avoid an additional reverse proxy. Local development uses a single loopback bucket. Standalone production servers without this trust boundary disable extraction. Never spoof VERCEL in a real environment.
- The service client calls `take_request` with scope intake and five calls per IP per fixed database minute. Boundaries can allow short bursts. Shared IPs share a quota. Rotating IPs cannot bypass the independent global limit. These checks protect dispatches, not arbitrary traffic to the hosting platform.
- Before every outbound call, require a valid UUID from `reserve_llm(50000)`. The M1 migration serializes the UTC daily balance with an atomic conditional upsert. A balance above 5,000,000 micro-USD cannot be reserved. This caps dispatches at 100 per database UTC day across instances sharing one project. Each attempt holds $0.05 for that day, including provider rejection and timeout. The route intentionally never calls `settle_llm`. This sacrifices utilization for predictable bounds. The hold is an internal allowance, never a charge to a visitor.
- [Groq's 20B model card](https://console.groq.com/docs/model/openai/gpt-oss-20b) lists 131,072 context tokens at $0.17 input and $0.36 output per million. Even pricing every context token as output gives 131,072 × $0.36 / 1,000,000 = $0.04718592. This covers prompt, schema, description and completion together. The server also caps generated tokens at 2,048, checks the catalogue bound before use and fixes the model. The calculation assumes the published context and standard rates. Recheck pricing on updates. Use the key only with this deployment and one shared database. Never add billing. Database reservations cannot cap other software using a copied key.
- Each database call has a 2.5 s timeout and retries disabled. The single Groq call has 8 s, the browser has 16 s and the route has a 20 s platform duration setting. Reaching the budget returns HTTP 429 and manual entry until the next UTC day. Database outages, absent credentials and invalid receipts also prevent dispatch. The application logs no raw text, IPs, keys or model output. HMAC digests are pseudonymous. Database counters persist until maintained. Purge old request windows regularly, e.g. older than 24 hours. Never clear current-day allocations. Review platform and provider retention separately.

## Report storage and sharing

1. **Boundary.** The save form sends only an operation UUID, a private contact object and 1–100 reviewed rows. A manual row and confirmed AI row have the same representation. No prompt, inference marks, calculated prices, client-chosen scenario or public ID is accepted. A server cannot prove a person read an editable draft. It enforces schema, catalogue membership, provider, token and quality constraints again.
2. **Consent.** A shared strict schema trims and normalises email, bounds text and validates the optional spend band. The server recomputes the current snapshot with the current UTC day bounded below by the catalogue date. It checks the unrounded band again. Above $1,000 permits a call request. Under $50 or already efficient permits price alerts. The exact boundaries are standard. Unresolved zero savings stays in quality review. A contact may always choose report only. The lead stores either a call timestamp, a price consent timestamp or neither. These timestamps record user intent, never a calendar appointment or verified ownership of an inbox.
3. **Storage.** Migration 002 adds nullable fields without changing earlier rows. The service calls `save_report` once. PostgreSQL generates an independent random UUID v4 for the bearer link. The header holds the format version, exact totals, scenarios, assumptions, engine version, catalogue date and archived model evidence. The ordered lines hold validated counts, basis points and the complete engine calculation including every plan, rate, alternative and warning. The original JSON decimal strings retain up to 13 fractional digits. SQL numeric arithmetic rounds only secondary microdollar columns. The endpoint conservatively rejects baseline totals at or above $9,223,372,036,854 to fit signed bigint projections. Local calculation is still available. All rows and counters commit atomically on success.
4. **Retries.** A random operation UUID lives in the form for retries of unchanged data. An advisory transaction lock serialises reuse and a unique constraint provides a second guard. A keyed digest binds that UUID to normalised input. The same operation returns its existing link, changed content returns 409. A new page, changed details or a new calculation can create a distinct submission. Per-IP, recipient and global quotas bound abuse even with fresh keys. Rotating the HMAC secret also invalidates old retry fingerprints and resets digest-based buckets.
5. **Email.** Only a fresh committed save with a reserved slot can call Resend. One HTTPS request uses a fixed sender, fixed subject, plain text, one validated recipient, a trusted origin and a [provider idempotency key](https://resend.com/docs/dashboard/emails/idempotency-keys) derived from the report ID. No user message or company appears in email. A valid success ID means accepted. Rejection, an ambiguous network outcome, quota and disabled configuration have distinct states. A second transaction stores the outcome once. After a crash or status-write failure, a pending row is treated as unconfirmed on replay. No automatic resend occurs. This favours avoiding duplicate messages over guaranteed delivery. General delivery requires a verified sender domain.
6. **Read path.** `/r/[id]` and `/r/[id]/image` check UUID syntax and trusted request limits. The service-only read function aggregates the immutable lines in order without touching leads. The server projects through a nested versioned Zod schema, discards unknown keys, checks reconciliation and verifies archived sources for the selected plan. Prices, guidance, evidence and reasons come from the saved calculation. A future incompatible format or change to provider, tier or task enums needs a retained v1 reader. No recalculation against newer rates occurs on read. Metadata and page share one request-scoped lookup. The 1200 × 630 PNG and social metadata use the same totals, including an illustrative warning for flagged reports. Missing reports return 404. During an outage or rate limit the page displays a retry message and image requests return 503 or 429.
7. **Privacy.** The bearer URL is public to every holder. Links can leak through history, recipients, logs or social caches. Noindex and the site’s no-referrer policy reduce discovery. Contact fields, request IDs, HMACs, status and raw text never enter the public projection. Never paste a customer URL into an external preview tester. Keep the service key private. The database owner and service credential are privileged. Browser roles have no table access or function execution. The quota helper is owner-only and definer functions use an empty search path. Keep RLS on. No browser has a listing, edit or delete endpoint.

## Report limits and operations

| Control | Limit and behaviour |
| --- | --- |
| Ingress | Exact configured origin and HTTP authority, JSON only, unencoded body up to 48 KiB, 3.5 s body deadline |
| Trusted IP | Existing Vercel IP canonicalisation and HMAC key, distinct save and read namespaces, one loopback bucket for local smoke tests |
| Minute | Five save attempts and 90 page or image reads per trusted IP in separate fixed minute windows |
| UTC day | 20 new saves per IP, 250 across the project. One fresh report per submission ID. |
| Mail | Up to 3 slots per normalised address, 10 per IP and 90 globally per UTC day. Earlier counters can consume a slot even if a later check denies dispatch. A denied email still leaves a usable link. |
| Timeouts | Three seconds per database call with retries off, five seconds for email, 21 s client deadline and 25 s platform setting for the save route |

These are application safety choices for a free demo. Shared networks share quotas. Aliases and distributed callers can reach the global ceiling. Origin checks do not establish caller identity. Keep the provider on Free, check the [account limits](https://resend.com/docs/knowledge-base/account-quotas-and-limits) and reserve the sender for this app. There is no background alert monitor or mailing list integration. Keep real contacts out of demos. Before wider operation define retention and deletion procedures, monitor database storage, prune expired windows and old quota buckets, and restrict dashboard access. No automatic deletion or expiry of report URLs is configured.

## Data and scale

At 10,000 reports per day the free demo limits would reject most writes. Measure payload size and P95 latency first. Move quota enforcement to an atomic shared store or partition hot counters, keep the global AI cap, pool connections, and queue mail with an outbox and recipient suppression. Cache validated reports and images by immutable ID and format version with revocation support. Keep leads in separate restricted storage. Partition by creation date for retention. Monitor error, saturation and delivery counts without logging prompts, contact details or bearer URLs. A database or provider outage should leave manual calculation usable. Revisit capacity and cost before raising limits.
