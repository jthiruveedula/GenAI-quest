/**
 * The tokenizer files the app ships: `public/tokenizer/*.json`,
 * resolved against the app base path (case-sensitive /GenAI-quest/) and
 * cached by the service worker on first use so the lab then works offline.
 *
 * Shared by the main thread and the worker, so messages carry a
 * tokenizer name and the worker never fetches an address it was sent.
 */

/* import.meta.env is provided by Vite (and Vitest). The repo does not
 * carry vite/client types in src (see src/content/loader.ts for the
 * same pattern), so the one field this module reads is declared here,
 * narrowly; if vite/client types land later this merges. */
declare global {
  interface ImportMeta {
    env: { BASE_URL: string };
  }
}

export type RealTokenizerKind = "gpt2" | "bert";

export const TOKENIZER_FILES: Readonly<Record<RealTokenizerKind, string>> = {
  gpt2: `${import.meta.env.BASE_URL}tokenizer/gpt2-tokenizer.json`,
  bert: `${import.meta.env.BASE_URL}tokenizer/bert-tokenizer.json`,
};

/** The shipped file for `kind`; throws on any name the app does not ship. */
export function tokenizerFileFor(kind: unknown): string {
  switch (kind) {
    case "gpt2":
      return TOKENIZER_FILES.gpt2;
    case "bert":
      return TOKENIZER_FILES.bert;
    default:
      throw new Error("unknown tokenizer");
  }
}
