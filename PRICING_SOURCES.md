# Pricing sources

Text API in USD per million billable tokens. Checked 2026-12-17. Use standard short rates unless a condition applies. Prices are point-in-time published figures, not invoice guarantees. Unknown means no reliable rate established. Unsupported means excluded by the current support list. Neither means zero. All model-specific limits and supplementary links below were reviewed on the same date. No account-level calls were made.

Where a provider publishes a multiplier, the corresponding amounts below are exact decimal derivations. No discounts for tools, regional routing, taxes, special contracts, or free quotas. The separate 20% Meterline assumption is specified in the assignment (p. 3), not a provider rate. [Engine assumptions and coverage](ARCHITECTURE.md#cost-engine) describe when each price applies.

## OpenAI

Short prices and [cache write rules](https://developers.openai.com/api/docs/guides/prompt-caching) follow the USD table. Above 272,000 input tokens, apply the full-request long rates from each model page (2× input and cache, 1.5× output). [Batch](https://developers.openai.com/api/docs/guides/batch) halves standard token rates including listed cache writes. Do not confuse Fast with Long.

- GPT-6.3 Astra: input $8 / output $40 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-17
- Prompt caching: write $10 (30 min) or $20 (720 min) / read $0.4 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-17
  - Price a written prefix separately. The batch table also halves cache rates. Minimum 1024 tokens.
- Batch: input $4 / output $20 / cache read $0.2 per 1M tokens. Cache stacking: yes — https://developers.openai.com/api/docs/pricing — checked 2026-12-17
- GPT-6.3 Astra (above 272000 input tokens): input $16 / output $60 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-17
- Prompt caching: write $20 (30 min) or $40 (720 min) / read $0.8 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-17
  - Price a written prefix separately. The batch table also halves cache rates. Minimum 1024 tokens.
- Batch: input $8 / output $30 / cache read $0.4 per 1M tokens. Cache stacking: yes — https://developers.openai.com/api/docs/pricing — checked 2026-12-17
- [Model reference](https://developers.openai.com/api/docs/models/gpt-6.3-astra) · `gpt-6.3-astra` · Production · context 1,050,000 · standard max output 128,000

- GPT-6.2 Sol: input $2 / output $10 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-17
- Prompt caching: write $2.5 (30 min) or $5 (720 min) / read $0.1 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-17
  - Price a written prefix separately. The batch table also halves cache rates. Minimum 1024 tokens.
- Batch: input $1 / output $5 / cache read $0.05 per 1M tokens. Cache stacking: yes — https://developers.openai.com/api/docs/pricing — checked 2026-12-17
- GPT-6.2 Sol (above 272000 input tokens): input $4 / output $15 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-17
- Prompt caching: write $5 (30 min) or $10 (720 min) / read $0.2 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-17
  - Price a written prefix separately. The batch table also halves cache rates. Minimum 1024 tokens.
- Batch: input $2 / output $7.5 / cache read $0.1 per 1M tokens. Cache stacking: yes — https://developers.openai.com/api/docs/pricing — checked 2026-12-17
- [Model reference](https://developers.openai.com/api/docs/models/gpt-6.2-sol) · `gpt-6.2-sol` · Production · context 1,050,000 · standard max output 128,000

- GPT-6 Luna: input $0.1 / output $0.5 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-17
- Prompt caching: write $0.125 (30 min) or $0.25 (720 min) / read $0.01 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-17
  - Price a written prefix separately. The batch table also halves cache rates. Minimum 1024 tokens.
- Batch: input $0.05 / output $0.25 / cache read $0.005 per 1M tokens. Cache stacking: yes — https://developers.openai.com/api/docs/pricing — checked 2026-12-17
- GPT-6 Luna (above 272000 input tokens): input $0.2 / output $0.75 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-17
- Prompt caching: write $0.25 (30 min) or $0.5 (720 min) / read $0.02 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-17
  - Price a written prefix separately. The batch table also halves cache rates. Minimum 1024 tokens.
- Batch: input $0.1 / output $0.375 / cache read $0.01 per 1M tokens. Cache stacking: yes — https://developers.openai.com/api/docs/pricing — checked 2026-12-17
- [Model reference](https://developers.openai.com/api/docs/models/gpt-6-luna) · `gpt-6-luna` · Production · context 1,050,000 · standard max output 128,000

## Anthropic

Standard global pricing. See [cache eligibility](https://platform.claude.com/docs/en/build-with-claude/prompt-caching). Batch halves all applicable charges, including writes. Haiku counts all input including cache hits toward the prompt threshold.

- Claude Fable 5.2: input $8 / output $40 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-17
- Prompt caching: write $10 (5 min) or $16 (60 min) / read $0.2 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-17
  - Cache writes replace base input on written tokens. Batch halves writes and reads. Minimum 512 tokens.
- Batch: input $4 / output $20 / cache read $0.1 per 1M tokens. Cache stacking: yes — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-17
- [Model reference](https://platform.claude.com/docs/en/models/overview) · `claude-fable-5-2` · Production · context 1M · standard max output 128K

- Claude Opus 5.5: input $4 / output $20 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-17
- Prompt caching: write $5 (5 min) or $8 (60 min) / read $0.2 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-17
  - Cache writes replace base input on written tokens. Batch halves writes and reads. Minimum 512 tokens.
- Batch: input $2 / output $10 / cache read $0.1 per 1M tokens. Cache stacking: yes — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-17
- [Model reference](https://platform.claude.com/docs/en/models/overview) · `claude-opus-5-5` · Production · context 1M · standard max output 128K

- Claude Sonnet 5.5: input $2 / output $10 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-17
- Prompt caching: write $2.5 (5 min) or $4 (60 min) / read $0.1 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-17
  - Cache writes replace base input on written tokens. Batch halves writes and reads. Minimum 512 tokens.
- Batch: input $1 / output $5 / cache read $0.05 per 1M tokens. Cache stacking: yes — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-17
- [Model reference](https://platform.claude.com/docs/en/models/overview) · `claude-sonnet-5-5` · Production · context 1M · standard max output 128K

- Claude Haiku 5.5: input $0.1 / output $0.5 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-17
- Prompt caching: write $0.125 (5 min) or $0.2 (60 min) / read $0.01 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-17
  - Cache writes replace base input on written tokens. Batch halves writes and reads. Minimum 512 tokens.
- Batch: input $0.05 / output $0.25 / cache read $0.005 per 1M tokens. Cache stacking: yes — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-17
- Claude Haiku 5.5 (above 100000 input tokens): input $0.5 / output $2.5 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-17
- Prompt caching: write $0.625 (5 min) or $1 (60 min) / read $0.05 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-17
  - Cache writes replace base input on written tokens. Batch halves writes and reads. Minimum 512 tokens.
- Batch: input $0.25 / output $1.25 / cache read $0.025 per 1M tokens. Cache stacking: yes — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-17
- [Model reference](https://platform.claude.com/docs/en/models/overview) · `claude-haiku-5-5` · Production · context 1M · standard max output 128K

## Google

Use text and include billable thinking tokens. [Implicit caching](https://ai.google.dev/gemini-api/docs/caching) on Gemini 4 has a scheduled write change on 2027-01-12. Refresh before then. The [generateContent cache guide](https://ai.google.dev/gemini-api/docs/caching?generate-content=true) leaves the last 2,050 Gemini 4 tokens uncached. For Flash-Lite, only model explicit storage when eligibility and retention have been confirmed. Use the listed batch read price only for eligible hits.

- Gemini 4 Carbon: input $4 / output $20 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-17
- Prompt caching: write no separate write price listed / read $0.2 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-17
  - Implicit hits only. The last 2,050 tokens stay uncached. Recheck write fee before January 12, 2027. Minimum 4096 tokens.
- Batch: input $2 / output $10 / cache read $0.1 per 1M tokens. Cache stacking: yes — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-17
- [Model reference](https://ai.google.dev/gemini-api/docs/models/gemini-4-carbon) · `gemini-4-carbon` · Production · context 1,048,576 · standard max output 65,536

- Gemini 4 Neon: input $3 / output $15 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-17
- Prompt caching: write no separate write price listed / read $0.15 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-17
  - Implicit hits only. The last 2,050 tokens stay uncached. Recheck write fee before January 12, 2027. Minimum 4096 tokens.
- Batch: input $1.5 / output $7.5 / cache read $0.075 per 1M tokens. Cache stacking: yes — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-17
- [Model reference](https://ai.google.dev/gemini-api/docs/models/gemini-4-neon) · `gemini-4-neon` · Production · context 1,048,576 · standard max output 65,536

- Gemini 3.5 Flash-Lite: input $0.3 / output $2.5 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-17
- Prompt caching: write no separate write price listed / read $0.03 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-17
  - Explicit storage billed per million tokens per hour. Verify minimum before use. No verified fixed minimum. Storage $1 per million token-hours.
- Batch: input $0.15 / output $1.25 / cache read $0.015 per 1M tokens. Cache stacking: yes — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-17
- [Model reference](https://ai.google.dev/gemini-api/docs/models/gemini-3.5-flash-lite) · `gemini-3.5-flash-lite` · Production · context 1,048,576 input · standard max output 65,536

## Mistral

Standard global rates. [Batch](https://docs.mistral.ai/inference/batch-processing) halves input and output. Apply [prefix caching](https://docs.mistral.ai/inference/conversations/advanced/prompt-caching) only for models with a published rate. Only complete 64-token cache blocks count. A dash is not free caching. Confirm Large 4 pricing again before release.

- Mistral Large 4: input $0.7 / output $2.1 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-17
- Prompt caching: write no separate write price listed / read $0.07 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-17
  - Match the prefix and cache key. Only full 64-token blocks qualify. Minimum 64 tokens.
- Batch: input $0.35 / output $1.05 per 1M tokens. Cache stacking: unknown — https://docs.mistral.ai/inference/pricing — checked 2026-12-17
- [Model reference](https://docs.mistral.ai/models/mistral-large-4-0) · `mistral-large` · Production · context 1M · standard max output unverified

- Mistral Small 4: input $0.15 / output $0.6 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-17
- Prompt caching: unknown — https://docs.mistral.ai/inference/pricing — checked 2026-12-17
- Batch: input $0.075 / output $0.3 per 1M tokens. Cache stacking: unknown — https://docs.mistral.ai/inference/pricing — checked 2026-12-17
- [Model reference](https://docs.mistral.ai/models/mistral-small-4-0-26-03) · `mistral-small-2603` · Production · context 256K · standard max output unverified

- Ministral 3 3B: input $0.1 / output $0.1 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-17
- Prompt caching: unknown — https://docs.mistral.ai/inference/pricing — checked 2026-12-17
- Batch: input $0.05 / output $0.05 per 1M tokens. Cache stacking: unknown — https://docs.mistral.ai/inference/pricing — checked 2026-12-17
- [Model reference](https://docs.mistral.ai/models/ministral-3-3b-25-12) · `ministral-3b-2512` · Production · context 256K · standard max output unverified

## DeepSeek

Peak is the high-cost scenario, weekdays 01:00–04:00 and 06:00–10:00 UTC excluding Chinese public holidays. Outside those windows use the off-peak row. No assumed traffic mix. See [disk cache rules](https://api-docs.deepseek.com/guides/kv_cache/). The engine reserves two cold requests for shared-prefix detection. Two models only. Legacy names map to Flash.

- DeepSeek V4 Pro: input $1.32 / output $3.96 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing/ — checked 2026-12-17
- Prompt caching: write no separate write price listed / read $0.044 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing/ — checked 2026-12-17
  - Automatic disk persistence. Hits require an entire matching cached unit. No verified fixed minimum.
- Batch: unknown — https://api-docs.deepseek.com/quick_start/pricing/ — checked 2026-12-17
- DeepSeek V4 Pro (off-peak): input $0.66 / output $1.98 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing/ — checked 2026-12-17
- Prompt caching: write no separate write price listed / read $0.022 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing/ — checked 2026-12-17
  - Automatic disk persistence. Hits require an entire matching cached unit. No verified fixed minimum.
- Batch: unknown — https://api-docs.deepseek.com/quick_start/pricing/ — checked 2026-12-17
- [Model reference](https://api-docs.deepseek.com/news/news260813/) · `deepseek-v4-pro` · Production · context 1M · standard max output 384K

- DeepSeek V4.1 Flash: input $0.3 / output $1.2 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing/ — checked 2026-12-17
- Prompt caching: write no separate write price listed / read $0.006 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing/ — checked 2026-12-17
  - Automatic disk persistence. Hits require an entire matching cached unit. No verified fixed minimum.
- Batch: unknown — https://api-docs.deepseek.com/quick_start/pricing/ — checked 2026-12-17
- DeepSeek V4.1 Flash (off-peak): input $0.15 / output $0.6 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing/ — checked 2026-12-17
- Prompt caching: write no separate write price listed / read $0.003 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing/ — checked 2026-12-17
  - Automatic disk persistence. Hits require an entire matching cached unit. No verified fixed minimum.
- Batch: unknown — https://api-docs.deepseek.com/quick_start/pricing/ — checked 2026-12-17
- [Model reference](https://api-docs.deepseek.com/news/news261214/) · `deepseek-flash` · Production · context 1M · standard max output 384K

## Groq

The [cache guide](https://console.groq.com/docs/prompt-caching) quotes 50% off but individual pages show rounded read prices. Use those displayed rates and the upper bound of the published minimum range. [Batch](https://console.groq.com/docs/batch) halves standard token rates without stacking. Qwen is missing from both supported lists. Treat as unsupported until confirmed.

- GPT-OSS 120B: input $0.33 / output $0.71 per 1M tokens — https://console.groq.com/docs/models — checked 2026-12-17
- Prompt caching: write no separate write price listed / read $0.17 per 1M tokens — https://console.groq.com/docs/models — checked 2026-12-17
  - Use the displayed read rate. The guide gives a 128–1,024 token minimum range. Prudify requires 1,024. No verified fixed minimum.
- Batch: input $0.165 / output $0.355 per 1M tokens. Cache stacking: no — https://console.groq.com/docs/models — checked 2026-12-17
- [Model reference](https://console.groq.com/docs/model/openai/gpt-oss-120b) · `openai/gpt-oss-120b` · Production · context 131,072 · standard max output 65,536

- Qwen 3.8 27B: input $0.8 / output $4 per 1M tokens — https://console.groq.com/docs/models — checked 2026-12-17
- Prompt caching: unsupported — https://console.groq.com/docs/models — checked 2026-12-17
- Batch: unsupported — https://console.groq.com/docs/models — checked 2026-12-17
- [Model reference](https://console.groq.com/docs/model/qwen/qwen3.8-27b) · `qwen/qwen3.8-27b` · Preview · context 131,072 · standard max output 16,384

- GPT-OSS 20B: input $0.17 / output $0.36 per 1M tokens — https://console.groq.com/docs/models — checked 2026-12-17
- Prompt caching: write no separate write price listed / read $0.09 per 1M tokens — https://console.groq.com/docs/models — checked 2026-12-17
  - Use the displayed read rate. The guide gives a 128–1,024 token minimum range. Prudify requires 1,024. No verified fixed minimum.
- Batch: input $0.085 / output $0.18 per 1M tokens. Cache stacking: no — https://console.groq.com/docs/models — checked 2026-12-17
- [Model reference](https://console.groq.com/docs/model/openai/gpt-oss-20b) · `openai/gpt-oss-20b` · Production · context 131,072 · standard max output 65,536

