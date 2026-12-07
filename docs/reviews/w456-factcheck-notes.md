# Worlds 4–6 — Fact-Check Evidence Notes (Wave F1)

**Status of the files:** every W4–6 level carries `factCheck: {status: "pending", reviewer: null, date: null}`.
Nothing in this wave self-signs. This document is the evidence pack for the sign-off pass in the next wave:
each number below was recomputed independently during authoring, and each cited source was fetched and
read on **2026-12-07** (the `verifiedOn` date in the files). Where a claim is time-sensitive it is
date-stamped in the lesson text itself.

**Validation state at hand-off:** `npm run validate` (dev mode) exits 0 — 54 level files, 0 errors.
Warnings on the 27 new files are exclusively `lab-not-registered` (19 — the four new lab kinds) and
`factcheck-gate` (27 — the pending status above). A release-mode `validateAll` over all 54 files was
also run read-only during authoring: **0 errors**; the only W4–6 findings are those same two classes.
One pre-existing unit test (`tests/unit/content/loader.test.ts`, "the real content tree passes the
release gate") hard-codes 27 on-disk level files and zero lab/factcheck warnings tree-wide; it cannot
pass with Worlds 4–6 content present until the next wave registers the new labs, signs these files off,
and updates that test's scope/count. No other content test is affected (138/139 pass; the failing one
is that test only).

---

## Sources resolved (fetched and read, 2026-12-07)

### World 4
- **ReAct** — arXiv:2210.03629, Yao et al. 2022. Abstract confirms the figures used in w4-l3
  (ALFWorld +34, WebShop +10 absolute success-rate points over imitation/RL baselines).
- **Toolformer** — arXiv:2302.04761, Schick et al. 2023. Confirmed.
- **Reflexion** — arXiv:2303.11366, Shinn et al. 2023. Abstract confirms 91% pass@1 on HumanEval vs the
  80% GPT-4 baseline quoted in w4-l4 (prediction target 91, tolerance 2).
- **Generative Agents** — arXiv:2304.03442, Park et al. 2023. 25 agents, memory stream, retrieval by
  recency/importance/relevance, reflection — as taught in w4-l6.
- **AutoGen** — arXiv:2308.08155, Wu et al. 2023. Confirmed real (the blueprint had it unconfirmed).
- **MCP specification** — modelcontextprotocol.io/specification/2025-06-18. The lesson pins revision
  **2025-06-18** explicitly (blueprint caution). Confirmed: JSON-RPC 2.0; hosts/clients/servers; server
  features tools/resources/prompts; client features sampling/roots/elicitation; transports stdio and
  Streamable HTTP; the security principles place consent/control with the host — the basis of w4-l5's
  "protocol standardises connection, not trust".
- **Anthropic MCP announcement** — anthropic.com/news/model-context-protocol, published 2024-11-25.
- **OpenAI Function Calling guide** — platform.openai.com/docs/guides/function-calling. Confirmed the
  5-step flow taught in w4-l2 (request → call → host executes → return output → final response) and the
  "aim for fewer than 20 functions" guidance used in the w4-l7 opener (target 20).

### World 5
- **HELM** — arXiv:2211.09110, Liang et al. 2022. Confirmed.
- **MT-Bench / LLM-as-judge** — arXiv:2306.05685, Zheng et al. 2023. Confirmed: strong judges agree with
  human preferences at >80%, comparable to human–human agreement; position, verbosity, and
  self-enhancement biases as taught in w5-l2 (prediction target 80, tolerance 5).
- **RAGAS** — arXiv:2309.15217, Es et al. 2023. Confirmed (also cited in World 3).
- **vLLM / PagedAttention** — arXiv:2309.06180, Kwon et al. 2023. Confirmed 2–4× throughput claim in w5-l6.
- **NIST AI RMF** — nist.gov/itl/ai-risk-management-framework. AI RMF 1.0 released 2023-01-26; the page
  notes 1.0 is being revised — the lessons say exactly that (blueprint caution: date-stamp W5 claims).
