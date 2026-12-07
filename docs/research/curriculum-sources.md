# GenAI Quest — Curriculum Primary Sources & Level Outlines

Researcher 3 — Curriculum primary sources. Date: 2026-12-06.
Rule: lessons cite primary sources only (original paper, official provider / project docs, official course). Blog posts are never a citation. arXiv IDs below were verified against arXiv / publisher records on 2026-12-06 unless marked **UNCONFIRMED** — re-check UNCONFIRMED items before publishing a lesson that uses them.

How to use: each level = 3–5 min lesson + lab + challenge + “Go deeper” (1–2 sources from that world’s list). Claims listed per level are the ones the fact-checker must verify verbatim.

---

## World 1 — Foundations: LLMs, Tokens, Context, Sampling

**Levels**

1. **What a Language Model Actually Is** — Objective: Explain an LLM as a next-token probability model trained on text, not a database or search engine. *Claims: autoregressive prediction `P(x_t | x_<t)`; training ≠ memorising a lookup table; parameters encode statistical patterns.*
2. **Tokens & Tokenizers (BPE)** — Objective: Split text with a real BPE tokenizer and predict token counts/cost. *Claims: tokens ≠ words/characters; ~1 token ≈ 4 chars / 0.75 words is an English heuristic for OpenAI tokenizers only, not a law; subword merges are learned from data; code, emoji, and non-English text tokenize less efficiently.*
3. **Embeddings Inside the Model & Positional Information** — Objective: Describe token + position → vector, and why order needs explicit encoding. *Claims: original Transformer used sinusoidal positional encoding; many modern models use RoPE or ALiBi — do not present sinusoids as universal.*
4. **The Transformer Block, Gently** — Objective: Trace one block: self-attention, MLP, residual, layer norm. *Claims: scaled dot-product attention `softmax(QKᵀ/√d_k)V`; multi-head = parallel heads in different projected subspaces; decoder models use causal (masked) attention.*
5. **Context Windows & Memory** — Objective: Use a context window as a finite working set and predict “lost in the middle” failures. *Claims: window size is in tokens, includes prompt + output; larger window ≠ uniform recall — U-shaped position bias (Liu et al. 2023); KV cache is inference memory, not long-term memory.*
6. **Sampling: Temperature, Top-k, Top-p** — Objective: Choose decoding settings for a task and justify them. *Claims: temperature divides logits before softmax; T→0 approaches greedy/argmax, it does not guarantee determinism on served APIs; top-p (nucleus) keeps smallest set with cumulative p; top-k is a fixed count — they are different mechanisms.*
7. **Pretraining, Fine-tuning, RLHF — The Three Stages** — Objective: Order the training pipeline and say what each stage changes. *Claims: pretraining = next-token on large corpora; SFT on demonstrations; RLHF in InstructGPT = SFT → reward model → PPO; scale alone did not make GPT-3 follow intent (Ouyang et al. 2022).*
8. **Scaling Laws & Why Bigger Helped — Then Plateaued in Value** — Objective: Read a log-log loss curve and explain compute-optimal training. *Claims: Kaplan et al. 2020 power laws; Chinchilla (Hoffmann et al. 2022) found params and tokens should scale roughly together, ~20 tokens/parameter for its regime — a fitted result, not a universal constant; modern models often over-train past Chinchilla for cheaper inference.*

**Boss challenge:** *The Broken Chatbot Budget* — Given a transcript, tokenizer counts, and sampling settings for a flaky support bot, diagnose three faults (context overflow, T too high for factual answers, prompt priced in characters not tokens), fix settings, and stay under a token budget.

