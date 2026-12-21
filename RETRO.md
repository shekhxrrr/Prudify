# Project Retrospective — Prudify

**Author:** Shekhar Upadhyay  
**Build Window:** 16 December – 21 December 2026 (21 hours total)  
**Live URL:** https://prudify.vercel.app  
**Repository:** https://github.com/shekhxrrr/Prudify  
**Budget:** ₹0

---

## 1. What Worked Well

- **Strict separation of AI intake and deterministic math:** Using Groq only to parse plain-English workload descriptions into a validated schema—while keeping every dollar calculation in deterministic TypeScript—eliminated hallucinated numbers and made the core engine 100% unit-testable.
- **Milestone-first execution:** Breaking the build into 5 discrete milestones (Foundation → Cost Engine → AI Intake → Results Dashboard → Backend/Security) kept scope creep under control and ensured a working, deployable product existed from Day 1.
- **Automated testing discipline:** Expanding the test suite from 17 tests in Milestone 1 to 144 passing tests by Milestone 5 caught edge cases in multi-workload aggregation and double-counting prevention before they hit production.
- **Zero-cost production stack:** Combining Next.js, Vercel, Supabase, Groq, and GitHub Actions delivered a full-stack production app with persistent shareable reports and CI/CD at ₹0.

---

## 2. What Did Not Work Well

- **Resend email delivery limitation without a custom domain:** Resend's testing sender only delivers reliably to the account's registered email address. Without purchasing a custom domain (which would violate the ₹0 budget constraint), unrestricted inbox delivery to arbitrary third-party recipients could not be verified.
- **Late compression of non-code deliverables:** Spending the majority of the first 5 days on engineering, testing, and deployment left documentation, verification evidence, and validation outreach compressed into the final day.
- **Manual fallback UX friction:** Balancing a fast plain-English input with a structured manual fallback required extra schema validation and state handling to avoid confusing transitions when AI extraction fails or times out.

---

## 3. Key Technical & Product Trade-Offs

| Decision | Trade-Off Made | Why |
| :--- | :--- | :--- |
| **Deterministic engine over LLM-generated estimates** | Slightly more upfront TypeScript logic for 5 optimization levers | Financial numbers must be reproducible and auditable; an LLM guessing savings destroys user trust. |
| **Static curated pricing catalogue (18 models, 6 providers)** | Prices do not auto-sync in real time | Live scraping or paid pricing APIs add fragility and cost; a versioned, documented catalogue is reliable for an MVP. |
| **Transparent email limitation over switching to unapproved providers** | External users rely on shareable report URLs rather than guaranteed inbox delivery | Stayed within the ₹0 budget and assignment provider constraints without fabricating delivery reliability. |
| **Skipped optional features (CSV import, embeddable widget, live price alerts)** | Narrower feature surface | Prioritized core calculation accuracy, persistence, security, rate limiting, and submission readiness. |

---

## 4. AI-Assisted Development Reflection

- **Where AI accelerated delivery:** Boilerplate scaffolding (Next.js routes, shadcn/ui components, Tailwind layouts), writing comprehensive unit test cases, and structuring schema validation saved hours of repetitive typing.
- **Where human judgment was essential:** Enforcing the architectural boundary between AI parsing and deterministic math, debugging Supabase/Resend environment behavior, verifying actual build/test outputs, and cutting non-essential scope when time ran short.

---

## 5. What I Would Improve With More Time

1. **Custom domain & verified SPF/DKIM/DMARC:** Attach a dedicated domain to Resend so report emails deliver reliably to any recipient inbox.
2. **Real-world telemetry & funnel analytics:** Add privacy-respecting event tracking (calculator starts, AI vs. manual split, report shares) to replace estimated funnel assumptions with live data.
3. **Automated pricing drift checks:** Add a scheduled GitHub Action to flag when provider pricing pages change against `PRICING_SOURCES.md`.
4. **Deeper customer discovery:** Run 10–15 structured interviews with CTOs and ML engineers using actual production invoices to refine the model-routing and caching assumptions.