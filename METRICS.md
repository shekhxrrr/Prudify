# Product & Business Metrics — Prudify

**Last Updated:** 21 December 2026  
**Measurement Status:** This document explicitly distinguishes **verified/measured technical metrics** from **proposed product/business metrics** that are not yet instrumented with live third-party analytics. No user traffic or revenue numbers are fabricated.

---

## 1. Actual Measured Metrics (Verified as of 21 December 2026)

| Metric | Measured Value | Verification Source |
| :--- | :--- | :--- |
| Automated Test Suite | 144 passing tests (96 core + 48 backend/security) | Local test runner & CI |
| Pricing Catalogue Coverage | 18 models across 6 providers | `PRICING_SOURCES.md` / codebase |
| Optimization Levers Implemented | 5 levers (downgrade, caching, batching, routing, committed capacity) | Deterministic cost engine |
| Production HTTP Availability | HTTP 200 on `https://prudify.vercel.app` | Vercel deployment check |
| CI/CD Pipeline Status | Passing (build, lint, typecheck, tests) | GitHub Actions (commit `09bcc3e`) |
| Build & Infra Spend | ₹0 | Vercel/Supabase/Groq/Resend free tiers |

---

## 2. Proposed Product Funnel Metrics (Not Yet Instrumented)

Once post-launch analytics (e.g., PostHog or Vercel Analytics) are enabled, Prudify will track the following core funnel:

| Stage | Metric | Definition | Target (First 90 Days) |
| :--- | :--- | :--- | :---: |
| **Acquisition** | Unique Visitors | Unique sessions landing on `/` | 1,000+ / mo |
| **Activation** | Calculator Start Rate | % of visitors who submit manual or AI input | ≥ 35% |
| **Activation** | Calculator Completion Rate | % of starts that render the results dashboard | ≥ 75% |
| **AI Reliability** | AI Intake Success Rate | % of plain-English inputs parsed & schema-validated without fallback | ≥ 90% |
| **Resilience** | Manual Fallback Rate | % of AI intake attempts falling back to manual mode | ≤ 10% |
| **Virality** | Report Share Rate | % of generated reports saved to a shareable URL | ≥ 15% |
| **Lead Capture** | Lead / Call Inquiry Conversion | % of completed reports submitting email alert or call request | ≥ 5% |

---

## 3. Proposed Technical, Cost & Reliability Metrics

| Metric | Why It Matters | Target / Guardrail |
| :--- | :--- | :--- |
| **P95 AI Intake Latency** | Keeps plain-English parsing feeling snappy | < 3.0 seconds |
| **P95 Deterministic Engine Latency** | Instant recalculation on workload edits | < 100 ms |
| **Groq Free-Tier Quota Utilization** | Prevents unexpected intake downtime | < 70% daily RPM/TPM cap |
| **Rate-Limit Trigger Rate** | Measures bot/abuse pressure vs. real users | Monitor daily spikes |
| **Email Delivery Status** | Distinguish Resend API `200 OK` acceptance vs. actual inbox delivery | Track separately; requires verified custom domain for full external delivery |
| **Lighthouse Mobile Scores** | Core Web Vitals & discoverability | Performance ≥ 85, Accessibility ≥ 90, SEO ≥ 90 |

---

## 4. Proposed Commercial & Impact Metrics (Post-Launch)

- **Median Monthly Savings Identified ($ and %):** Tracks whether Prudify consistently surfaces meaningful, non-trivial savings per user.
- **Most-Selected Optimization Lever:** Identifies which lever (model substitution, caching, batching, routing, committed capacity) resonates most with buyers.
- **Qualified Pipeline Value:** Count of call inquiries from teams reporting ≥ $1,000/month in current LLM spend.