**Primary sources**
- Vaswani et al. (2017). *Attention Is All You Need.* NeurIPS. arXiv:1706.03762 — https://arxiv.org/abs/1706.03762
- Brown et al. (2020). *Language Models are Few-Shot Learners* (GPT-3). NeurIPS. arXiv:2005.14165 — https://arxiv.org/abs/2005.14165
- Ouyang et al. (2022). *Training Language Models to Follow Instructions with Human Feedback* (InstructGPT). NeurIPS. arXiv:2203.02155 — https://arxiv.org/abs/2203.02155
- Liu et al. (2023). *Lost in the Middle: How Language Models Use Long Contexts.* TACL. arXiv:2307.03172 — https://arxiv.org/abs/2307.03172
- Kaplan et al. (2020). *Scaling Laws for Neural Language Models.* arXiv:2001.08361 — https://arxiv.org/abs/2001.08361 ; Hoffmann et al. (2022). *Training Compute-Optimal Large Language Models* (Chinchilla). arXiv:2203.15556 — https://arxiv.org/abs/2203.15556
- OpenAI Tokenizer / API docs (official) — https://platform.openai.com/tokenizer and Hugging Face Tokenizers docs — https://huggingface.co/docs/tokenizers ; Sennrich et al. (2016). *Neural Machine Translation of Rare Words with Subword Units* (BPE). ACL. arXiv:1508.07909 — https://arxiv.org/abs/1508.07909

---

## World 2 — Prompting: Structure, Few-Shot, Reasoning, Structured Output

**Levels**

1. **Anatomy of a Prompt** — Objective: Separate system/developer/user/tool messages and instructions from data. *Claims: role hierarchy and instruction precedence are provider-specific conventions, not a security boundary; delimiters help parsing, they do not guarantee obedience.*
2. **Zero-, One-, Few-Shot & In-Context Learning** — Objective: Add exemplars that change behaviour without any weight update. *Claims: few-shot in GPT-3 paper = examples in context, no gradient updates; exemplar order, format consistency, and label distribution measurably affect results.*
3. **Instruction Design: Specificity, Constraints, Negative Instructions** — Objective: Rewrite a vague prompt into a testable specification. *Claims: “do not X” is weaker than a positive target format + an example; no prompt wording guarantees compliance — verify output.*
4. **Chain-of-Thought & Zero-Shot CoT** — Objective: Elicit intermediate steps and check them, not just the answer. *Claims: Wei et al. 2022 — CoT exemplars improved arithmetic/commonsense/symbolic tasks, gains emerged mainly at ~100B scale in that study; CoT text is generated text, not a faithful trace of internal computation.*
5. **Self-Consistency, Decomposition & Tree-of-Thoughts** — Objective: Sample multiple reasoning paths / decompose a problem and aggregate. *Claims: self-consistency (Wang et al. 2022) marginalises over sampled paths by majority vote on the final answer; ToT (Yao et al. 2023) adds explicit search + self-evaluation — cost grows with branches.*
6. **Structured Output: JSON Mode, Schemas, Function-Shaped Replies** — Objective: Constrain output to a JSON Schema and handle validation failure. *Claims: JSON mode ≠ schema adherence unless the provider says schema/grammar-constrained decoding is used; always validate client-side and retry/repair.*
7. **Prompt Chaining & Programmatic Prompting (DSPy idea)** — Objective: Split one mega-prompt into chained, individually testable steps. *Claims: chaining trades latency/cost for debuggability; DSPy frames prompts as optimisable program modules, not magic strings.*
8. **Evaluating Prompts Like Experiments** — Objective: Run a prompt A/B on a fixed test set with a scoring rubric. *Claims: change one variable at a time; report n, variance, and failure examples — a single anecdote is not an improvement.*

**Boss challenge:** *Rescue the Invoice Extractor* — A prompt returns free-text, missing fields, and arithmetic errors. Learner must add few-shot exemplars, a schema, decomposition for totals, and a validation loop to pass a hidden test set.

**Primary sources**
- Brown et al. (2020). GPT-3 / few-shot. arXiv:2005.14165 — https://arxiv.org/abs/2005.14165
- Wei et al. (2022). *Chain-of-Thought Prompting Elicits Reasoning in Large Language Models.* NeurIPS. arXiv:2201.11903 — https://arxiv.org/abs/2201.11903
- Kojima et al. (2022). *Large Language Models are Zero-Shot Reasoners* (“let’s think step by step”). NeurIPS. arXiv:2205.11916 — https://arxiv.org/abs/2205.11916
- Wang et al. (2022). *Self-Consistency Improves Chain of Thought in Language Models.* ICLR 2023. arXiv:2203.11171 — https://arxiv.org/abs/2203.11171
- Yao et al. (2023). *Tree of Thoughts: Deliberate Problem Solving with Large Language Models.* NeurIPS. arXiv:2305.10601 — https://arxiv.org/abs/2305.10601
- Anthropic Prompt Engineering docs (official) — https://docs.anthropic.com/en/docs/build-with-claude/prompt-engineering/overview ; OpenAI Prompt Engineering / Structured Outputs docs (official) — https://platform.openai.com/docs/guides/structured-outputs ; Khattab et al. (2023). *DSPy.* arXiv:2310.03714 — https://arxiv.org/abs/2310.03714

