# Unit Economics Analysis — Prudify

**Last Updated:** 21 December 2026  
**Current Build & Operating Budget:** ₹0 (Free-tier infrastructure)  
**Note:** This document clearly separates **actual current costs (₹0)** from **hypothetical commercial-scale projections**. All commercial figures below are explicit modeling assumptions, not historical revenue or traction.

---

## 1. Current Actual Cost Structure (MVP / Free Tier)

| Component | Provider / Tier | Actual Cost | Free-Tier Limits / Constraints |
| :--- | :--- | :--- | :--- |
| Hosting & Serverless API | Vercel Hobby | $0 / ₹0 | 100 GB bandwidth/mo, serverless execution limits |
| Database & Persistence | Supabase Free | $0 / ₹0 | 500 MB DB storage, 50k MAU, pauses after inactivity |
| AI Workload Parsing | Groq Free Tier | $0 / ₹0 | Rate-limited RPM/TPM; protected by app-level rate limiting & manual fallback |
| Transactional Email | Resend Free | $0 / ₹0 | 3,000 emails/mo, 100/day; requires verified custom domain for arbitrary recipients |
| CI/CD & Source Control | GitHub Actions | $0 / ₹0 | 2,000 free minutes/mo |
| **Total Current Monthly Cost** | — | **$0 / ₹0** | Sufficient for MVP validation and early organic traffic |

---

## 2. Per-Report Variable Cost (Commercial Scale Estimate)

Once Prudify outgrows free tiers, variable cost per generated report is driven primarily by AI intake tokens, database writes, and email delivery:

- **AI Intake (Groq / fast-inference LLM):** ~1,000 input tokens + ~500 output tokens per plain-English parse ≈ **$0.0005 – $0.0015 / report** (manual intake = $0).
- **Database Storage & Reads (Supabase):** ~5 KB per saved report JSON ≈ **<$0.0001 / report**.
- **Email Delivery (Resend Pro @ $20/mo for 50k emails):** **$0.0004 / email**.
- **Estimated Total Variable Cost per Report (COGS):** **~$0.002** (less than $0.01 per report).

*Formula:*  
$$\text{Variable Cost per Report} = C_{\text{AI parse}} + C_{\text{DB}} + C_{\text{email}} \approx \$0.002$$

---

## 3. Proposed Commercial Pricing Models

Prudify's free calculator acts as a **Product-Led Growth (PLG) acquisition wedge**. Monetization targets teams spending **$1,000–$50,000+/month** on LLM APIs:

1. **Freemium Self-Serve (Core Calculator — $0/mo):** Unlimited manual calculations, rate-limited AI intake, shareable report URLs.
2. **Pro Tier ($49/month per team):** Saved workload history, CSV/JSON invoice import, automated monthly price-drop alerts, custom-branded PDF/link reports, team seats.
3. **Optimization Audit / Advisory ($499 one-time or 15% of verified Month-1 savings):** Hands-on engineering audit for teams spending $5k+/mo who want implementation help (prompt caching, batch pipelines, routing setup).

---

## 4. Hypothetical SaaS Unit Economics (Pro Tier @ $49/mo)

### Core Assumptions
- **ARPU (Average Revenue Per User):** $49/month
- **Gross Margin:** ~92% (Variable COGS + payment processing ~3% + allocated infra ~$2.50/paid user → ~$45.08 gross profit/user/month)
- **Estimated Blended CAC (Organic / Developer Content / PLG):** $90 – $150 per paid team
- **Assumed Monthly Churn:** 6% (implied average customer lifetime ≈ 16.7 months)

### Key Formulas & Outputs
- **LTV (Lifetime Value):**  
  $$\text{LTV} = \frac{\text{ARPU} \times \text{Gross Margin}}{\text{Monthly Churn}} = \frac{\$49 \times 0.92}{0.06} \approx \$751$$
- **LTV : CAC Ratio:**  
  - At $120 CAC: **6.3 : 1** (healthy benchmark is >3:1)
- **CAC Payback Period:**  
  $$\text{Payback} = \frac{\text{CAC}}{\text{ARPU} \times \text{Gross Margin}} = \frac{\$120}{\$45.08} \approx 2.7 \text{ months}$$

---

## 5. Fixed Infrastructure Break-Even (Post-Free-Tier)

Moving to production paid infrastructure tiers:
- Vercel Pro: $20/mo
- Supabase Pro: $25/mo
- Resend Pro + Custom Domain: ~$21/mo
- Groq Paid API buffer: ~$15/mo
- **Total Fixed Monthly Infra:** **~$81/month**

$$\text{Infra Break-Even} = \frac{\$81}{\$45.08 \text{ gross profit/user}} \approx 2 \text{ paying Pro customers}$$

---

## 6. Sensitivity Analysis (Pro Tier @ $49/mo)

| Scenario | Blended CAC | Monthly Churn | LTV | LTV : CAC | Payback (Months) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Conservative** | $180 | 10% | $451 | 2.5 : 1 | 4.0 |
| **Base Case** | $120 | 6% | $751 | 6.3 : 1 | 2.7 |
| **Optimistic** | $75 | 4% | $1,127 | 15.0 : 1 | 1.7 |

---

## 7. Scalability & Abuse Protection

Because the free calculator calls an external LLM (Groq), unmitigated bot traffic is the primary unit-economics risk. Prudify mitigates this via:
- Server-side rate limiting on AI intake endpoints.
- Strict input length and schema validation before inference.
- Automatic fallback to the zero-cost manual calculator when rate limits or API errors occur.