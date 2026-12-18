import { writeFileSync } from "node:fs";
import { models, checked } from "../src/catalogue/index.ts";
import {
  tasks,
  providers,
  type Model,
  type Card,
} from "../src/catalogue/schema.ts";

function card(m: Model, r: Card, label: string) {
  const c = r.cache,
    b = r.batch;
  const details = " — " + m.source + " — checked " + checked;
  const lines = [
    "- " +
      m.name +
      label +
      ": input $" +
      r.input +
      " / output $" +
      r.output +
      " per 1M tokens" +
      details,
  ];
  if (typeof c === "string") lines.push("- Prompt caching: " + c + details);
  else {
    const writes = c.writes
      .map((w) => "$" + w.price + " (" + w.minutes + " min)")
      .join(" or ");
    lines.push(
      "- Prompt caching: write " +
        (writes || "no separate write price listed") +
        " / read $" +
        c.read +
        " per 1M tokens" +
        details,
    );
    lines.push(
      "  - " +
        c.rule +
        " " +
        (c.minimum
          ? "Minimum " + c.minimum + " tokens."
          : "No verified fixed minimum.") +
        (c.storagePerHour
          ? " Storage $" + c.storagePerHour + " per million token-hours."
          : ""),
    );
  }
  lines.push(
    "- Batch: " +
      (typeof b === "string"
        ? b
        : "input $" +
          b.input +
          " / output $" +
          b.output +
          (b.read ? " / cache read $" + b.read : "") +
          " per 1M tokens. Cache stacking: " +
          b.cacheStack) +
      details,
  );
  return lines.join("\n");
}
const annotations: Record<Model["provider"], string> = {
  OpenAI:
    "Short prices and [cache write rules](https://developers.openai.com/api/docs/guides/prompt-caching) follow the USD table. Above 272,000 input tokens, apply the full-request long rates from each model page (2× input and cache, 1.5× output). [Batch](https://developers.openai.com/api/docs/guides/batch) halves standard token rates including listed cache writes. Do not confuse Fast with Long.",
  Anthropic:
    "Standard global pricing. See [cache eligibility](https://platform.claude.com/docs/en/build-with-claude/prompt-caching). Batch halves all applicable charges, including writes. Haiku counts all input including cache hits toward the prompt threshold.",
  Google:
    "Use text and include billable thinking tokens. [Implicit caching](https://ai.google.dev/gemini-api/docs/caching) on Gemini 4 has a scheduled write change on 2027-01-12. Refresh before then. The [generateContent cache guide](https://ai.google.dev/gemini-api/docs/caching?generate-content=true) leaves the last 2,050 Gemini 4 tokens uncached. For Flash-Lite, only model explicit storage when eligibility and retention have been confirmed. Use the listed batch read price only for eligible hits.",
  Mistral:
    "Standard global rates. [Batch](https://docs.mistral.ai/inference/batch-processing) halves input and output. Apply [prefix caching](https://docs.mistral.ai/inference/conversations/advanced/prompt-caching) only for models with a published rate. Only complete 64-token cache blocks count. A dash is not free caching. Confirm Large 4 pricing again before release.",
  DeepSeek:
    "Peak is the high-cost scenario, weekdays 01:00–04:00 and 06:00–10:00 UTC excluding Chinese public holidays. Outside those windows use the off-peak row. No assumed traffic mix. See [disk cache rules](https://api-docs.deepseek.com/guides/kv_cache/). The engine reserves two cold requests for shared-prefix detection. Two models only. Legacy names map to Flash.",
  Groq: "The [cache guide](https://console.groq.com/docs/prompt-caching) quotes 50% off but individual pages show rounded read prices. Use those displayed rates and the upper bound of the published minimum range. [Batch](https://console.groq.com/docs/batch) halves standard token rates without stacking. Qwen is missing from both supported lists. Treat as unsupported until confirmed.",
};
const intro = `# Pricing sources

Text API in USD per million billable tokens. Checked ${checked}. Use standard short rates unless a condition applies. Prices are point-in-time published figures, not invoice guarantees. Unknown means no reliable rate established. Unsupported means excluded by the current support list. Neither means zero. All model-specific limits and supplementary links below were reviewed on the same date. No account-level calls were made.

Where a provider publishes a multiplier, the corresponding amounts below are exact decimal derivations. No discounts for tools, regional routing, taxes, special contracts, or free quotas. The separate 20% Meterline assumption is specified in the assignment (p. 3), not a provider rate. [Engine assumptions and coverage](ARCHITECTURE.md#cost-engine) describe when each price applies.

`;
const pricing =
  intro +
  providers
    .map(
      (p) =>
        "## " +
        p +
        "\n\n" +
        annotations[p] +
        "\n\n" +
        models
          .filter((m) => m.provider === p)
          .map((m) => {
            const alt = m.alternate;
            const extra = alt
              ? "\n" +
                card(
                  m,
                  alt.rates,
                  " (" +
                    ("period" in alt
                      ? "off-peak"
                      : "above " + alt.aboveInput + " input tokens") +
                    ")",
                )
              : "";
            const link = p === "OpenAI" ? m.evidence + "/" + m.id : m.evidence;
            return (
              card(m, m.standard, "") +
              extra +
              "\n- [Model reference](" +
              link +
              ") · `" +
              m.id +
              "` · " +
              m.status +
              " · context " +
              m.context +
              " · standard max output " +
              (m.outputLimit ?? "unverified") +
              "\n"
            );
          })
          .join("\n"),
    )
    .join("\n") +
  "\n";