---

## World 3 — Embeddings & RAG: Vectors, Chunking, Retrieval, Reranking, Grounding

**Levels**

1. **What an Embedding Is** — Objective: Map text to a dense vector and compute cosine similarity by hand on a toy example. *Claims: cosine similarity ∈ [−1,1], measures direction not magnitude; similarity ≠ relevance, entailment, or truth; embedding models differ — vectors from different models are not comparable / cannot be mixed in one index.*
2. **Semantic Search vs Keyword Search (BM25)** — Objective: Predict where dense, sparse, and hybrid search each win. *Claims: BM25 excels on exact terms, IDs, rare names; dense excels on paraphrase; hybrid is an engineering combination, not a paper result.*
3. **Sentence Embeddings & How They’re Trained** — Objective: Explain SBERT’s siamese training and contrastive objectives at a high level. *Claims: SBERT (Reimers & Gurevych 2019) made BERT sentence vectors usable with cosine similarity and cut pair-scoring from ~65h to seconds for 10k sentences in its benchmark; raw averaged BERT embeddings perform poorly on STS.*
4. **Chunking: Size, Overlap, Structure** — Objective: Chunk a document three ways and measure retrieval hit rate. *Claims: there is no universal “best 500-token chunk” — optimum depends on corpus, query type, and embedding model; overlap duplicates content and cost; splitting mid-table/code/procedure destroys meaning.*
5. **Indexing & ANN Search** — Objective: Explain exact vs approximate nearest neighbours and recall/latency trade-off. *Claims: HNSW / IVF are approximate — they can miss true neighbours; recall@k must be measured, dimension and distance metric must match the embedding model.*
6. **The RAG Pipeline End-to-End** — Objective: Diagram retrieve → augment → generate with parametric vs non-parametric memory. *Claims: Lewis et al. 2020 RAG = pretrained seq2seq generator + dense Wikipedia index via DPR, trained end-to-end (RAG-Sequence vs RAG-Token); most modern “RAG” is retrieve-and-prompt with a frozen LLM — same idea, different training, do not conflate them.*
7. **Reranking, HyDE & Query Rewriting** — Objective: Add a cross-encoder reranker and show precision@k change. *Claims: bi-encoder retrieves fast/coarse, cross-encoder scores query+doc jointly, slower and more accurate; ColBERT (2020) is late interaction, neither pure bi- nor cross-encoder; HyDE generates a hypothetical answer to embed — helps some corpora, can hurt others.*
8. **Grounding, Citations & Faithfulness** — Objective: Force answers to cite retrieved spans and abstain when evidence is absent. *Claims: RAG reduces but does not eliminate hallucination; a citation is only valid if the cited span entails the claim; “not in the documents” must be an allowed answer.*

**Boss challenge:** *Fix This Failing RAG Pipeline* — Provided pipeline has wrong embedding model in index, 4,000-token chunks, no reranker, and answers without sources. Diagnose from metrics (recall, faithfulness), fix each stage, beat a baseline eval set.

**Primary sources**
- Lewis et al. (2020). *Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks.* NeurIPS. arXiv:2005.11401 — https://arxiv.org/abs/2005.11401
- Karpukhin et al. (2020). *Dense Passage Retrieval for Open-Domain Question Answering* (DPR). EMNLP. arXiv:2004.04906 — https://arxiv.org/abs/2004.04906
- Reimers & Gurevych (2019). *Sentence-BERT.* EMNLP-IJCNLP. arXiv:1908.10084 — https://arxiv.org/abs/1908.10084
- Khattab & Zaharia (2020). *ColBERT: Efficient and Effective Passage Search via Contextualized Late Interaction over BERT.* SIGIR. arXiv:2004.12832 — https://arxiv.org/abs/2004.12832
- Es et al. (2023). *RAGAS: Automated Evaluation of Retrieval Augmented Generation.* arXiv:2309.15217 — https://arxiv.org/abs/2309.15217
- Gao et al. (2022). *Precise Zero-Shot Dense Retrieval without Relevance Labels* (HyDE). ACL 2023. arXiv:2212.10496 — https://arxiv.org/abs/2212.10496 **UNCONFIRMED — verify before use**

