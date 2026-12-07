# Fact-Check Review — World 1 (Release Gate)

**Reviewer:** Fact-Check Reviewer (independent review agent)
**Date:** 2026-12-06
**Scope:** `content/worlds/world-01-foundations/*.json` (8 levels + boss) and `content/placement.json`
**Method:** Every factual claim checked against primary sources. All GPT-2 token counts/splits were recomputed with the actual bundled GPT-2 tokenizer (`public/tokenizer/gpt2-tokenizer.json` via `@huggingface/tokenizers` — the exact tokenizer the labs ship). All arithmetic recomputed by hand. Paper metadata checked against the papers themselves / arXiv.

## Summary

| File | Verdict |
|---|---|
| 01-what-a-language-model-is.json | ✅ SIGN-OFF |
| 02-tokens-and-tokenizers.json | ✅ SIGN-OFF |
| 03-embeddings-and-position.json | ✅ SIGN-OFF |
| 04-the-transformer-block.json | ✅ SIGN-OFF |
| 05-context-windows-and-memory.json | ✅ SIGN-OFF |
| 06-sampling-decoding.json | ✅ SIGN-OFF |
| 07-three-stages-of-training.json | ✅ SIGN-OFF |
| 08-scaling-laws.json | ✅ SIGN-OFF |
| boss.json | ✅ SIGN-OFF |
| placement.json | ✅ SIGN-OFF |

**Verdict counts: 10 SIGN-OFF, 0 FIX-FIRST.** No blocking fixes. A few non-blocking nuance notes are listed per file — polish only, none changes a graded answer.

**UNCONFIRMED-source check:** The 4 unconfirmed curriculum sources (HyDE — Gao et al., arXiv:2212.10496; AutoGen — Wu et al., arXiv:2308.08155; OpenTelemetry GenAI semantic-conventions URL; Schaeffer et al., arXiv:2304.15004) appear **nowhere** in World 1 content or `placement.json` (verified by full-text search of `content/`). They belong to Worlds 3, 4, 5 and a contested-claims list respectively. No published W1 content depends on them. World 1's "go deeper" sources are only the 7 papers below, all confirmed real with correct arXiv IDs, authors, and years:

- GPT-3 — Brown et al. 2020 — arXiv:2005.14165 ✔
- Attention Is All You Need — Vaswani et al. 2017 — arXiv:1706.03762 ✔
- BPE subwords — Sennrich et al. 2016 — arXiv:1508.07909 ✔
- Lost in the Middle — Liu et al. 2023 — arXiv:2307.03172 ✔
- InstructGPT — Ouyang et al. 2022 — arXiv:2203.02155 ✔
- Scaling Laws — Kaplan et al. 2020 — arXiv:2001.08361 ✔
- Chinchilla — Hoffmann et al. 2022 — arXiv:2203.15556 ✔ (abstract and Table 1 re-read during this review)

---

## 01-what-a-language-model-is.json — ✅ SIGN-OFF

- Chain rule formula and explanation: correct.
- Challenge: 0.50 × 0.20 = **0.10** ✔ (grader target 0.1, ±5%).
- Lab candidate distribution sums to 1.00 (0.42+0.18+0.11+0.09+0.20) and is honestly labelled a curated example, not a live model run.
- Prediction answer (" sat", p=0.42 is the argmax of the shown distribution): correct.
- "Parameters encode statistical patterns… not a store of sentences": accurate.

## 02-tokens-and-tokenizers.json — ✅ SIGN-OFF

Every token count was recomputed with the real GPT-2 tokenizer — **all exact, including the splits printed in the hints**:

| Claim | Stated | Actual GPT-2 | |
|---|---|---|---|
| "unbelievable" split | un \| bel \| iev \| able = 4 | un \| bel \| iev \| able = 4 | ✔ |
| Code line `def tokenize(text): return text.split()` | 11, split as printed | 11, split as printed | ✔ |
| Pangram "The quick brown fox…" | 10 | 10 | ✔ |
| "I love pizza 🍕" | 6, emoji = 3 byte-level tokens | 6, emoji = 3 byte-level tokens | ✔ |
| "Bonjour, je voudrais un café." | 12 tokens, 5 words | 12 tokens, 5 words | ✔ |
| Prediction "Tokenizers do not read words." | 7 | 7 | ✔ |
| Surveyor's Shortcut sentence | 18 (0% tolerance) | 18 | ✔ |
| Challenge sentence | 16 (13 words) | 16 (13 words) | ✔ |
| Tier-3 hint split of challenge sentence | 16 pieces as printed | identical split | ✔ |

