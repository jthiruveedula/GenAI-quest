# In-Browser Models & Static Architecture — GenAI Quest

**Researcher:** Researcher 4 · **Date:** 2026-12-06 (America/Chicago) · **Scope:** Transformers.js, WebLLM, WebGPU, caching/PWA, GitHub Pages routing, <200 KB initial-JS budget
**Rule used:** official docs/repos/releases as primary evidence; secondary posts only for cross-checks and labelled. Anything not verified there is marked **UNCONFIRMED**.

## TL;DR recommendation

1. **Default to simulation, opt-in to real models.** No lab should require a model download to pass. Ship deterministic simulated paths first; add *one* real model — an embedding model — behind an explicit "Load real model (~23 MB)" button.
2. **Use Transformers.js, not WebLLM, for v1.** It covers embeddings + tokenizers + small generation with a WASM fallback when WebGPU is absent. WebLLM is WebGPU-only, and its smallest useful chat models are ~350–880 MB VRAM — indefensible as a required download for a learning game.
3. **Pin Transformers.js v4, test v3 fallback.** v4 is GA in 2026 (see §1), but its WebGPU path changed completely from v3; keep the WASM path as the correctness baseline.

---

## 1. Transformers.js — v3 vs v4 (2026 state)

| | v3 | v4 |
|---|---|---|
| Status | v3.8.1 docs still live; widely deployed | Preview 9 Feb 2026 (`@next`); **4.0.0 GA release on GitHub**; 4.3.x by Sep–Nov 2026, incl. "WebGPU support for Safari 26+" in 4.3 [1][2] |
| Package | `@huggingface/transformers` (renamed from `@xenova/transformers`) | Same name; monorepo (pnpm workspaces), esbuild build, `transformers.web.js` ~53% smaller per release notes [1] |
| Runtime | ONNX Runtime Web, JSEP WebGPU provider | New native WebGPU runtime rewritten in C++, tested across ~200 architectures; also runs in Node/Bun/Deno [1] |
| Enabling WebGPU | `pipeline(task, model, { device: 'webgpu' })` [3] | Same API |
| Quantisation | `dtype`: `fp32`/`fp16`/`q8`/`q4`/`q4f16` etc., per-module allowed [3] | Same, plus `ModelRegistry.get_available_dtypes()` [1] |
| Tokenizer alone | Bundled in main package | **Split out:** `@huggingface/tokenizers`, **8.8 kB gzipped, zero deps** [1] — ideal for the tokenizer lab |
| Caching / offline | Cache API for models | `ModelRegistry` (`get_pipeline_files`, `get_file_metadata` → pre-flight download size, `is_pipeline_cached`, `clear_pipeline_cache`), `env.useWasmCache` for full offline after first load, `progress_total` events [1] |
| Embedding perf claim | — | ~4× speedup for BERT embeddings via fused `MultiHeadAttention` operator [1] |

**Caveats:** A third-party Mar 2026 evaluation found v4-preview WebGPU broken for some seq2seq/translation pipelines while v3 WASM worked — evidence that per-pipeline WebGPU testing is mandatory, not that v4 is unusable. **UNCONFIRMED** for the embedding pipeline specifically; must be tested on the exact model pinned. Do not upgrade mid-milestone.

Sources: [1] HF Transformers.js 4.0.0 release https://github.com/huggingface/transformers.js/releases/tag/4.0.0 · [2] Releases list (4.3, Safari 26) https://github.com/huggingface/transformers.js/releases · [3] HF WebGPU guide (v3.8.1) https://huggingface.co/docs/transformers.js/v3.8.1/en/guides/webgpu.md and Dtypes guide https://huggingface.co/docs/transformers.js/v3.8.1/en/guides/dtypes.md

## 2. WebLLM (MLC) — why not v1

