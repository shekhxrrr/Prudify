# Prudify

Prudify helps founders and engineers compare LLM API prices across six providers. This first release from the fictional Meterline team lets visitors search published text rates, sort input and output costs and check the conditions behind each price.

[Project deployment](https://prudify.vercel.app) · [Price sources](PRICING_SOURCES.md) · [Quality evidence](MODEL_TIERS.md) · [Architecture](ARCHITECTURE.md) · [Tests](TESTS.md)

## Scope

This is the foundation milestone. The deployment link may still show the previous placeholder. The catalogue works locally without credentials. Workload entry, AI intake, the deterministic optimiser, report dashboard, live database writes, email and public sharing are future milestones. Screenshots and the demo video should document the completed deployment.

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

## Optional backend setup

1. Use a dedicated empty Supabase Free project. Confirm the plan before provisioning. Open SQL Editor, create a query and run the full contents of [001_foundation.sql](supabase/migrations/001_foundation.sql) once. It creates six tables and three protected functions in one transaction. Do not re-run it on an existing schema or disable RLS.
2. Run the read-only checks in [verify.sql](supabase/tests/verify.sql). Expect six protected tables, no browser grants and function execution only for the service role among the three tested roles.
3. If developing a server integration, copy .env.example to .env.local. Use the project URL for SUPABASE_URL and the private server key for SUPABASE_SERVICE_ROLE_KEY. Never use a NEXT_PUBLIC_ prefix for secrets. Do not paste keys into chats, screenshots, or version control.
4. GROQ_API_KEY and IP_HASH_SECRET are reserved for later endpoints. Generate the latter with a cryptographically random source (at least 32 bytes). No email credentials are required. Keep the catalogue credential-free.

## Deployment

Keep the existing GitHub connection, project, root folder and domain. In the existing Vercel project's Build and Deployment settings change the static Other preset to Next.js when ready to release. Use Node 24.x and framework defaults for installation, build and output. Remove stale static overrides. A push to the connected production branch may publish immediately. Review the diff and local checks first. Verify the deployment, GitHub Actions and mobile Lighthouse on the resulting URL. Vercel Hobby is intended for personal non-commercial use. This project is a personal interview demonstration, not a live commercial lead-generation service.

## Decisions

1. A statically generated catalogue with client-side filtering loads without secrets or database latency. Price changes require rebuilding.
2. One typed catalogue feeds both documentation and UI. Source review takes effort but avoids a second price list drifting out of sync.
3. Exact decimal strings and integer micro-USD preserve fractional rates. The eventual engine must carry fractions through aggregation.
4. The database denies direct browser access. Public sharing will require an explicit server projection, at the cost of a server request.
5. PostgreSQL also holds usage limits. It avoids another paid service, but an outage must disable AI and preserve manual entry.

See [third-party notices](THIRD_PARTY.md) for icon and font credits.
