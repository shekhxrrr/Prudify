# Foundation verification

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

## Other checks

Run `npm run lint`, `npm run typecheck`, `npm run docs`, `npm run build` and `npm audit`. Check for unintended changes in the generated documentation. Test the production server with `npm start`. Verify mobile and desktop widths, keyboard navigation, Groq filtering, model-ID search, details, empty results, reset and numeric sort. No AI endpoint exists in this milestone.

The 17 tests cover foundations. The assignment's five or more engine tests (including no double counting) and two or more LLM validation tests must be added with those implementations. Schema tests here do not substitute for them. Before launch also test concurrent reservations against real Postgres, public redaction, provider timeouts, the completed email flow and deployed mobile Lighthouse.
