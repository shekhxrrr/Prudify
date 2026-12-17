# Prudify — Build Log

## Day 1 — 2026-12-16

**Hours worked:** 2.5

**Shipped today:**
- Analysed the assignment requirements and defined the MVP scope.
- Finalised the Prudify branding and Seafoam & Forest colour scheme.
- Selected the technology stack and free-tier infrastructure.
- Created the GitHub repository and connected it to Vercel.
- Deployed the initial landing page and configured prudify.vercel.app.

**Learned:** How GitHub integration enables automatic deployments on Vercel.

**Stuck on:** Transactional email services require sender or domain verification. Deferred the provider decision while exploring compliant, zero-cost alternatives.

**Tomorrow:** Build the project foundation, pricing catalogue, database schema and automated tests.

## Day 2 — 2026-12-17

**Hours worked:** 4.5

**Shipped today:**
- Implemented the Next.js and TypeScript project foundation with AI assistance.
- Built the searchable pricing catalogue covering 18 models across six providers.
- Added pricing sources and model quality-tier documentation.
- Created PostgreSQL database migrations and foundational security controls.
- Improved desktop layout, navigation and table styling.
- Successfully ran all 17 automated tests, linting, type checking and the production build locally.
- Completed a dependency audit with zero reported vulnerabilities.
- Configured GitHub Actions and successfully deployed the updated application to Vercel.

**Learned:** How catalogue-driven pricing, database security, automated testing and CI/CD contribute to a reliable application.

**Stuck on:** DeepSeek's two distinct active models make the three-model-per-provider requirement difficult to satisfy. Documented the catalogue limitation. Transactional email provider selection also remains unresolved.

**Tomorrow:** Implement the deterministic cost engine, its five optimisation levers and tests that prevent double-counting savings.