---

## World 4 — Agents & Tools: Function Calling, MCP, Planning, Memory, Multi-Agent

**Levels**

1. **From Chatbot to Agent: The Loop** — Objective: Implement observe → think → act → observe with a stop condition. *Claims: an agent is an LLM in a control loop with tools/environment, not a new model type; unbounded loops need max steps, timeouts, and budgets.*
2. **Function / Tool Calling** — Objective: Define a tool with a JSON Schema, parse a model’s tool call, execute, return result. *Claims: the model emits a structured request — it does not execute code itself; the host application executes and is responsible for validation, auth, and side effects; arguments are untrusted input.*
3. **ReAct: Reasoning + Acting** — Objective: Trace a ReAct trajectory and label Thought/Action/Observation. *Claims: Yao et al. 2022/ICLR 2023, few-shot prompted, interleaving reduced hallucination on HotpotQA/FEVER vs CoT-only in that study by grounding in a Wikipedia API.*
4. **Planning: Decomposition, Replanning, Reflexion** — Objective: Plan, fail, verbally reflect, and retry without weight updates. *Claims: Reflexion (Shinn et al. 2023) stores verbal feedback in episodic memory for the next trial — it is not fine-tuning; plans are hypotheses, replan on observation mismatch.*
5. **MCP: Hosts, Clients, Servers** — Objective: Connect an MCP server, list its tools/resources/prompts, and call one tool. *Claims: MCP is an open protocol (Anthropic, Nov 2024), JSON-RPC 2.0, host/client/server roles, transports stdio + Streamable HTTP (spec revisions are dated — cite the revision you teach, e.g. 2025-03-26 / 2025-06-18; later revisions exist, re-check current spec); MCP standardises connection, it does not make a server trustworthy.*
6. **Memory: Short-Term, Long-Term, Episodic** — Objective: Choose what to store, retrieve, summarise, or forget across sessions. *Claims: context = short-term; external store + retrieval = long-term pattern (cf. Generative Agents, Park et al. 2023: memory stream + reflection + planning); summarisation is lossy and can silently drop facts.*
7. **Multi-Agent Systems & Their Failure Modes** — Objective: Split a task across specialised agents with a handoff protocol. *Claims: multi-agent adds coordination cost, error compounding, and debugging difficulty; frameworks (AutoGen, CrewAI, LangGraph) are conventions, not standards — a single agent with good tools often wins; cite framework docs as docs, not evidence of superiority.*
8. **Human-in-the-Loop, Permissions & Sandboxing** — Objective: Gate irreversible actions behind approval and least-privilege tools. *Claims: read vs write tools must be separated; confirm before payment/deletion/sending; sandbox execution of model-written code.*

**Boss challenge:** *The Runaway Research Agent* — Agent loops, calls a paid tool 40×, and emails an unapproved draft. Learner adds step/cost caps, tool allow-list, approval gate, and a ReAct trace audit to pass the scenario safely.

**Primary sources**
- Yao et al. (2022). *ReAct: Synergizing Reasoning and Acting in Language Models.* ICLR 2023. arXiv:2210.03629 — https://arxiv.org/abs/2210.03629
- Schick et al. (2023). *Toolformer: Language Models Can Teach Themselves to Use Tools.* NeurIPS. arXiv:2302.04761 — https://arxiv.org/abs/2302.04761
- Shinn et al. (2023). *Reflexion: Language Agents with Verbal Reinforcement Learning.* NeurIPS. arXiv:2303.11366 — https://arxiv.org/abs/2303.11366
- Park et al. (2023). *Generative Agents: Interactive Simulacra of Human Behavior.* UIST. arXiv:2304.03442 — https://arxiv.org/abs/2304.03442
- Model Context Protocol Specification (official, dated revision) — https://modelcontextprotocol.io/specification/2025-06-18 ; Anthropic, *Introducing the Model Context Protocol* (2024, official) — https://www.anthropic.com/news/model-context-protocol
- OpenAI Function Calling guide (official) — https://platform.openai.com/docs/guides/function-calling ; Anthropic Tool Use docs (official) — https://docs.anthropic.com/en/docs/build-with-claude/tool-use/overview ; Wu et al. (2023). *AutoGen.* arXiv:2308.08155 — https://arxiv.org/abs/2308.08155 **UNCONFIRMED — verify before use**

