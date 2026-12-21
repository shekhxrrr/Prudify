# Landing Page Copy & Conversion Rationale — Prudify

**Last Updated:** 21 December 2026  
**Live URL:** https://prudify.vercel.app  
**Brand Theme:** Seafoam & Forest  
**Copy Principle:** Clear, developer-first, no hype, and no fabricated savings guarantees. Every savings figure shown to a user is computed deterministically from their own workload inputs.

---

## 1. Target Audience & Voice

- **Audience:** Software engineers, CTOs, indie AI builders, and technical founders paying for commercial LLM APIs.
- **Tone:** Direct, analytical, transparent, and trustworthy. Avoids buzzwords ("10x your AI", "magic savings") in favor of verifiable math and explicit quality trade-offs.

---

## 2. Core Page Structure & Messaging

### Hero Section
- **Primary Value Proposition:** Help businesses understand their current monthly LLM expenditure and identify realistic cost-saving opportunities across providers—without sacrificing workload-specific quality requirements.
- **Supporting Subheadline:** Describe your AI workloads in plain English or enter them manually. Prudify parses your setup and runs deterministic pricing math across 18 models and 6 providers.
- **Primary CTA:** Start Cost Audit / Analyze My AI Spend (leads directly into the interactive intake—no signup wall, no API keys required).

### Trust & Differentiation Strip
- **No API Keys Required:** Zero production risk or SDK integration needed to get a full audit.
- **Deterministic Math, Never LLM Guesses:** AI only helps parse plain-English inputs; every dollar calculation runs in auditable, deterministic code.
- **5 Optimization Levers:** Model substitution, prompt caching, batch processing, model routing, and committed capacity—combined without double-counting.

### Problem Framing (Customer Pain Points)
- Teams default to flagship models for every task (classification, summarization, extraction, chat) because comparing 18+ models and token pricing tiers manually is tedious.
- Without clear quality trade-offs, engineers hesitate to downgrade models for fear of breaking production outputs.
- Without a concrete monthly and annual ROI breakdown, optimization work gets deprioritized behind product features.

### Interactive Results & Next-Step CTAs
- **Results Dashboard:** Displays current monthly spend, optimized monthly spend, monthly and annual savings estimates, and up to 3 workload-specific alternatives with pricing, quality notes, and trade-offs.
- **Secondary CTAs:**
  - **Share Report URL:** Generates a persistent, shareable link with dynamic social previews for team or leadership review.
  - **Email Report / Price-Drop Alerts / Request a Call:** Captures high-intent leads who want to act on their findings. *(Note: Transactional email delivery is currently limited to verified Resend recipients under the ₹0 budget; shareable report URLs remain the primary universal sharing path.)*

---

## 3. Conversion Rationale

1. **Zero-friction entry:** Putting the calculator immediately accessible (with plain-English intake + manual fallback) removes the #1 drop-off point for developer tools: forced account creation.
2. **Credibility through restraint:** Explicitly stating that AI does *not* do the financial math—and showing quality trade-offs alongside cheaper models—directly addresses developer skepticism.
3. **Built-in sharing:** Turning the output into a persistent shareable URL aligns with how B2B engineering decisions actually happen (an engineer runs the numbers, then shares the link with a tech lead or CTO).