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

## tests/workloads.test.ts

Run `npm test -- tests/workloads.test.ts`. The inputs are synthetic. The real M2 engine computes results.

1. Maps grouped integer counts and exact percentage points to the engine contract.
2. Rejects missing counts, bad grouping, fractions, unsafe integers and malformed shares.
3. Resets dependent models and rejects stale provider pairs or context overflow.
4. Keeps incomplete edits and field provenance through a reload without confirming.
5. Recovers from stale snapshots, corrupt storage, injected fields and bad model IDs.
6. Appends to existing work without overwriting, silently truncating or exceeding 100.
7. Reproduces the M2 hand calculation offline including the full alternative set.
8. Produces the same multi-line plans as a direct engine call and honours cache review dates.
9. Displays exact cent rounding even for very large and sub-cent values.

## tests/extraction.test.ts

Run `npm test -- tests/extraction.test.ts`. Fixtures exercise the actual extraction parser with controlled provider output.

1. Extracts two editable workloads in order and marks derived fields conservatively.
2. Leaves ambiguous, unsupported and missing values visibly blank, without a price.
3. Rejects silent model substitution even if the guessed ID belongs to the catalogue.
4. Rejects malformed JSON, invalid tasks, extra recommendations and unknown provider pairs.
5. Rejects unsafe, fractional or excessive counts and invalid token shares, including partial lines.
6. Requires confirmation, accepts edits, and produces exact reviewed totals.
7. Isolates untrusted user instructions from the fixed strict schema and system message.
8. Keeps the complete deployed prompt and response format in PROMPTS.md.
9. Separates legacy suffixes from live IDs and recognises explicit quality labels.
10. Still requires confirmation after editing every extracted field.

## tests/intake.test.ts

Run `npm test -- tests/intake.test.ts`. The HTTP handler runs with mocked network fetches. No hosted service or real credential is involved.

1. Uses the platform IP, normalizes equivalent addresses, and refuses spoofed lists.
2. Blocks cross-origin, unexpected content types, malformed, overlong and extra fields before dispatch.
3. Fails closed without each server secret, the project URL or a trusted address.
4. Passes only a keyed digest to the IP gate and stops before the budget call on denial.
5. Reserves a full context bound, stopping on daily exhaustion before any provider request.
6. Fails closed on database errors and invalid reservation receipts.
7. Dispatches one bounded strict request and only returns a reviewable draft.
8. Discards truncated, oversized and malformed completions without returning raw content.
9. Handles provider quota, upstream errors and network failure with no retry or budget refund.
10. Aborts delayed provider responses at the configured deadline and keeps the hold.
11. Returns manual fallback messages on invalid responses and still computes without a key.
12. Accepts the public origin when Next uses an internal hostname.

## tests/dashboard.test.tsx

Run `npm test -- tests/dashboard.test.tsx`. The 22 cases use the real engine and React’s static renderer.

1. Match the Astra headline, exact totals, reduction and bar width.
2. Preserve Groq classification amounts and annual precision.
3. Reconcile a mixed two-workload report and render both rows.
4. Reject duplicate savings or a changed spend at the last supported decimal place.
5. Show the actual routed split without adding a full switch.
6. Preserve ranked prices, source links, quality evidence, trade-offs and the selection badge.
7. Keep the frontier chat shortlist at two eligible alternatives.
8. Explain an empty shortlist without endorsing a mismatched tier.
9. Flag mixed reports even when savings are positive.
10. Handle an efficient keep plan with no contribution denominator.
11. Exclude unsupported discounts on a preview model.
12. Show sub-cent amounts and the exact value.
13. Preserve grouped large amounts beyond safe database projection.
14. Cover undefined, fractional, negligible, near-full, full and invalid ratios.
15. Preserve model rate precision.
16. Keep commitment separate, reject stacking and handle zero eligibility.
17. Show low-savings guidance just below $50.
18. Use standard guidance at exactly $50.
19. Use standard guidance at exactly $1,000.
20. Show Meterline just above $1,000, even if the displayed amount rounds down.
21. Compare manual and reviewed AI rows, then revalidate edited inputs.
22. Render engine reasons across all six tasks and three floors.

For browser verification, use the README fixture and a second Groq GPT-OSS 20B classification row with General quality, 40,000 requests, 600 input tokens, 60 output tokens, 20% repeated input and 50% delayable traffic. Its standalone exact amounts at the documented snapshot are $4.944 current, $2.70 optimised, $2.244 saved each month and $26.928 saved annually. Together the two rows save $22.080875 per month.