---

## World 5 — Building for Production: Evals, Guardrails, Cost, Latency, Observability

**Levels**

1. **Evals First: Golden Sets & Metrics** — Objective: Build a 30-case golden set with pass criteria before changing a prompt/model. *Claims: accuracy on a benchmark ≠ product quality; eval sets must be versioned, decontaminated, and include adversarial + edge cases.*
2. **LLM-as-Judge — Uses & Biases** — Objective: Calibrate a judge against human labels and report agreement. *Claims: judges show position, verbosity, and self-preference bias (Zheng et al. 2023, MT-Bench); a judge is a model, not ground truth — report human agreement (e.g. Cohen’s κ).*
3. **RAG & Agent Evals** — Objective: Score retrieval (recall@k, MRR) separately from generation (faithfulness, relevance). *Claims: RAGAS metrics are reference-free proxies computed by models/embeddings — useful for regression, not proof of correctness.*
4. **Guardrails & Content Safety** — Objective: Layer input, output, and tool guardrails and test bypasses. *Claims: guardrails are probabilistic filters, not guarantees; defence-in-depth (policy + classifier + constrained output + human review) — never claim “jailbreak-proof.”*
5. **Cost Engineering** — Objective: Price a feature per 1k requests from token counts. *Claims: cost = input + output tokens (output usually priced higher, provider-specific), plus retrieval/embedding/tool calls; caching, smaller models for routing, and output-length caps are the main levers; always quote prices with provider + date — prices go stale fast.*
6. **Latency: TTFT, Throughput, Streaming** — Objective: Profile where time goes and pick an optimisation. *Claims: time-to-first-token ≠ total latency; prefill is compute-bound on prompt length, decode is memory-bandwidth-bound per token (general systems claim — verify per provider); streaming improves perceived latency, not total time.*
7. **Observability: Traces, Logs, Feedback Loops** — Objective: Instrument a chain/agent with traces and turn thumbs-down cases into eval cases. *Claims: log prompts, model/version, tokens, latency, tool calls (with PII redaction); without versioning you cannot attribute a regression.*
8. **Reliability: Retries, Fallbacks, Model Routing, Incident Response** — Objective: Design fallback to a second model/provider and a kill switch. *Claims: retry only idempotent / safe calls; exponential backoff on 429/5xx per provider docs; provider model names/versions change behaviour — pin and re-eval on upgrade.*

**Boss challenge:** *Ship It Under Budget* — A demo works but costs 8× budget, p95 latency 14s, and evals dropped after a model swap. Learner must triage traces, add caching + routing, restore eval score, and present a cost/latency/quality trade-off table.

**Primary sources**
- Zheng et al. (2023). *Judging LLM-as-a-Judge with MT-Bench and Chatbot Arena.* NeurIPS Datasets & Benchmarks. arXiv:2306.05685 — https://arxiv.org/abs/2306.05685
- Es et al. (2023). *RAGAS.* arXiv:2309.15217 — https://arxiv.org/abs/2309.15217
- Liang et al. (2022). *Holistic Evaluation of Language Models* (HELM). arXiv:2211.09110 — https://arxiv.org/abs/2211.09110
- Kwon et al. (2023). *Efficient Memory Management for Large Language Model Serving with PagedAttention* (vLLM). SOSP. arXiv:2309.06180 — https://arxiv.org/abs/2309.06180
- OWASP Top 10 for LLM Applications (official, versioned — cite version/year) — https://owasp.org/www-project-top-10-for-large-language-model-applications/ ; NIST AI Risk Management Framework 1.0 (2023, official) — https://www.nist.gov/itl/ai-risk-management-framework
- Provider pricing / rate-limit / caching docs (official, date-stamped in lesson): OpenAI — https://platform.openai.com/docs ; Anthropic — https://docs.anthropic.com ; OpenTelemetry GenAI semantic conventions (official) — https://opentelemetry.io/docs/specs/semconv/gen-ai/ **UNCONFIRMED URL — verify before use**

