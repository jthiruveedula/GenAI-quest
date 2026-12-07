/**
 * Fix loop — Performance Finding 2: the tokenizer lab must not fetch +
 * parse the 1.36 MB GPT-2 JSON on mount for a fresh visitor. Until the
 * learner shows intent (focus / keystroke / pointer inside the lab, or
 * the lab scrolled into view), the lab runs on the labelled demo
 * tokenizer; the real file loads only once intent is armed.
 *
 * The gate's decision is the pure `effectiveTokenizerKind`, tested here
 * end-to-end through the real engine: with WORKING real deps, an
 * unarmed request still resolves to the demo tokenizer, and a "demo"
 * request never touches the network seam at all. Component wiring is
 * pinned by source assertions (repo convention; live interaction is
 * the Playwright suite's job).
 */

import { readFileSync } from "node:fs";
import { Tokenizer } from "@huggingface/tokenizers";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEMO_TOKENIZER_LABEL } from "../../../src/labs/tokenizer/demoTokenizer";
import {
  effectiveTokenizerKind,
  resetTokenizerCache,
  tokenizeText,
  type TokenizerDeps,
} from "../../../src/labs/tokenizer/tokenizerEngine";

const ASSETS = new URL("../../../public/tokenizer/", import.meta.url);

function realDeps(): TokenizerDeps {
  return {
    fetchJson: async (url: string) => {
      const name = url.includes("gpt2") ? "gpt2-tokenizer.json" : "bert-tokenizer.json";
      return JSON.parse(readFileSync(new URL(name, ASSETS), "utf8")) as unknown;
    },
    createTokenizer: (json) => new Tokenizer(json as object, {}),
  };
}

beforeEach(() => resetTokenizerCache());

describe("effectiveTokenizerKind (the intent gate decision)", () => {
  it("unarmed always resolves to the demo tokenizer, whatever was requested", () => {
    expect(effectiveTokenizerKind("gpt2", false)).toBe("demo");
    expect(effectiveTokenizerKind("bert", false)).toBe("demo");
    expect(effectiveTokenizerKind("demo", false)).toBe("demo");
  });

  it("armed passes the requested kind through", () => {
    expect(effectiveTokenizerKind("gpt2", true)).toBe("gpt2");
    expect(effectiveTokenizerKind("bert", true)).toBe("bert");
    expect(effectiveTokenizerKind("demo", true)).toBe("demo");
  });
});

describe("the gate through the real engine", () => {
  it("an unarmed GPT-2 request returns DEMO output even when the real file is loadable", async () => {
    const r = await tokenizeText(
      "Tokenization is not the same as splitting words!",
      effectiveTokenizerKind("gpt2", false),
      realDeps(),
    );
    expect(r.kind).toBe("demo");
    expect(r.label).toBe(DEMO_TOKENIZER_LABEL);
  });

  it("an armed GPT-2 request returns the real BPE split", async () => {
    const r = await tokenizeText(
      "Tokenization is not the same as splitting words!",
      effectiveTokenizerKind("gpt2", true),
      realDeps(),
    );
    expect(r.kind).toBe("gpt2");
    expect(r.count).toBe(10);
  });

  it("a demo request never calls the fetch seam (no network, no parse)", async () => {
    const fetchJson = vi.fn(async () => {
      throw new Error("fetch must not be called for the demo tokenizer");
    });
    const r = await tokenizeText("hello tokens", "demo", {
      fetchJson,
      createTokenizer: (json) => new Tokenizer(json as object, {}),
    });
    expect(r.kind).toBe("demo");
    expect(fetchJson).not.toHaveBeenCalled();
  });
});

describe("TokenizerLab intent-gate wiring (source pins)", () => {
  const source = readFileSync(
    new URL("../../../src/labs/tokenizer/TokenizerLab.tsx", import.meta.url),
    "utf8",
  );

  it("the tokenize effect goes through the gate, never the raw selected kind", () => {
    expect(source).toContain("effectiveTokenizerKind(kind, intentArmed)");
    expect(source).not.toContain("void tokenizeText(text, kind)");
  });

  it("intent arms on focus, keystroke and pointer inside the lab", () => {
    expect(source).toContain("onFocusCapture={armIntent}");
    expect(source).toContain("onPointerDown={armIntent}");
    expect(source).toContain("onKeyDown={armIntent}");
  });

  it("scroll-into-view arms intent via IntersectionObserver", () => {
    expect(source).toContain("new IntersectionObserver(");
    expect(source).toContain("entries.some((e) => e.isIntersecting)");
  });

  it("a demo result before intent is not misreported as a load failure", () => {
    expect(source).toContain("const loadFailed = intentArmed &&");
  });
});