Check the report at 320, 390, 768, 1024, 1440 and 1920 CSS pixels. Open the first row, compare providers and inspect exact amounts. Verify keyboard focus below the header, editing the second row, invalidation on edits, add, remove, description changes and review toggles. Confirm the AI review resets after changing an inferred row. Exercise zero, tiny, very large and 100-workload inputs. Check responsive layout and run axe in a browser separately from Vitest.

## tests/reports.test.ts

Run `npm test -- tests/reports.test.ts`. The 48 report cases use both migrations in isolated PGlite. The real Supabase client sends RPC requests through an in-process HTTP substitute. Resend responses are fixtures. No external account is involved.

- Validate email, optional fields, allowed bands, request identity, encoding, byte limits, trusted IP, browser origin, destination, model pairing, numeric bounds and unknown fields including tampered amounts.
- Check independent server totals, line order, sub-micro precision, a 100-row cross-catalogue snapshot and confirmed AI and manual parity.
- Exercise rollback of a late failure, replays, conflicting keys, restricted browser roles, per-minute read and save windows, daily storage and mail ceilings and recipient limits.
- Verify opt-in timestamps and band restrictions for price drops and calls, including saving with no follow-up or optional fields.
- Reopen historical IDs, reject missing reports and malformed totals, strip nested extra fields and check public OG and Twitter metadata.
- Exercise accepted mail, rejection, invalid acknowledgements, timeout, pending status, failed database access, restricted test sender and missing configuration.

For an integration check, use a disposable database with both migrations and a loopback origin. Save the README example, exercise a failed request and retry, open the resulting link in a new browser profile, refresh, expand a workload and compare exact values. Verify the response and metadata contain no contact markers. Confirm a 1200 × 630 PNG at the image URL and a 404 for a random absent ID. Test standard, price and call paths separately. On an authorised deployment use only a permitted inbox and confirm provider status separately from receipt. Never use a live quota for load tests.

## Other checks

The suite has 144 cases across eight files. All 96 earlier cases remain unchanged. Run `npm run lint`, `npm run typecheck`, `npm test`, `npm run docs`, `npm run build` and `npm audit`. Check that the two generated pricing files did not drift. Prompt drift is checked by Vitest. The following additional checks are separate from the test count.

- Serve the build locally. Test keyboard skip navigation and focus on empty submit. Calculate the README example, expand exact figures, add and remove a second workload, change provider, refresh and recover from bad browser storage. Confirm that edits invalidate the prior result. Test the catalogue filters, detail disclosure, clear and price sort.
- Without credentials, submit a synthetic plain description. Expect a clear message, an editable manual form and retained drafts. With a mocked extraction, verify appended rows, provenance, missing-field errors, confirmation and a recalculation with both workloads. Check viewport widths 320–1920 px and run axe on input, review and results states. Browser and database stress checks are external verification exercises, outside the npm test runner.
- For isolated concurrency testing, create a disposable PostgreSQL database with the three test roles, apply 001 and issue parallel calls from independent sessions under service_role. Within one minute 48 calls of take_request for the same digest with limit 5 should admit five. In a fresh UTC day bucket 154 calls of reserve_llm(50000) should yield 100 unique tickets and a balance of 5,000,000. A further reservation of one microdollar should return null. Never run this load check against production.
- For live verification, use the Free organisation and a dedicated project. Confirm actual Groq responses for complete, incomplete and ambiguous workloads. Inspect Supabase counters and confirm deployed Vercel forwarding, GitHub CI and mobile Lighthouse. Confirm upstream rate limits and guard behavior before relying on the endpoint. Browser axe checks do not establish a Lighthouse score.

## Production verification - 2026-12-20

- Production homepage returned HTTP 200 and contains the cost calculator.
- Previous local verification: all 74 automated tests passed.
- Production plain-English extraction succeeded on the second attempt.
- The initial extraction failure correctly presented the manual fallback and preserved the description.
- The exact cause of the initial extraction failure remains unconfirmed.
- Hosted Supabase verification confirmed row-level security and server-only RPC permissions.
- Local live extraction recorded a USD 0.05 internal budget reservation.
- Real credentials remain excluded from the repository.