- Engine: `@mlc-ai/web-llm` (~0.2.82–0.2.85 in 2026 posts; exact current patch **UNCONFIRMED** from official release page in this pass), MLC-compiled models, OpenAI-compatible `chat.completions` API, weights cached in browser Cache API, works offline after download.
- **Hard requirement: WebGPU.** No WASM chat fallback of comparable quality — this excludes every no-WebGPU learner (see §3).
- Prebuilt catalogue: ~163 model builds in secondary 2026 reporting **UNCONFIRMED** against official `prebuiltAppConfig` in this pass — verify programmatically at build time via `webllm.prebuiltAppConfig.model_list`, which exposes `vram_required_MB` per model.
- Sizes (from WebLLM's own `vram_required_MB` values, quoted in secondary sources): SmolLM2-360M q4f16 ≈376 MB VRAM, Llama-3.2-1B q4f16 ≈879 MB, Llama-3.2-3B ≈2.3 GB, Phi-3.5-mini ≈3.7 GB, Llama-3.1-8B ≈5.0 GB. Download ≈ VRAM minus KV/context overhead (Llama-3.2-1B download ~695–700 MB in multiple 2026 reports).
- Verdict: **Phase-2 optional experiment only** — a clearly-labelled, desktop-Chrome-only "try a real 360M–1B model" bonus in World 6, in a Web Worker, never a pass condition, never auto-downloaded.

Sources: WebLLM project https://github.com/mlc-ai/web-llm (verify version/model list there); VRAM table cross-check https://forgepc.co.uk/how-to/how-to-run-llm-in-browser-webllm

## 3. WebGPU support — the gating fact

HF's own v3 guide warned ~70% global support (Oct 2024, caniuse) [3]. By Aug 2026 caniuse-derived reporting puts it at **~84% full + ~1.6–3% partial** — but the platform split matters more than the headline:

| Platform | WebGPU by default |
|---|---|
| Chrome/Edge desktop | 113+ (Win/macOS/ChromeOS); Linux only from 144, Intel Gen12+ first |
| Chrome Android | 121+, Android 12+, only certain GPU vendors (Qualcomm/Arm; others later) |
| Safari | **26 only** — macOS Tahoe 26 / iOS 26 / iPadOS 26 (Sep 2025). OS-gated: iPhone XS/XR and older can never get it; ~79% of iPhones on iOS 26 by Jun 2026 (Apple figure quoted in secondary reporting) |
| Firefox | Windows 141+; Apple-silicon macOS 145/147+; **no Linux, no Android, not in service workers** |

MDN: WebGPU is **Limited availability, secure-context only (HTTPS/localhost)**; `navigator.gpu` may exist while `requestAdapter()` returns `null` (blocklist, no hw accel) — check both. GitHub Pages is HTTPS, so the context requirement is satisfied.

**Design consequence:** ~1 in 6 learners overall, and a much larger share of older-iPhone / Firefox-Linux / low-end Android learners, have no WebGPU. Any lab that *requires* WebGPU fails the "works with no API key, for everyone" brief. WASM fallback + simulation are not nice-to-haves; they are the product.

Sources: MDN GPU https://developer.mozilla.org/en-US/docs/Web/API/GPU · MDN requestAdapter https://developer.mozilla.org/en-US/docs/Web/API/GPU/requestAdapter · caniuse https://caniuse.com/webgpu · platform detail cross-check https://enterno.io/en/s/research-webgpu-adoption-browsers-2026

## 4. Model size table (download, not just VRAM)

| Model / use | Format | Download | RAM/VRAM note | Verdict |
|---|---|---|---|---|
| `@huggingface/tokenizers` (lib only) | JS | **8.8 kB gz** [1] + tokenizer.json per model (GPT-2/BERT ~0.5–2 MB, **UNCONFIRMED** exact) | Negligible | ✅ Ship |
| all-MiniLM-L6-v2, `Xenova/…` q8 ONNX | ONNX | **~23 MB** (23.0 MB file listed; cosine vs fp32 0.977) | 384-dim, 22M params; runs WASM or WebGPU | ✅ The one real model |
| all-MiniLM-L6-v2 fp32 ONNX | ONNX | ~87–90 MB | Same model, no benefit for a lab | ❌ |
| all-MiniLM-L6-v2 vocab-quantised WebGPU variants | ONNX | 28.6–55.7 MB | Higher fidelity (cosine ≥0.998) but larger, v4-specific file naming | Optional later |
| mxbai-embed-xsmall-v1 | ONNX | **UNCONFIRMED** (~30–65 MB range quoted for this class) | HF's own WebGPU embedding example [3] | Alternative; verify via ModelRegistry |
| Qwen2.5-0.5B-Instruct q4 (Transformers.js) | ONNX | **UNCONFIRMED** (~250–400 MB class) | HF dtype docs use it as the q4 WebGPU generation example [3] | ⚠️ Opt-in demo only |
| SmolLM2-360M q4f16 (WebLLM) | MLC | ~230 MB download **UNCONFIRMED**; 376 MB VRAM | Smallest WebLLM chat option | ⚠️ Phase 2 |
| Llama-3.2-1B q4f16 (WebLLM) | MLC | ~695 MB; 879 MB VRAM | Exceeds many mobile GPU limits | ❌ Required path; desktop opt-in only |
| ≥3B models (either engine) | — | 1.5–5 GB | Desktop discrete-GPU territory | ❌ |

Use v4 `ModelRegistry.get_file_metadata()` at runtime to show the *true* size before any download — never hard-code sizes in UI copy.

Attention caveat: stock MiniLM ONNX exports do **not** expose attention weights. A custom export that adds `attentions.0…5` outputs exists (fp32, ~87 MB, for an external visual guide) — too big and too fragile for v1; see lab table.

## 5. Device limits & caching

- **Mobile RAM:** iOS Safari tabs are killed under memory pressure at limits Apple does not publish — **UNCONFIRMED** exact ceiling; treat >1 GB in-tab model+KV as desktop-only. Android low-end: WebGPU adapter may exist with tiny buffer limits; always probe `adapter.limits` and catch OOM, don't assume.
- **Storage quota (MDN Storage quotas, via cross-checks):** Chromium ~60% of *total* disk per origin (best-effort); Firefox smaller of 10% disk / 10 GiB; Safari 17+ ~60% of disk in browser apps, ~15% in embedded WKWebView. All best-effort storage is evictable **all-at-once per origin** under pressure.
- **iOS trap:** Safari ITP deletes script-writable storage (localStorage, IndexedDB, Cache API) after **7 days without interaction** for non-installed sites; Home-Screen-installed PWAs are exempt. Impact on GenAI Quest is severe: *progress/XP in localStorage can vanish for a casual iOS learner in a week.* Mitigations: prompt install, call `navigator.storage.persist()`, and make export/import JSON prominent (already in spec) — export is the real backup, not a feature extra.
- **Model cache ≠ PWA precache.** Transformers.js caches models/WASM in Cache API itself [1]; WebLLM likewise. **Never add model files or HF URLs to the Workbox precache** — precache only the app shell. Runtime-cache nothing from `huggingface.co` in Workbox either; let the library own its cache, surface its progress, and offer "Delete downloaded model" (`ModelRegistry.clear_pipeline_cache`).

Sources: MDN Storage quotas https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria · HF cross-origin cache post https://huggingface.co/blog/cross-origin-storage

## 6. Recommendation per lab

| Lab | Real vs simulated | Why |
|---|---|---|
| **Tokenizer playground** | **REAL (light)** — `@huggingface/tokenizers` 8.8 kB gz + one bundled tokenizer.json; fallback: bundled JS BPE/WordPiece demo tokenizer | Tokenisation is deterministic and cheap; a fake tokenizer teaches wrong splits. Ship GPT-2-style BPE + BERT WordPiece so learners see vocab differences. Works offline, no model, no WebGPU. |
| **Temperature / top-p visualiser** | **SIMULATED (real maths)** — softmax over a fixed, curated logit vector; seeded RNG | The concept *is* the distribution transform. A real model's logits add download + non-determinism and teach nothing extra. Show real formula, renormalisation, and cumulative top-p cut live. Label the logit source honestly. |
| **Embedding similarity map** | **REAL, opt-in + SIMULATED default** — precomputed real MiniLM embeddings for the built-in corpus ship as JSON (KBs); "load real model" enables free-text via MiniLM q8 23 MB, WASM-first, WebGPU if available | This is the one lab where a real model changes what you can do (embed *your* sentence). Precomputed vectors keep the default path instant, offline, and gradeable; PCA/2-D projection done client-side either way. |
| **Chunking & retrieval simulator** | **SIMULATED retrieval over REAL-or-precomputed embeddings** — fixed corpus, cosine search in JS; chunking strategies implemented for real | Chunking/reranking logic is real code; only the embedding source varies. Deterministic corpus = deterministic grader. No generative model needed. |
| **Attention heatmap** | **SIMULATED, honestly labelled** — hand-authored / precomputed attention matrices for 2–3 short sentences, layer/head switcher | Real attentions need a custom ~87 MB fp32 export (§4), and raw attention ≠ explanation anyway. Teach pattern reading (diagonal, [CLS]/[SEP], previous-token heads) on clean matrices; link out to interactive primary-source explainers in "go deeper". Never present simulated weights as a live model's. |
| **Agent-loop stepper** | **SIMULATED** — scripted tool-call traces, step/play, branching on learner choices; optional BYO-key live mode (§8) | Grading, safety, and offline use all require determinism. A live 360M model will fail tool schemas unpredictably — great as a *failure exhibit* in World 4 "go deeper", wrong as the lab. |
| **Prompt-injection attack/defend** | **SIMULATED** — rule-based fake LLM with explicit instruction hierarchy, attack strings scored by deterministic checkers | A real small model is *too* random to grade and too weak to demonstrate defences. Simulation lets you show exactly which defence (delimiters, hierarchy, output filter) blocked what — the actual learning objective. |
| **Cost & latency calculator** | **SIMULATED (arithmetic)** — token count from the real tokenizer (§ row 1) × editable price/throughput table, with "prices change — verify" date stamp | No model involved. Prices must be data files with a `verifiedOn` date, never hard-coded claims; default to relative comparison, not a vendor recommendation. |

## 7. Fallback design (one pattern for every lab)

```
capability probe → tier
  Tier A  WebGPU adapter + shader-f16 + storage OK → real model, device:'webgpu'
  Tier B  No WebGPU → real model, device:'wasm' (embeddings/tokenizer only; slower, same outputs within quantisation tolerance)
  Tier C  Model declined / download fails / OOM / offline-first-visit → simulated/precomputed path
```
Rules: (1) Probe (`navigator.gpu` **and** `await requestAdapter()`) *before* showing a download button. (2) Explicit consent with true size via ModelRegistry; never auto-download >5 MB. (3) Load in a **Web Worker**, dynamic `import()` only on lab entry — keeps Transformers.js + ONNX WASM out of the initial bundle and off the main thread. (4) Every lab is completable and gradeable in Tier C; Tier A/B only change the *source* of numbers, never the pass condition. (5) Catch load failure → Tier C with a one-line reason, no dead end. (6) Cache state shown ("Model cached · 23 MB · Delete").

## 8. BYO-key mode (design constraints)

Memory-only React state/context ref — never `localStorage`/`sessionStorage`/IndexedDB, never in URL, never logged; cleared on tab close and via an explicit "Forget key" button. Calls go **directly from browser to the provider the learner chose** (no proxy exists on Pages); state plainly in UI that the key is visible to that provider only, that CORS may block some providers, and that this mode is ungradeable/non-deterministic so challenges still grade on the simulated path. Do not ship a shared/demo key. **UNCONFIRMED:** which providers allow browser CORS in 2026 — verify per provider at implementation time.

## 9. GitHub Pages + PWA + routing pitfalls

- **Base path:** project site = `jthiruveedula.github.io/genai-quest/` → Vite `base: '/genai-quest/'`, router `basename` identical, PWA manifest `start_url`/`scope` and Workbox `navigateFallback` all base-prefixed. Mismatch in any one = SW controls wrong scope, offline deep links 404.
- **SPA routing:** Pages has no rewrites. Use the rafgraph pattern: `public/404.html` with `pathSegmentsToKeep = 1` encodes the path into `?/…`, plus the decode script in `index.html` *before* the app script, using `history.replaceState`. GitHub officially supports a custom `404.html` at the publishing root [4]. Simpler alternative — copy built `index.html` to `404.html` in the deploy workflow — works but returns a real 404 status and duplicates the shell; prefer rafgraph. HashRouter is the zero-risk fallback if this proves flaky in Playwright; decide in M1, not later.
- **PWA:** `vite-plugin-pwa` (Workbox generateSW). Use `registerType: 'prompt'`, **not** `autoUpdate` — auto-reload mid-lab loses learner state. Precache shell JS/CSS/HTML/icons only; set `maximumFileSizeToCacheInBytes` deliberately so a stray large chunk is a build warning, not silent bloat; `cleanupOutdatedCaches: true`. SW is disabled in dev by default — test offline only on `build` + `preview`.
- **Pages headers:** Pages sets no custom `Cross-Origin-Opener-Policy`/`Cross-Origin-Embedder-Policy`, so **SharedArrayBuffer / multi-threaded WASM may be unavailable** — **UNCONFIRMED** for the current Pages header set; assume single-threaded WASM performance in Tier B until measured on the live URL. This is another reason embeddings (small) survive WASM but generation does not.
- **Deploy:** build artifact via Actions (`actions/deploy-pages`), not a committed `gh-pages` branch, so `404.html`, `sw.js`, and manifest land at the artifact root.

Sources: [4] GitHub Docs, custom 404 https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-custom-404-page-for-your-github-pages-site · rafgraph/spa-github-pages https://raw.githubusercontent.com/rafgraph/spa-github-pages/gh-pages/README.md · vite-plugin-pwa docs https://github.com/vite-pwa/vite-plugin-pwa/blob/HEAD/docs/guide/inject-manifest.md

## 10. Performance budget (<200 KB initial JS)

- Transformers.js library alone (2.27 MB tarball in one 2026 analysis; web bundle smaller after v4 esbuild, exact gz **UNCONFIRMED**) and ONNX WASM (~4.7 MB runtime file noted by HF) blow the budget by an order of magnitude — therefore: **zero model code in the initial chunk.** Dynamic `import()` per lab, in a worker.
- Initial chunk = shell + router + World Map + storage module only. Code-split per world (route-level `React.lazy`), prefetch next world on idle/hover only.
- Enforce in CI: bundle-size check (e.g. `size-limit`) failing the build if entry >200 KB gz; Workbox precache manifest reviewed in PRs.
- Fonts/images are the usual silent breach — subset fonts, inline critical CSS, no hero video.

## 11. Biggest risks & what could not be confirmed

1. **iOS storage eviction (§5)** can erase progress for non-installed Safari users in 7 days — mitigations exist, none are complete without a backend.
2. **v4 WebGPU per-pipeline variance (§1)** — pin version, test the exact embedding pipeline on Chrome + Safari 26 + WASM before M1 ships.
3. **UNCONFIRMED:** exact current WebLLM patch version & full model list; Qwen2.5-0.5B / mxbai download sizes; Pages COOP/COEP headers; iOS tab memory ceiling; per-provider BYO-key CORS. Each is listed where used and must be verified at implementation, not assumed.