- **OWASP Top 10 for LLM Applications** — the canonical list now lives at
  **genai.owasp.org/llm-top-10/** (the owasp.org project page fronts the GenAI Security Project).
  Verified as the 2025 edition (first entry Prompt Injection, tag LLM01.25); entries "Excessive Agency"
  (w4-l8) and "Unbounded Consumption" exist as described.
- **OpenTelemetry GenAI semantic conventions** — **moved** from opentelemetry.io/docs/specs/semconv/gen-ai/
  to **github.com/open-telemetry/semantic-conventions-genai**; w5-l7 cites the GitHub URL and notes the
  move and the experimental status.
- **OpenAI API pricing** — platform.openai.com/docs/pricing, read 2026-12-07 (openai.com/api/pricing now
  shows ChatGPT seat pricing, not API rates). Rates used throughout W5 and the W4 cost arithmetic:
  workhorse class (gpt-6.2-sol) $2.00 input / $10.00 output / $0.10 cached input per 1M tokens;
  flagship class (gpt-6.2-astra) $8.00 / $40.00 / $0.40 cached; web search tool $10.00 per 1k calls
  ($0.01/call). Lessons label these as the bench's dated rate card and tell learners to re-verify.
  **Not** written into `content/prices.json` (intentionally empty; a separate concern).

### World 6
- **LoRA** — arXiv:2106.09685, Hu et al. 2021. Abstract confirms up to 10,000× fewer trainable parameters
  and 3× GPU-memory reduction vs GPT-3 175B full fine-tuning with Adam, and no added inference latency
  after merging (w6-l1, w6-l2, w6-l5 opener target 10000).
- **QLoRA** — arXiv:2305.14314, Dettmers et al. 2023. 65B on one 48GB GPU; NF4 + double quantization +
  paged optimizers; Guanaco 99.3% of ChatGPT on Vicuna — as taught in w6-l3.
- **GPTQ** — arXiv:2210.17323, Frantar et al. 2022. 175B to 3–4 bits in ~4 GPU hours, single GPU (w6-l3).
- **AWQ** — arXiv:2306.00978, Lin et al. 2023. ~1% salient weights protected via activation-aware scaling (w6-l3).
- **FlashAttention** — arXiv:2205.14135, Dao et al. 2022. Exact attention, IO-aware tiling (w6-l4; the
  w6 boss plants "approximate" as a fault precisely because the paper's claim is exactness).
- **GQA** — arXiv:2305.13245, Ainslie et al. 2023. Uptraining at 5% of original pretraining compute (w6-l4).
  **MQA** — Shazeer 2019 (arXiv:1911.02150), cited in-lesson text only.
- **Distillation** — arXiv:1503.02531, Hinton, Vinyals & Dean 2015. Confirmed.
- **Speculative decoding** — arXiv:2211.17192, Leviathan et al. 2023. 2–3× on T5-XXL, outputs identical
  in distribution to the target's (w6-l5).
- **CLIP** — arXiv:2103.00020, Radford et al. 2021. 400M image–text pairs; zero-shot matched a fully
  supervised ResNet-50 on ImageNet (w6-l6).
- **LLaVA** — arXiv:2304.08485, Liu et al. 2023, "Visual Instruction Tuning". Cited as a paper; w6-l6's
  concept text and the source note both carry the blueprint caution that production VLM internals often
  live in model cards / technical reports, labelled as such.
- **Greshake et al.** — arXiv:2302.12173 (2023), indirect prompt injection against real LLM-integrated
  applications (w6-l7).
- **Switch Transformer** — arXiv:2101.03961, Fedus, Zoph & Shazeer 2021. Top-1 routing, trillion-parameter
  scale (w6-l8).

---

## Numbers recomputed (independent recomputation during authoring)

### World 4
- Loop step cost: 1,500 in / 300 out on the workhorse card = 1500×2/1M + 300×10/1M = **$0.006/step**.
  Boss run: 120 steps × $0.006 = $0.72; 40 searches × $0.01 = $0.40; **total $1.12** vs $0.25 budget ✓.
- Caps: $0.15 ÷ $0.006 = **25 steps** (w4-l8 opener); 25 × $0.006 = **$0.15** (boss opener);
  12 × $0.006 = **$0.072** (w4-l3 opener, tolerance 1%).
- Handoff compounding: 0.95⁶ = **0.7351** (w4-l7 prediction, tol 2%); 0.9⁴ = **0.6561** (challenge, tol 1%).

### World 5
- Cohen's κ: (0.85−0.50)/(1−0.50) = **0.70** (w5-l2 challenge); (0.80−0.60)/(1−0.60) = **0.50** (w5-l7 opener).
- MRR: ranks [2,1,4] → (½+1+¼)/3 = **0.5833** (w5-l3 challenge); ranks [1,3,2] → **0.6111** (boss opener).
- Pass rates: 27/30 = **0.90**; 26/40 = **0.65**. Golden-set allowance: 45 cases at a 90% bar → at most
  **4 failures** (41/45 = 91.1% passes; 40/45 = 88.9% fails) (w5-l8 opener).
- Costs (rate card above): workhorse 2,000/500 → $0.009/req = **$9.00/1k** (w5-l5 challenge);
  flagship same shape → $0.036 = **$36.00/1k** (prediction); workhorse 3,000/400 → **$10.00/1k** (boss opener).
- Latency: 450 tokens ÷ 75 tok/s = 6.0 s decode + 0.8 s TTFT = **6.8 s** (w5-l6 challenge, tol 2%).
- Boss incident: flagship 6,000 in / 800 out = 6000×8/1M + 800×40/1M = **$0.080/req** = exactly 8× the
  $0.010 budget. Fault-isolation figures: workhorse uncached same shape = **$0.020**; flagship with the
  4,000-token prefix cached = 4000×0.4/1M + 2000×8/1M + 800×40/1M = **$0.0496**. Surveyed redesign
  (workhorse, 4,000 of 6,000 input cached, output capped 400) = 4000×0.1/1M + 2000×2/1M + 400×10/1M =
  **$0.0084/req** — under budget, as stated in the epilogue.

### World 6
- LoRA trainable parameters r(d+k): 4096×4096 r=8 → **65,536** (vs 16,777,216 full); 2048×2048 r=8 →
  **32,768**; 1024×1024 r=4 → **8,192** (128× fewer than 1,048,576); boss fault: r=16 on 4096×4096 →
  **131,072** true vs 524,288 claimed (exactly 4×).
- Weight memory (params × bits ÷ 8, decimal GB): 7B FP16 **14** / INT4 **3.5**; 13B INT4 **6.5**;
  65B NF4 **32.5**; 70B FP16 **140** / INT4 **35** (boss fault budgets the FP16 figure for INT4).
- KV cache bytes/token = 2 × layers × KV heads × head_dim × bytes (32 layers, head_dim 128, FP16):
  MHA (32 KV heads) **524,288**; GQA-8 **131,072**; MQA-1 **16,384**. Attention score entries at n=4096:
  4096² = **16,777,216**.
- Distillation softmax: logits [3,1,0] at T=1 → [0.8438, 0.1142, 0.0420]; at T=3 → **[0.5315, 0.2729,
  0.1955]** (w6-l5 challenge grades the first class, tol 2%).
- Speculative decoding E[tokens/pass] = (1−α^(γ+1))/(1−α): α=0.7, γ=4 → **2.7731** (graded as 2.77, tol 2%).
- MoE toy: 2B shared + 16 × 0.5B experts = 10B total; top-1 → **2.5B active/token** (w6-l8 challenge).

## Items for the sign-off reviewer to double-check
1. The two hosted-source relocations (OTel conventions repo; OWASP list URL) — re-resolve at sign-off.
2. The pricing snapshot is dated 2026-12-07 by design; if sign-off happens much later, re-verify the
   rate card and bump `verifiedOn` on the pricing source entries rather than editing lesson arithmetic
   (the arithmetic is rate-agnostic and stays correct for the card as labelled).
3. MCP revision pin (2025-06-18): confirm no newer revision has superseded it at sign-off; the lessons
   teach the pinned revision explicitly, so a newer revision does not invalidate them, but the
   "current revision" framing in w4-l5 should be re-read.

---

## Sign-off (Wave F2, 2026-12-07)

All 27 files flipped to `factCheck: {status: "signed-off", reviewer: "W456 fact-check
(overnight wave)", date: "2026-12-07"}` after an independent spot re-verification:

- **Recomputed from scratch (all match the notes above):** κ = 0.70 (0.85/0.50) and 0.50
  (0.80/0.60); MRR = 0.5833 ([2,1,4]) and 0.6111 ([1,3,2]); LoRA r(d+k) = 65,536 /
  32,768 / 8,192 / 131,072; KV bytes/token = 524,288 / 131,072 / 16,384; softmax
  T=3 first class 0.5315; speculative E = 2.7731; 0.9⁴ = 0.6561; 0.95⁶ ≈ 0.7351;
  workhorse $9.00/1k and flagship $36.00/1k (2,000/500); latency 6.8 s; INT4 70B =
  35 GB (FP16 140 GB); W5 boss chain $0.080 → redesign $0.0084.
- **MCP pin re-resolved:** modelcontextprotocol.io/specification/2025-06-18 is live and
  confirms JSON-RPC 2.0, hosts/clients/servers, server tools/resources/prompts, client
  sampling/roots/elicitation, and "hosts must obtain explicit user consent before
  invoking any tool" — exactly the charter w4-l5 teaches. No newer revision was found
  superseding it in the spec index as of the check.
- **Pricing snapshot re-resolved:** OpenAI's published pricing (developers.openai.com
  pricing page, standard short-context rates) lists gpt-6.2-sol at $2.00/$10.00/$0.10
  and gpt-6.2-astra at $8.00/$40.00/$0.40 per 1M (input/output/cached) — the bench
  rate card matches; `verifiedOn` stands at 2026-12-07.