---

## World 6 — Advanced: Fine-Tuning, Quantization, Attention Internals, Distillation, Multimodal, Injection Defense

**Levels**

1. **Fine-Tuning vs Prompting vs RAG: Decision Framework** — Objective: Choose the cheapest method that changes the right thing. *Claims: prompting changes instructions, RAG changes available knowledge, fine-tuning changes behaviour/style/format reliability — fine-tuning does not reliably inject new factual knowledge and can increase confident error; SFT data quality > quantity claims need eval evidence.*
2. **LoRA & PEFT In Depth** — Objective: Compute trainable parameters for rank r and explain merging. *Claims: Hu et al. 2021 — freeze W₀, learn ΔW = BA, r ≪ min(d,k); GPT-3 example: up to 10,000× fewer trainable params, ~3× less GPU memory vs full FT with Adam, no added inference latency after merging (paper’s setting, not a guarantee for every task).*
3. **Quantization: GPTQ, AWQ, NF4 / QLoRA** — Objective: Calculate memory for FP16 / INT8 / INT4 and predict quality risk. *Claims: 7B params ≈ 14 GB in FP16 for weights alone (2 bytes/param) before KV cache/activations; QLoRA (Dettmers et al. 2023) backprops through a frozen 4-bit NF4 base into LoRA adapters, fine-tuned 65B on one 48 GB GPU in the paper; lower bits ≠ free — perplexity/quality must be measured per model/task.*
4. **Attention Internals: MHA, MQA, GQA, FlashAttention, RoPE** — Objective: Derive why KV cache shrinks with MQA/GQA and why FlashAttention is exact. *Claims: standard attention is O(n²) time/memory in sequence length; FlashAttention (Dao et al. 2022) is an IO-aware exact algorithm using tiling + online softmax, linear memory in n — it is not an approximation; MQA shares one KV head, GQA shares per group (Shazeer 2019; Ainslie et al. 2023).*
5. **Knowledge Distillation & Speculative Decoding** — Objective: Train a student on a teacher’s softened distribution and explain draft-verify decoding. *Claims: Hinton et al. 2015 — temperature-softened targets carry “dark knowledge” about class relations; speculative decoding (Leviathan et al. 2023) preserves the target model’s distribution when verification is exact — speed gain depends on draft acceptance rate.*
6. **Multimodal Models: Vision-Language & Audio** — Objective: Explain how CLIP-style contrastive alignment and VLM adapters connect encoders to an LLM. *Claims: CLIP (Radford et al. 2021) trained image/text encoders contrastively on 400M web pairs in that paper, enabling zero-shot classification by prompt — zero-shot ≠ no training data; a VLM “seeing” an image is encoding patches to tokens, not human vision.*
7. **Prompt-Injection Defense (Direct & Indirect)** — Objective: Attack a tool-using RAG agent with indirect injection, then defend it. *Claims: Greshake et al. 2023 showed indirect injection via retrieved content can compromise real LLM apps; there is currently no complete, provable defence — mitigations (least privilege, data/instruction separation, allow-lists, human approval, output filtering) reduce risk, spotlighting/delimiters alone do not solve it.*
8. **Architecture Trade-Offs & What’s Next** — Objective: Defend a model/system choice (dense vs MoE, open vs hosted, small vs large) with numbers. *Claims: MoE activates a subset of parameters per token (e.g. Switch Transformer, Fedus et al. 2021) — total params ≠ active params/FLOPs per token; open-weight ≠ open-source training data/code in many releases — check the licence and model card.*

**Boss challenge:** *The Expert Review* — Given a production design doc with five planted errors (LoRA rank math, INT4 memory, “FlashAttention is approximate”, “fine-tune to add facts”, “delimiters stop injection”), find, cite, and correct all five, then propose a cheaper architecture meeting the same eval bar.