const tiers =
  `# Model tiers

These are conservative planning judgments based on provider documentation, not measurements of equivalent accuracy. The reference in each row supports the capability profile used for all six placements. Each rationale explains the extrapolation. No private benchmark or numeric score is assumed.

**Focused** means a narrow task with a clear acceptance test. **General** means typical mixed instructions and tool use. **Frontier** is reserved for demanding work explicitly highlighted by providers or close reasoning analogues. A general rating on routine tasks does not imply that a flagship fails them. Where no frontier placement exists, keep the current model for a frontier-only requirement and flag the evidence gap. Never force a downgrade. Validate on representative prompts before switching.

For chat assess instruction following. Classification needs faithful structured extraction. Summarisation needs reliable condensation. Code needs programming evidence. RAG requires grounded synthesis, for which reasoning is only a proxy. Agent tasks require reliable multi-step tools. Treat unmeasured cross-provider ties as uncertain. Provider pages are not independent evaluations. Preview models may be priced but should not be production recommendations.

For the engine, “must stay frontier” accepts only Frontier. “Good enough is fine” accepts General and Frontier. “Cheapest that works” also admits Focused for bounded tasks. Apply the same floor to both routing legs. Compare full-line list costs at the supplied token mix, then evaluate compatible discounts separately. Only lower-list-price alternatives can replace the current model.

Position describes the selected general text lineup. For closed models, "smallest" means the entry offering, not a claim about parameter count. Groq groups the priced open-weight models by nominal size. DeepSeek has two distinct active direct endpoints. Anthropic’s fourth model increases breadth but leaves the DeepSeek mid-tier requirement unresolved. Do not count aliases.

| Model and evidence | Position | ${tasks.join(" | ")} | Judgment |
|---|---|---|---|---|---|---|---|---|
` +
  models
    .map(
      (m) =>
        "| [" +
        m.name +
        "](" +
        m.evidence +
        ") | " +
        m.position +
        " | " +
        tasks.map((t) => m.tiers[t]).join(" | ") +
        " | " +
        m.notes +
        " |",
    )
    .join("\n") +
  "\n";
writeFileSync("PRICING_SOURCES.md", pricing);
writeFileSync("MODEL_TIERS.md", tiers);