- "One token ≈ 4 characters ≈ 0.75 words" rule of thumb: matches OpenAI's own published guidance ("one token generally corresponds to ~4 characters of text for common English text… roughly ¾ of a word") — https://platform.openai.com/tokenizer — and the level correctly frames it as a heuristic, not a law.
- BPE description (start from bytes/characters, repeatedly merge the most frequent adjacent pair): correct.
- Sennrich et al. 2016 BPE paper, arXiv:1508.07909: correct.

## 03-embeddings-and-position.json — ✅ SIGN-OFF

- Sinusoidal positional encoding in the 2017 Transformer: correct.
- RoPE "rotates query and key vectors by an angle set by position": correct.
- ALiBi "adds a penalty to attention scores that grows with distance"; BLOOM uses ALiBi: correct.
- Opener: "incomprehensible" = **5** GPT-2 tokens, split in \| com \| pre \| hens \| ible exactly as the note states ✔ (recomputed).
- Prediction answer (token embeddings alone cannot encode order): correct.
- *Nuance note (non-blocking):* "shuffle the input and the comparisons are the same" is the standard permutation-equivariance claim for self-attention without positional information; a causal mask by itself does leak some order information. The level's graded claims are about the input vectors, which are stated correctly — no change required.

## 04-the-transformer-block.json — ✅ SIGN-OFF

- Scaled dot-product attention formula, incl. the √d_k divisor and the saturation rationale: correct.
- Causal-mask explanation: correct.
- Challenge order (embedding → masked self-attention → residual+norm → FFN → residual+norm) matches the lesson's stated order and the original 2017 (post-LN) block layout; internally consistent and expert-defensible.
- Opener: 0.30 × 0.40 = **0.12** ✔.
- Prediction answer (attention is the only token-mixing stage): correct.

## 05-context-windows-and-memory.json — ✅ SIGN-OFF

- Challenge: 8,192 − 640 − 3,800 − 2,950 = **802** ✔ (grader target 802).
- Prediction: 4,096 − 300 − 1,200 − 2,000 = **596** ✔ (grader target 596).
- Opener: "The policy was buried in the middle." = **8** GPT-2 tokens ✔ (recomputed).
- KV-cache description (inference machinery, not long-term memory): correct.
- Lost in the Middle — Liu et al. 2023, arXiv:2307.03172, U-shaped position bias: correct.

## 06-sampling-decoding.json — ✅ SIGN-OFF

- Temperature semantics (divide logits by T; T<1 sharpens, T>1 flattens, T→0 approaches greedy): correct.
- Flagship prediction: at T=0.5 the probabilities are squared and renormalised — 0.25 / (0.25+0.0625+0.0225+0.01) = 0.25/0.345 ≈ **0.7246**; grader target 0.72 ±5% ✔, and the reveal text states the maths correctly.
- Top-k (fixed count) vs top-p (smallest set reaching cumulative p): both definitions correct.
- Myth callout — temperature 0 does not guarantee identical API outputs (batching, parallel hardware, floating-point variation): correct and well documented.
- Opener: 2,048 − 500 − 900 − 400 = **248** ✔.
- Challenge bands (factual ≤0.3; creative ≥0.8 temp, ≥0.9 top-p): sound, conventional guidance.

## 07-three-stages-of-training.json — ✅ SIGN-OFF

- InstructGPT pipeline order (pretraining → SFT → reward model → PPO): correct per Ouyang et al. 2022, arXiv:2203.02155.
- "Humans rank outputs → reward model trained on rankings → PPO against the reward model": correct.
- Claim that the alignment pipeline, not GPT-3's scale alone, made it follow intent: fair gloss of the paper's headline result (the 1.3B InstructGPT was preferred over the 175B GPT-3).
- Prediction answer (a trained reward model must exist before PPO): correct.
- Opener: "Machines read pieces; people read words." = **9** GPT-2 tokens, split exactly as the note prints ✔ (recomputed).

