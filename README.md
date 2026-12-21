# Prudify

Prudify helps founders and engineers compare LLM API prices across six providers. The searchable catalogue shows pricing conditions, and a deterministic TypeScript engine estimates savings for reviewed text workloads. Meterline is the fictional company in the assignment.

[Project deployment](https://prudify.vercel.app) · [Price sources](PRICING_SOURCES.md) · [Quality evidence](MODEL_TIERS.md) · [Architecture](ARCHITECTURE.md) · [Tests](TESTS.md)

## Scope

Use the calculator for multiple workloads, optional [plain English intake](PROMPTS.md) and a detailed savings report. Manual entry and the price explorer run without credentials. The optional AI endpoint uses Supabase for rate and spending controls only. After seeing results, visitors can save an estimate without an account, copy or share a public link and request a transactional email. Saving requires a configured server. A mail problem leaves the saved link available. The final README still needs three deployed screenshots and a demo video link.

**Coverage gap.** 18 priced entries include four Anthropic models and two direct DeepSeek models. DeepSeek's two active endpoints leave its third position open. Qwen on Groq is a preview. Check both before submission. See the evidence files for exact assumptions and unknown rates.

## Quick start

Use Node.js 24 and npm 11. From the repository root:

```sh
npm ci
npm run dev
```

Open http://localhost:3000. Choose **Estimate savings**. Select a provider, model, task and quality floor. Enter monthly requests and both token averages. Type the percentage of each prompt that repeats and the percentage of requests that can wait 24 hours. Add other workloads if needed and select **Calculate savings**. Try the offline fixture below, reload to check the draft, then filter the catalogue for Groq and search for 20B. Stop development before a production build.

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run start
```

Use `npm run start -- -H 127.0.0.1` on hosts that restrict network interface enumeration. Build and test need no external credentials. `npm run docs` regenerates both research files from the catalogue and scripts/docs.mts. Edit their sources before regenerating. CI checks for drift.

## Read a savings report

**Calculate savings** moves focus to a report below the editor. The top panel compares current and optimised monthly spend and shows how much the selected plans save each month and year. The bars compare both bills against current spend. The segmented bar divides the saving between model downgrade, batching, caching and routing. Read the adjacent amounts and percentages even when a sliver is too small to see. Open **See exact amounts** to check rounding and assumptions.

Expand a workload to see the chosen plan, costs, task quality, warnings, sources and up to three suitable alternatives ranked by monthly list cost. List costs exclude the plan's batch, cache and routing effects. Use **Edit workload** to return to that row. Any edit removes the report. Review extracted rows again before recalculating.

Meterline's hypothetical 20% commitment applies only to eligible remaining list charges. The main totals exclude it. Quality warnings take priority over an efficiency claim. The report offers a call checklist above $1,000 in monthly savings and links to provider prices below $50 or when already efficient. Choose the call inquiry or price-drop option to request follow-up, or use **Just save my report** to skip it. Check the consent box before submitting and clear it if you change your mind. A call inquiry records interest only. Price-drop signup records consent and the linked workloads for future notifications. Scheduling and automated price monitoring are outside this demo.

For standard savings choose **Save and share report**. Enter an email and optionally a company, role and monthly LLM spend band. Saving sends those fields and reviewed workloads to the server. An independent calculation becomes a point-in-time report. Anyone with its URL can see workload details and financial estimates, including the social preview. Keep sensitive business data out of the demo. Private contact fields, the original description and consent choices stay off the shared page. Use **Copy link**, **Share** or **Open saved report**. Copy the link before leaving the page. There is no account history or self-service link recovery.

## Try the engine

From the repository root, after `npm ci`, run this example in Windows PowerShell with Node.js 24. It runs offline. The inputs are synthetic and use the catalogue's published text prices. Both shares are in basis points.

```powershell
@'
import { estimate } from "./src/engine/index.ts";
const workload = {
  provider: "OpenAI", model_id: "gpt-6.3-astra", requests: 1000,
  input_tokens: 2000, output_tokens: 100,
  task: "classification", quality: "general",
  prefix_bps: 5000, delay_bps: 5000
};
const report = estimate([workload]);
console.log(report.lines[0].reason);
console.table(report.contributionsUsd);
console.log(report.currentMonthlyUsd, report.optimizedMonthlyUsd, report.annualSavingsUsd);
'@ | node --input-type=module
```

At the 2026-12-17 snapshot this prints `20.00 0.163125 238.0425` as the last line. The [worked example](ARCHITECTURE.md#worked-example) explains why. Try `estimate([workload], { includeCommitment: true })` to include the conditional 20% discount on eligible list charges. Run `npm test -- tests/engine.test.ts` to check the arithmetic and eligibility rules.

The typed [entry point](src/engine/index.ts) accepts reviewed workloads. Each line carries its own model, volumes, task, quality floor and traffic shares. Inspect `lines[i].scenarios[lines[i].selected]` for the selected serving models, scheduled request counts and cache charges. Show the other scenarios separately to avoid adding incompatible savings. The [contract and assumptions](ARCHITECTURE.md#cost-engine) describe how the engine deals with sparse evidence.

## Optional backend setup

1. Use a dedicated empty Supabase Free project. Confirm the plan before provisioning. Open SQL Editor, create a query and run the full contents of [001_foundation.sql](supabase/migrations/001_foundation.sql) once. It creates six tables and three protected functions in one transaction. Do not re-run it on an existing schema or disable RLS.
2. Run the read-only checks in [verify.sql](supabase/tests/verify.sql). Expect six protected tables, no browser grants and function execution only for the service role among the three tested roles.
3. Enable the Data API for the public schema, keeping browser grants revoked. Create a server-only [Supabase secret key](https://supabase.com/docs/guides/getting-started/api-keys) in Project Settings → API Keys. Keep the existing variable name `SUPABASE_SERVICE_ROLE_KEY` for this secret. Set `SUPABASE_URL` to the HTTPS project URL.
4. Check the [Groq limits](https://console.groq.com/docs/rate-limits) for a dedicated Free organisation. Use a dedicated [Groq API key](https://console.groq.com/keys) for GPT-OSS 20B only. Decline paid upgrades. Store it in `GROQ_API_KEY`. Generate `IP_HASH_SECRET` locally with 32 cryptographically random bytes encoded as hex.
5. Put these four values in an ignored `.env.local` and restart `npm run dev`. Copy `.env.example` only if a local file does not exist. Use direct Vercel ingress in production and add the same server variables to the Production environment before the next authorised deployment. Never use a NEXT_PUBLIC_ prefix for secrets. Keep secrets out of screenshots, logs, chat and Git.
6. Try Plain English with synthetic text. Check model names, inferred values and missing fields before confirming and calculating. The app saves structured drafts locally and uses tab storage for free text. It sends the description only after explicit extraction. Unavailable AI or limits return to manual entry. See [cost and rate controls](ARCHITECTURE.md#abuse-and-cost-safety). Standalone production mode without Vercel ingress deliberately disables AI.

## Report service and email

1. On a project with migration 001 already applied, run only [002_reports.sql](supabase/migrations/002_reports.sql) once. On an empty project run 001 first. Run [verify_reports.sql](supabase/tests/verify_reports.sql) separately and expect eight passing rows. Preserve row security and the service-only grants.
2. Keep the existing Supabase and IP settings. Set `REPORT_ORIGIN` exactly to the browser origin. For example, use `http://127.0.0.1:3001` with `npm run dev -- -H 127.0.0.1 -p 3001`. Restart after changes. Use `https://prudify.vercel.app` on Vercel Production. The production host must match. Local loopback shares one bucket. A local link is usable only on the same machine while the server and database remain available.
3. For [Resend](https://resend.com/docs/api-reference/emails/send-email) configure a sending-only `RESEND_API_KEY` and a bare `RESEND_FROM` address. With `onboarding@resend.dev`, also set `RESEND_TEST_TO` to the account owner’s inbox. [Resend restricts the test domain](https://resend.com/docs/knowledge-base/403-error-resend-dev-domain). For general delivery verify a sending domain you control and clear the test recipient. A Vercel project URL gives no DNS ownership. Avoid paid upgrades.
4. Without mail configuration, saving and public viewing still work. The success state distinguishes provider acceptance, disabled mail, quota, rejection and uncertainty. Check a real inbox and the provider event log before claiming delivery. Never post production secrets or a real customer’s bearer link.
5. Open a saved URL in a clean session. Check the model comparison, initial totals and `/r/<id>/image`. See [the security and retry model](ARCHITECTURE.md#report-storage-and-sharing) and [test cases](TESTS.md).

## Deployment

Keep the existing GitHub connection, project, root folder and domain. Keep the Next.js framework preset. Use Node 24.x and framework defaults for installation, build and output. Remove stale static overrides. A push to the connected production branch may publish immediately. Review the diff and local checks first. Verify the deployment, GitHub Actions and mobile Lighthouse on the resulting URL. Vercel Hobby is intended for personal non-commercial use. This project is a personal interview demonstration, not a live commercial lead-generation service.

## Decisions

1. A statically generated catalogue with client-side filtering loads without secrets or database latency. Price changes require rebuilding.
2. One typed catalogue feeds both documentation and UI. Source review takes effort but avoids a second price list drifting out of sync.
3. Fixed-point BigInt arithmetic keeps small charges exact across lines. JSON consumers must handle decimal USD strings.
4. The database denies direct browser access. The server returns only the public report fields. Each new view requires a database request.
5. PostgreSQL also holds usage limits. It avoids another paid service, but an outage must disable AI and preserve manual entry.

See [third-party notices](THIRD_PARTY.md) for icon and font credits.


- **Demo Video:** [Watch Demo Video (2 min)](https://drive.google.com/drive/folders/12ycFJnwtQNmKAE7hED3q9gVW2bAy63zi)
- **Verification Screenshots:** See [`screenshots/`](./screenshots/)