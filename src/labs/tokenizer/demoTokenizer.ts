/**
 * Demo tokenizer — the LABELLED fallback for the tokenizer lab (M1-T9,
 * architecture §9.2: "JS demo tokenizer as fallback", honesty rule: show
 * which tokenizer produced the split).
 *
 * This is NOT BPE and NOT WordPiece. It is a small deterministic teaching
 * splitter: it keeps words, punctuation and whitespace-attached prefixes
 * visible, and further splits long words at common English suffixes so
 * the pieces *look* sub-word. Counts from this fallback are approximate
 * by design and the UI must always label them "Demo tokenizer".
 *
 * Pure and dependency-free so it is unit-testable and always available
 * offline, even if the real tokenizer files fail to load.
 */

export interface DemoToken {
  text: string;
  /** Demo ids are sequential positions, NOT vocabulary ids. */
  id: number;
}

const SUFFIXES = [
  "ization", "isation", "ational", "fulness", "ousness", "iveness",
  "ingly", "edly", "ing", "edly", "ed", "ly", "es", "s",
];

/** Split one word into a stem + at most one common suffix piece. */
function splitWord(word: string): string[] {
  if (word.length <= 5) return [word];
  const lower = word.toLowerCase();
  for (const suffix of SUFFIXES) {
    if (lower.endsWith(suffix) && word.length - suffix.length >= 3) {
      return [word.slice(0, word.length - suffix.length), word.slice(word.length - suffix.length)];
    }
  }
  // Long word with no known suffix: split near the middle so the learner
  // still sees that tokens can be smaller than words.
  if (word.length >= 9) {
    const mid = Math.ceil(word.length / 2);
    return [word.slice(0, mid), word.slice(mid)];
  }
  return [word];
}

/**
 * Tokenize with the demo splitter. Whitespace attaches to the following
 * word (like GPT-2's "Ġ" pieces) and is rendered as a visible "␣".
 */
export function demoTokenize(text: string): DemoToken[] {
  const tokens: string[] = [];
  // Split keeping separators: runs of whitespace, words, single punctuation.
  const parts = text.match(/\s+|[\p{L}\p{N}]+|[^\s\p{L}\p{N}]/gu) ?? [];
  let pendingSpace = "";
  for (const part of parts) {
    if (/^\s+$/.test(part)) {
      pendingSpace = "␣".repeat(Math.min(part.length, 4));
      continue;
    }
    if (/^[\p{L}\p{N}]+$/u.test(part)) {
      const pieces = splitWord(part);
      pieces.forEach((piece, i) => {
        tokens.push(i === 0 ? pendingSpace + piece : piece);
      });
    } else {
      tokens.push(pendingSpace + part);
    }
    pendingSpace = "";
  }
  if (pendingSpace && tokens.length === 0) tokens.push(pendingSpace);
  return tokens.map((text, id) => ({ text, id }));
}

export const DEMO_TOKENIZER_LABEL = "Demo tokenizer (approximate teaching splitter — not BPE)";