## 08-scaling-laws.json — ✅ SIGN-OFF

- Kaplan et al. 2020 power laws, arXiv:2001.08361: correct.
- Chinchilla result — parameters and tokens scale roughly together, ≈20 tokens/parameter in that regime: correct per Hoffmann et al. 2022, arXiv:2203.15556.
- Gopher: 280B params, 300B tokens (2021). Chinchilla: 70B params, 1.4T tokens, same compute budget as Gopher, outperformed it. All four numbers and the comparison verified against the Chinchilla paper's abstract and Table 1 — https://arxiv.org/abs/2203.15556 ✔
- C ≈ 6·N·D approximation: the standard approximation used in these papers ✔.
- Prediction: 3B × 20 = **60B** tokens ✔. Challenge: 7B × 20 = **140B** ✔.
- The level itself correctly warns that ~20 tokens/parameter is a fitted regime result, not a universal constant.
- *Nuance note (non-blocking):* the callout's "extra training tokens… make every later inference cheaper" compresses the mechanism — the inference saving comes from the *smaller* model that longer training makes viable, not from the extra tokens acting on a fixed model. The surrounding text ("what is the cheapest model that is good enough, per answer") carries the correct framing; a one-line clarification would be polish, not a correction.

## boss.json — ✅ SIGN-OFF

- Billing fault arithmetic: 47,200 characters ÷ 4 = **11,800** estimated tokens; actual 23,900 ≈ 2.03× the estimate — "more than double" ✔, and the prediction grader's explanation attributes the baseline doubling to the estimator (not the retry storm) correctly.
- Opener: 5,300 − 4,096 = **1,204** ✔.
- All five planted faults are technically sound diagnoses mapped to the right source levels: temperature 1.8 on factual answers (L6), 9,640 tokens stuffed into an 8,192 window with the policy mid-context (L5), character-based budgeting under code/French traffic mix (L2), the retry-storm interaction of the first two (combination), and the pinned-stale-policy symptom fault (L5). The set-match grader (minRecall 0.8, no extras) matches the stated pass bar of 4-of-5 with a clean report.
- Scenario is labelled simulated throughout; all internal numbers are consistent.

## placement.json — ✅ SIGN-OFF

- Tokenizer gate: "The chef's knife gleamed beneath café lights." = **10** GPT-2 tokens ✔ (recomputed with the real tokenizer; grader tolerance 0% is safe because the count is exact).
- Cost gate: 1,850 input + 320 output tokens per request × 1,000 requests = 1.85M × $3.00 + 0.32M × $15.00 = $5.55 + $4.80 = **$10.35** ✔. Prices are explicitly labelled as scenario prices inside the trial, not a vendor claim.
- Retrieval gate: chunks 2 and 5 are exactly the chunks that answer the filter-counter-reset query (procedure + post-reset troubleshooting); all other chunks are off-topic ✔.
- Agent-trace gate order (observe request → plan → call tool → observe result → compose answer): correct.
- Sampling gate's passing state is defined explicitly in its own prompt (temperature ≤0.3 and top-p ≥0.9), so grader and prompt agree.
- All 6 screen-only MC items have correct keyed answers: tokens definition ✔; temperature-0 non-guarantee ✔; few-shot = in-context, weights unchanged ✔; cosine similarity = angle/direction ✔; tool calling = model emits a structured request, host executes ✔; LLM-judge bias (position/verbosity bias, calibrate against human labels) ✔.

---

## Gate statement

World 1 content (8 levels + boss) and the placement gates are factually sound: every token count was reproduced with the shipped GPT-2 tokenizer, every graded number recomputes exactly, every cited paper exists with the stated authors, year, and arXiv ID, and no content depends on the four UNCONFIRMED curriculum sources. **All 10 files are cleared for the release gate from the fact-check side.** Per instructions, this review does not flip any `factCheck.status` — that remains the orchestrator's step.
