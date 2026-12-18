# Prudify

Prudify helps founders and engineers compare LLM API prices across six providers. The searchable catalogue shows pricing conditions, and a deterministic TypeScript engine estimates savings for reviewed text workloads. Meterline is the fictional company in the assignment.

[Project deployment](https://prudify.vercel.app) · [Price sources](PRICING_SOURCES.md) · [Quality evidence](MODEL_TIERS.md) · [Architecture](ARCHITECTURE.md) · [Tests](TESTS.md)

## Scope

The website currently shows the price explorer. The engine runs locally through TypeScript or tests. Both work without credentials. The workload form, AI intake, report dashboard, live database writes, email and sharing are future milestones. Screenshots and the demo video should document the completed deployment.

**Coverage gap.** 18 priced entries include four Anthropic models and two direct DeepSeek models. DeepSeek's two active endpoints leave its third position open. Qwen on Groq is a preview. Check both before submission. See the evidence files for exact assumptions and unknown rates.

## Quick start

Use Node.js 24 and npm 11. From the repository root:

```sh
npm ci
npm run dev
```

Open http://localhost:3000. Try filtering Groq, searching for 20B, opening details and clearing the filters. To check production locally, stop development first.

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run start
```

Use `npm run start -- -H 127.0.0.1` on hosts that restrict network interface enumeration. Build and test need no external credentials. `npm run docs` regenerates both research files from the catalogue and scripts/docs.mts. Edit their sources before regenerating. CI checks for drift.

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
3. If developing a server integration, copy .env.example to .env.local. Use the project URL for SUPABASE_URL and the private server key for SUPABASE_SERVICE_ROLE_KEY. Never use a NEXT_PUBLIC_ prefix for secrets. Do not paste keys into chats, screenshots, or version control.
4. GROQ_API_KEY and IP_HASH_SECRET are reserved for later endpoints. Generate the latter with a cryptographically random source (at least 32 bytes). No email credentials are required. Keep the catalogue credential-free.

## Deployment

Keep the existing GitHub connection, project, root folder and domain. Keep the Next.js framework preset. Use Node 24.x and framework defaults for installation, build and output. Remove stale static overrides. A push to the connected production branch may publish immediately. Review the diff and local checks first. Verify the deployment, GitHub Actions and mobile Lighthouse on the resulting URL. Vercel Hobby is intended for personal non-commercial use. This project is a personal interview demonstration, not a live commercial lead-generation service.

## Decisions

1. A statically generated catalogue with client-side filtering loads without secrets or database latency. Price changes require rebuilding.
2. One typed catalogue feeds both documentation and UI. Source review takes effort but avoids a second price list drifting out of sync.
3. Fixed-point BigInt arithmetic keeps small charges exact across lines. JSON consumers must handle decimal USD strings.
4. The database denies direct browser access. Public sharing will require an explicit server projection, at the cost of a server request.
5. PostgreSQL also holds usage limits. It avoids another paid service, but an outage must disable AI and preserve manual entry.

See [third-party notices](THIRD_PARTY.md) for icon and font credits.
