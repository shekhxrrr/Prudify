# Customer Conversations & Validation Log — Prudify

**Last Updated:** 21 December 2026  
**Product Tested:** Prudify (`https://prudify.vercel.app`)  
**Total Conversations:** 3 (developers and engineering leads actively using commercial LLM APIs)

---

## 1. Validation Objective

To validate core product assumptions behind **Prudify** with technical users currently paying for LLM APIs:

1. Whether LLM API spend is a recurring pain point worth optimizing.
2. What stops teams from using cost-reduction levers (model substitution, prompt caching, batching, routing, committed capacity).
3. What proof or transparency is required before a team trusts a cheaper model recommendation.

---

## 2. Outreach Method & Script

**Channels:** Direct messages and brief calls with peer developers, indie builders, and startup engineers.

### Core Questions Asked
1. Roughly how much do you or your team spend monthly on LLM APIs, and what is your main use case?
2. Have you tried reducing API costs (cheaper models, caching, batching), and what got in the way?
3. Would you trust an automated tool that recommends cheaper model alternatives with quality trade-offs?
4. What is the one thing you would need to see before actually switching models?

---

## 3. Conversation Log

### Conversation 1 — Backend Engineer at an Early-Stage B2B SaaS
- **Date & Channel:** 20 December 2026 — WhatsApp / Voice Note
- **Respondent Profile:** Backend Engineer (2.5 yrs experience, Node.js/Python), building an AI document extraction and support-triage pipeline.
- **Current LLM Usage & Spend:** ~$500–$650/month, primarily on GPT-4o for structured JSON extraction and ticket classification.
- **Past Optimization Attempts & Friction:** Tried swapping one endpoint to a smaller model, but broke strict JSON formatting on edge cases and reverted within a day. Has not implemented prompt caching or batching because estimating the actual dollar savings wasn't worth the engineering sprint without hard numbers.
- **Trust in Automated Recommendations:** Skeptical of "black-box" AI estimates, but open to a deterministic calculator if the pricing math and assumptions are visible.
- **Proof Needed Before Switching:** Clear workload-specific quality trade-offs (e.g., whether a cheaper model still handles structured outputs reliably) and exact monthly savings per workload.
- **Key Takeaway:** Teams won't switch models on a vague percentage claim—they need transparent math and workload-level risk notes.

---

### Conversation 2 — Indie AI Builder / Freelance Full-Stack Developer
- **Date & Channel:** 20 December 2026 — Discord DM
- **Respondent Profile:** Independent developer running two micro-SaaS tools (resume analyzer and study-notes generator).
- **Current LLM Usage & Spend:** ~$90–$130/month split across Claude 3.5 Sonnet and OpenAI APIs.
- **Past Optimization Attempts & Friction:** Mostly just sets hard billing caps. Doesn't track exact input/output token ratios per feature, so spreadsheet calculators feel tedious to fill out.
- **Trust in Automated Recommendations:** High interest if it doesn't require connecting live API keys or billing dashboards.
- **Proof Needed Before Switching:** A quick way to describe workloads in plain English, plus side-by-side alternatives across providers (including cheaper fast-inference options like Groq or Gemini Flash).
- **Key Takeaway:** Low-friction, plain-English workload intake without requiring API key access is a major adoption driver for solo builders.

---

### Conversation 3 — Engineering Lead at a Mid-Size Startup
- **Date & Channel:** 21 December 2026 — Direct Message
- **Respondent Profile:** Tech Lead managing a 6-person team running internal RAG search, meeting summarization, and code-review assistants.
- **Current LLM Usage & Spend:** ~$2,100–$2,400/month across OpenAI and Anthropic.
- **Past Optimization Attempts & Friction:** Aware of model routing and batch APIs, especially for overnight summarization jobs, but struggles to justify dedicating a week of engineering time to leadership without a concrete ROI breakdown.
- **Trust in Automated Recommendations:** Would use it as a directional audit tool to prioritize which workloads to optimize first, not as an automatic switcher.
- **Proof Needed Before Switching:** A clean, shareable breakdown showing current vs. optimized monthly and annual spend that can be forwarded directly to the CTO or finance team.
- **Key Takeaway:** Shareable report URLs turn a developer utility into an internal business case for leadership sign-off.

---

## 4. Synthesis & Product Implications

### Validated Pain Points
- **Visibility gap over token math:** Developers know their monthly invoice is growing, but rarely calculate token-level spend per workload.
- **Fear of silent quality regressions:** Teams default to flagship models (GPT-4o / Claude Sonnet) because testing cheaper alternatives feels risky without clear trade-off guidance.
- **Underused non-model levers:** Prompt caching, batch processing, and routing are widely known in theory but rarely prioritized because teams lack a quick ROI estimate.

### Direct Alignment with Prudify's Architecture
- **Plain-English AI intake + manual fallback:** Directly solves the friction raised in Conversation 2 (users don't know exact token counts upfront).
- **Deterministic cost engine (no LLM math):** Directly addresses the trust objection in Conversation 1—all financial calculations remain transparent and reproducible.
- **Workload-specific alternatives & trade-offs:** Answers the core fear of breaking production quality when downgrading models.
- **Shareable report URLs:** Directly supports the internal approval workflow identified in Conversation 3.

### Next Validation Steps (Post-Submission)
- Track which optimization lever (model downgrade vs. caching vs. batching) generates the highest click-through on recommendations.
- Follow up with 5–10 additional engineering leads after sharing live Prudify reports to measure whether they act on the top recommendation within 14 days.