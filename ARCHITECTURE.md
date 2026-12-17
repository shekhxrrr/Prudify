# Prudify architecture

## Active path

```mermaid
flowchart LR
  Sources[Official prices and model pages] -->|manual review| TS[TypeScript catalogue]
  TS --> Z[Zod validation]
  Z --> Page[Next.js static page]
  Page --> Browser[Search, filters and model details]
  Z --> Docs[Pricing sources and model tiers]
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

### Financial boundaries

Each rate is a decimal USD amount per million tokens. micros converts the rate to integer microdollars per million. Carry the token product as a BigInt numerator with the million-token denominator until aggregation. Round only at the chosen reporting precision. Include billable reasoning tokens when applicable. Counts across tokenizers are an assumption. Do not infer cache hits from prefix volume alone.

For the engine milestone, compare keeping, replacing or routing the baseline as alternatives. Document the routing split and rationale before enabling it. Reprice each traffic segment on its actual model, then apply eligible cache and batch rules only once. Isolate cache writes, storage and incompatible batch traffic. Apply the disclosed 20% Meterline assumption only to eligible residual list-priced units. Reconcile marginal contributions to the total. Never count an unavailable offer as zero cost or promise quality equivalence.

### Abuse and cost safety

No live API endpoint exists yet. The SQL functions are prerequisites, not end-to-end enforcement. Use a dedicated free-tier key with paid upgrades disabled. The candidate [GPT-OSS 20B](https://console.groq.com/docs/model/openai/gpt-oss-20b) supports [structured output](https://console.groq.com/docs/structured-outputs). Published [free plan limits](https://console.groq.com/docs/rate-limits) checked 2026-12-17 were 10 RPM, 100 requests/day, 8K TPM and 200K tokens/day. Verify account limits before use. These are ceilings, not availability guarantees.

Proposed server controls, subject to testing: limit the body before parsing to 8 KiB, limit description to 2,000 characters and output to 1,024 tokens including reasoning. Verify the whole tokenized request fits the provider allowance. Allow five intake or three lead requests per minute per trusted IP. Hash normalized platform IPs server-side with HMAC-SHA256, expire counters after 24 hours and avoid logging bodies, digests and credentials. Fixed windows can burst at boundaries. No automatic retry. Abort after eight seconds and show editable manual input with the reason.

Before dispatch, reserve a conservative worst case including system prompt, schema, all input and capped output at full uncached rates, rounded up. Use server-owned limits and rates only. Deny dispatch if rates or bounds are uncertain. The SQL upsert locks the global UTC bucket, enforces a maximum of 5,000,000 micro-USD, and issues a unique reservation. A trusted final usage record can refund unused allocation once. On ambiguous failure keep the hold. Block AI on denial, outage or quota exhaustion. Manual use remains available. Do not share the key with other apps. Keep billing off even with accounting active. Test midnight boundaries and simultaneous HTTP requests before enabling.

### Data and scale

Anonymous and authenticated browser roles have no direct data access. Use a server-only service client, never a generic browser-facing query proxy. Report UUIDs are random bearer links, not authentication. Snapshot engine version, catalogue date, lines, amounts and validated computation terms in one transaction. Keep lead consent separate. Never return calculations wholesale. Revalidate with publicSnapshot, which strips contact fields and accepts only recognised IDs. Preserve historic IDs when retiring models. Store token shares as basis points (10,000 = 100%). The schema permits inserts and reads for reports but no ordinary service updates. Budget mutation is restricted to functions with a fixed search path.

At 10,000 reports/day, cache versioned public views and social images, pool database connections and queue idempotent email jobs. Watch peak latency, invalid intake frequency and budget denials without recording prompts. Prune expired IP buckets and define a retention policy before collecting contacts. Measure contention on the global budget row. Keep a hard shared limit if scaling workers. Free AI quotas cannot serve 10,000 calls/day, so capacity planning must retain the manual path.
