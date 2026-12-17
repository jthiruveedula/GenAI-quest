/**
 * Tokenizer engine — real tokenization for the tokenizer lab (M1-T9,
 * architecture §9.2). Uses the standalone `@huggingface/tokenizers`
 * package (pure JS, ~36 KB gz) with tokenizer files shipped with the app
 * (GPT-2 BPE + BERT WordPiece), so the lab works fully offline after
 * first load. The files live in `public/tokenizer/` and are PRECACHED by
 * the service worker (vite.config.ts workbox glob) — they are versioned
 * app assets, not runtime model downloads. The library and the files are
 * reached only through dynamic `import()` / fetch from this module,
 * which itself is only loaded by the lazy tokenizer lab chunk — nothing
 * here touches the entry bundle.
 *
 * Fallback chain (honesty rule §9.2 — always show which tokenizer
 * produced the split):
 *   real GPT-2 / BERT → demo tokenizer (labelled, see demoTokenizer.ts)
 */

import type { Tokenizer } from "@huggingface/tokenizers";
import { demoTokenize, DEMO_TOKENIZER_LABEL } from "./demoTokenizer";
import { encodeInWorker, isWorkerTokenizerReady, loadInWorker } from "./workerClient";

/* import.meta.env is provided by Vite (and Vitest). The repo does not
 * carry vite/client types in src (see src/content/loader.ts for the
 * same pattern), so the one field this module reads is declared here,
 * narrowly; if vite/client types land later this merges. */
declare global {
  interface ImportMeta {
    env: { BASE_URL: string };
  }
}

export type TokenizerKind = "gpt2" | "bert" | "demo";

export interface TokenPiece {
  text: string;
  /** Vocabulary id for real tokenizers; positional index for the demo one. */
  id: number;
}

export interface TokenizeResult {
  kind: TokenizerKind;
  /** Display label naming the tokenizer that produced this split. */
  label: string;
  tokens: TokenPiece[];
  count: number;
}

export const TOKENIZER_LABELS: Record<Exclude<TokenizerKind, "demo">, string> = {
  gpt2: "GPT-2 tokenizer (BPE, bundled — real)",
  bert: "BERT tokenizer (WordPiece, bundled — real)",
};

/**
 * URLs for the shipped tokenizer files: `public/tokenizer/*.json`,
 * resolved against the app base path (case-sensitive /GenAI-quest/) and
 * precached by the service worker so the lab works offline.
 */
const TOKENIZER_FILES: Record<Exclude<TokenizerKind, "demo">, string> = {
  gpt2: `${import.meta.env.BASE_URL}tokenizer/gpt2-tokenizer.json`,
  bert: `${import.meta.env.BASE_URL}tokenizer/bert-tokenizer.json`,
};

/** Injectable seams for tests: how files are fetched and parsed. */
export interface TokenizerDeps {
  fetchJson: (url: string) => Promise<unknown>;
  createTokenizer: (json: unknown) => Tokenizer | Promise<Tokenizer>;
}

async function defaultFetchJson(url: string): Promise<unknown> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`tokenizer file fetch failed: ${res.status}`);
  return (await res.json()) as unknown;
}

async function defaultCreateTokenizer(json: unknown): Promise<Tokenizer> {
  const { Tokenizer: TokenizerCtor } = await import("@huggingface/tokenizers");
  return new TokenizerCtor(json as object, {});
}

const defaultDeps: TokenizerDeps = {
  fetchJson: defaultFetchJson,
  createTokenizer: (json) => defaultCreateTokenizer(json),
};

const cache = new Map<TokenizerKind, Promise<Tokenizer | null>>();

/** Load (once, cached) a real tokenizer; resolves null when unavailable. */
export function loadRealTokenizer(
  kind: Exclude<TokenizerKind, "demo">,
  deps: TokenizerDeps = defaultDeps,
): Promise<Tokenizer | null> {
  let pending = cache.get(kind);
  if (!pending) {
    pending = (async (): Promise<Tokenizer | null> => {
      try {
        const json = await deps.fetchJson(TOKENIZER_FILES[kind]);
        return await deps.createTokenizer(json);
      } catch {
        return null;
      }
    })();
    cache.set(kind, pending);
  }
  return pending;
}

/** Test seam: clear the module-level tokenizer cache. */
export function resetTokenizerCache(): void {
  cache.clear();
}

/**
 * Intent gate (Performance review, Finding 2): which tokenizer a lab
 * may actually invoke. The real files are big (GPT-2 ≈ 1.36 MB JSON);
 * fetching + parsing one on mount taxes exactly the first-time
 * visitors the home route's Level 0 exists for — even when they never
 * touch the lab. Until the learner shows intent (focus / keystroke /
 * pointer into the lab, or the lab scrolled into view), the lab must
 * ask for "demo" — the labelled demo tokenizer, which is local and
 * instant. Once intent is armed, the requested kind goes through.
 * Pure and total so the gate is unit-testable without a DOM.
 */
export function effectiveTokenizerKind(
  requested: TokenizerKind,
  intentArmed: boolean,
): TokenizerKind {
  return intentArmed ? requested : "demo";
}

/**
 * Tokenize `text`. Prefers the requested real tokenizer; when it cannot
 * load (or "demo" is requested) returns demo-tokenizer output with the
 * demo label — the caller renders `label` verbatim, so a fallback can
 * never masquerade as a real split.
 *
 * Special tokens: GPT-2 adds none by default; BERT adds [CLS]/[SEP].
 * The lab teaches raw text splitting, so specials are OFF here and the
 * BERT config note in the UI says so.
 */
export async function tokenizeText(
  text: string,
  kind: TokenizerKind,
  deps?: TokenizerDeps,
): Promise<TokenizeResult> {
  if (kind !== "demo" && !deps) {
    // Default path: fetch + JSON parse + Tokenizer construction + encode
    // all run in a Web Worker. Any failure falls through to the demo.
    try {
      const { tokens: raw, ids } = await encodeInWorker(TOKENIZER_FILES[kind], text);
      const tokens = raw.map((t, i) => ({ text: t, id: ids[i] ?? i }));
      return { kind, label: TOKENIZER_LABELS[kind], tokens, count: tokens.length };
    } catch {
      /* worker unavailable or tokenizer failed → demo below */
    }
  } else if (kind !== "demo") {
    const tokenizer = await loadRealTokenizer(kind, deps);
    if (tokenizer) {
      const enc = tokenizer.encode(text, { add_special_tokens: false });
      const tokens = enc.tokens.map((t, i) => ({ text: t, id: enc.ids[i] ?? i }));
      return { kind, label: TOKENIZER_LABELS[kind], tokens, count: tokens.length };
    }
  }
  const tokens = demoTokenize(text);
  return { kind: "demo", label: DEMO_TOKENIZER_LABEL, tokens, count: tokens.length };
}

/**
 * Render a raw token for display: GPT-2's "Ġ" (space) marker and BERT's
 * "##" (continuation) marker are made visible/explicit for learners.
 */
export function displayToken(raw: string): string {
  return raw.replaceAll("Ġ", "␣");
}

/** Start loading a real tokenizer in the worker (no-op if already loaded). */
export function preloadTokenizer(kind: Exclude<TokenizerKind, "demo">): Promise<void> {
  return loadInWorker(TOKENIZER_FILES[kind]).catch(() => undefined);
}

/** True when the worker already holds the parsed tokenizer for `kind`. */
export function isTokenizerReady(kind: TokenizerKind): boolean {
  return kind === "demo" || isWorkerTokenizerReady(TOKENIZER_FILES[kind]);
}