**Primary sources**
- Hu et al. (2021). *LoRA: Low-Rank Adaptation of Large Language Models.* ICLR 2022. arXiv:2106.09685 — https://arxiv.org/abs/2106.09685
- Dettmers et al. (2023). *QLoRA: Efficient Finetuning of Quantized LLMs.* NeurIPS. arXiv:2305.14314 — https://arxiv.org/abs/2305.14314 ; Frantar et al. (2022). *GPTQ.* ICLR 2023. arXiv:2210.17323 — https://arxiv.org/abs/2210.17323
- Dao et al. (2022). *FlashAttention: Fast and Memory-Efficient Exact Attention with IO-Awareness.* NeurIPS. arXiv:2205.14135 — https://arxiv.org/abs/2205.14135
- Hinton, Vinyals & Dean (2015). *Distilling the Knowledge in a Neural Network.* arXiv:1503.02531 — https://arxiv.org/abs/1503.02531
- Radford et al. (2021). *Learning Transferable Visual Models From Natural Language Supervision* (CLIP). ICML. arXiv:2103.00020 — https://arxiv.org/abs/2103.00020
- Greshake et al. (2023). *Not What You’ve Signed Up For: Compromising Real-World LLM-Integrated Applications with Indirect Prompt Injection.* AISec. arXiv:2302.12173 — https://arxiv.org/abs/2302.12173 ; OWASP LLM Top 10 (official) — https://owasp.org/www-project-top-10-for-large-language-model-applications/

---

## Fact-Check Watchlist — Claims Beginner Sites Often Get Wrong

1. **“1 token = 1 word” / “750 words = 1,000 tokens always.”** Heuristic for English on some tokenizers only; varies by language, code, model.
2. **“Temperature 0 = deterministic.”** Greedy-leaning, but served systems can still vary (batching, floating point, MoE routing, provider updates).
3. **“The model searches the internet / its memory like a database.”** Base generation is parametric; browsing/RAG are added tools.
4. **“CoT shows how the model really thinks.”** CoT is generated text; faithfulness is an open research problem — do not teach it as an internal trace.
5. **“Bigger context window = it reads the whole document equally well.”** Lost-in-the-middle U-curve contradicts this.
6. **“RAG eliminates hallucination.”** It reduces and grounds; retrieval misses + unfaithful generation remain.
7. **“Cosine similarity 0.9 means the texts mean the same thing.”** Scores are model-relative, uncalibrated; thresholds do not transfer across embedding models.
8. **“Fine-tuning teaches the model new facts.”** Primarily behaviour/format; knowledge injection is unreliable — use RAG for updatable facts.
9. **“LoRA trains the whole model cheaply / LoRA always matches full FT.”** Only adapters train; parity is task/data dependent (paper results are specific settings).
10. **“Quantization has no quality loss.”** Sometimes near-lossless on a benchmark, never a blanket guarantee; measure perplexity + task eval.
11. **“FlashAttention / sparse attention approximates attention.”** FlashAttention is exact; sparse methods are a different family.
12. **“Prompt delimiters / ‘ignore previous instructions’ filters stop injection.”** No complete defence is known; teach defence-in-depth.
13. **“LLM-as-judge / RAGAS score = correctness.”** Model-based proxies with documented biases; calibrate against humans.
14. **“Parameters = intelligence / a 70B MoE uses 70B per token.”** Total vs active parameters differ; capability is not a single number.
15. **“Open weights = open source = free for any commercial use.”** Licences differ (e.g. Llama community licence restrictions); read the model card/licence.
16. **“Emergent abilities appear suddenly at scale X.”** Schaeffer et al. (2023) argue many “emergences” are metric artefacts — teach as contested. arXiv:2304.15004 — https://arxiv.org/abs/2304.15004 **UNCONFIRMED — verify before use**
17. **Stale facts:** model names, context sizes, prices, MCP spec revision, provider features — every such claim in a lesson must carry provider + date and be re-checked at publish time.

## Gaps / Thin Areas

- **World 5 (Production):** few canonical papers — practice is in official provider docs, NIST/OWASP, and OTel conventions, which change often. Lessons must date-stamp every operational claim.
- **MCP (World 4):** protocol is young and revisions are frequent (2024-11 → 2025-03 → 2025-06 → later). Pin the taught revision; do not teach unversioned “MCP facts.”
- **Multimodal (World 6, L6):** beyond CLIP, VLM internals are mostly model cards / tech reports from providers, not peer-reviewed papers — label them as such.
