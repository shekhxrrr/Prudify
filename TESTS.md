# Prudify test inventory

Use Node 24. From the repository root run `npm ci` then `npm test`. No API keys, hosted database or user data are required. For a single case use `npm test -- -t "releases verified"`. PGlite executes the SQL migration in an isolated PostgreSQL instance using stand-ins for Supabase roles.

## tests/catalogue.test.ts

Run `npm test -- tests/catalogue.test.ts`. Cases in declaration order:

1. Provider coverage, including the explicit two-endpoint DeepSeek exception and 18 distinct records.
2. Duplicate provider and model identifiers fail validation.
3. Negative, missing, nondecimal, floating and zero standard rates and unknown providers fail.
4. Missing tasks and unsafe evidence URLs fail.
5. Fractional cache rates convert to exact micro-USD and excessive precision is rejected.
6. Unknown and unsupported features remain distinct, including Groq preview exclusions.
7. Long-prompt input thresholds and alternate output prices survive validation.
8. Peak and off-peak cache reads for DeepSeek remain distinct.
9. Batch rates preserve cache compatibility rules for Groq and OpenAI.
10. Report projection strips private fields including nested calculation data.
11. A public model ID cannot be arbitrary text.

## tests/database.test.ts

Run `npm test -- tests/database.test.ts`.

1. Both browser roles are denied private reads and budget RPC execution.
2. Invalid reservations and requests over the shared USD 5 limit fail.
3. Excess settlement is refused and unused budget is released only once.
4. The same IP digest has separate lead and intake windows and cannot exceed the configured limit.
5. Invalid savings relationships and orphan lines violate database constraints.
6. The read-only SQL audit checks RLS and grants for all six tables and three functions.

## tests/engine.test.ts

Run `npm test -- tests/engine.test.ts`. Run the explicit replacement regression alone with `npm test -- tests/engine.test.ts -t "never counts"`. These 26 cases use synthetic lines and the checked catalogue. They make no API requests. Listed in declaration order.

1. Price two different workloads at list and total their optimized monthly and annual amounts.
2. Prove that switching discards the source model's cache and alternative route. Verify both a replacement with its own cheaper cache and one without a verified cache price.
3. Reconcile an independent Haiku bill with a full switch, batch, cache reads, writes and a residual commitment.
4. Restrict migration to 30% and verify each leg's price, delayed count and conditional discount.
5. Check whole-request conservation for an odd split and a single request.
6. Keep an efficient line unchanged by default. Verify the optional 20% only applies to list charges and has no effect on fully batched traffic.
7. Exercise amounts immediately outside and exactly at $50 and $1,000.
8. Verify three ranked alternatives, token-mix sensitivity, evidence, reasons and deterministic ties.
9. Refuse to fill missing frontier options with weaker models. Flag the unsupported task floor.
10. Price a preview baseline without routing through it or giving unsupported discounts.
11. Enforce joint context windows, independent input caps and per-model output limits. Filter oversized alternatives.
12. Reject malformed, mismatched and unknown values, excess lines, invalid shares and unsafe assumptions.
13. Preserve tiny costs, huge safe counts and microdollar rounding. Reject unsafe storage projections.
14. Check both sides of the OpenAI and Haiku input thresholds, including cached requests.
15. Verify OpenAI and Claude minima, one-call cold starts and unprofitable explicit writes.
16. Price OpenAI batch reads and writes independently.
17. Verify Gemini 4 minimum length, discounted batch reads and the scheduled cache guard.
18. Skip unconfirmed Flash-Lite caching. Bill storage on the confirmed scenario and reject uneconomic retention.
19. Check Mistral block rounding, unavailable prices, incompatible batch combinations and a cache-only win.
20. Verify DeepSeek peak and off-peak cards, two cold requests and no unverified batch credit.
21. Verify Groq's conservative minimum and prevent cache or commitment stacking on batched requests.
22. Check that frozen input survives unchanged and repeated output is deterministic, JSON-safe and detached.
23. Exercise the 18 × 6 × 3 matrix of models, tasks and quality floors. Independently parse decimal outputs and check every available plan for nonnegative contributions, exclusive routes, conservation, annualization, eligible traffic and recommendation filters.
24. Bound Gemini 4 hits by the uncached 2,050-token tail and leave an already shorter prefix unchanged.
25. Avoid a marginally profitable cache when it would displace a larger list-price discount.
26. Sum contributions across different workloads while excluding competing plans.

The exact-price fixtures deliberately detect catalogue drift. When updating prices, recheck provider pages and recalculate affected expectations independently. The [worked example](ARCHITECTURE.md#worked-example) gives a hand check for case 3.

## Other checks

Run `npm run lint`, `npm run typecheck`, `npm run docs`, `npm run build` and `npm audit`. Check for unintended changes in the generated documentation. Test the production server with `npm start`. Verify mobile and desktop widths, keyboard navigation, Groq filtering, model-ID search, details, empty results, reset and numeric sort. No AI endpoint exists in this milestone.

The current suite has 43 tests, with 17 original foundation cases and 26 engine cases. At least two LLM output validation tests remain due with the AI intake. Workload shape checks alone cannot meet that requirement. Before launch also test concurrent reservations against real Postgres, public redaction, provider timeouts, the completed email flow and deployed mobile Lighthouse.
