import { readFileSync } from "node:fs";
import { Tokenizer } from "@huggingface/tokenizers";
import { beforeEach, describe, expect, it } from "vitest";
import { demoTokenize, DEMO_TOKENIZER_LABEL } from "../../../src/labs/tokenizer/demoTokenizer";
import {
  displayToken,
  resetTokenizerCache,
  tokenizeText,
  type TokenizerDeps,
} from "../../../src/labs/tokenizer/tokenizerEngine";

const ASSETS = new URL("../../../src/labs/tokenizer/assets/", import.meta.url);

function realDeps(): TokenizerDeps {
  return {
    fetchJson: async (url: string) => {
      const name = url.includes("gpt2") ? "gpt2-tokenizer.json" : "bert-tokenizer.json";
      return JSON.parse(readFileSync(new URL(name, ASSETS), "utf8")) as unknown;
    },
    createTokenizer: (json) => new Tokenizer(json as object, {}),
  };
}

const brokenDeps: TokenizerDeps = {
  fetchJson: async () => {
    throw new Error("offline");
  },
  createTokenizer: (json) => new Tokenizer(json as object, {}),
};

beforeEach(() => resetTokenizerCache());

describe("real tokenizers (bundled files)", () => {
  it("GPT-2 BPE splits 'Tokenization…' into sub-word pieces with vocab ids", async () => {
    const r = await tokenizeText("Tokenization is not the same as splitting words!", "gpt2", realDeps());
    expect(r.kind).toBe("gpt2");
    expect(r.label).toContain("GPT-2");
    expect(r.tokens.map((t) => t.text)).toEqual([
      "Token", "ization", "Ġis", "Ġnot", "Ġthe", "Ġsame", "Ġas", "Ġsplitting", "Ġwords", "!",
    ]);
    expect(r.count).toBe(10);
    // "Token" is a real GPT-2 vocab id.
    expect(r.tokens[0].id).toBe(30642);
  });

  it("BERT WordPiece marks continuations with ## and lowercases", async () => {
    const r = await tokenizeText("Tokenization is fun", "bert", realDeps());
    expect(r.kind).toBe("bert");
    expect(r.tokens.map((t) => t.text)).toEqual(["token", "##ization", "is", "fun"]);
    // Special tokens are off in the lab: no [CLS]/[SEP].
    expect(r.tokens.map((t) => t.text)).not.toContain("[CLS]");
  });

  it("counts differ from naive word splitting (the lesson of the lab)", async () => {
    const text = "Antidisestablishmentarianism is a long word";
    const r = await tokenizeText(text, "gpt2", realDeps());
    expect(r.count).toBeGreaterThan(text.split(" ").length);
  });
});

describe("labelled demo fallback", () => {
  it("falls back to the demo tokenizer when files cannot load — and says so", async () => {
    const r = await tokenizeText("Hello world", "gpt2", brokenDeps);
    expect(r.kind).toBe("demo");
    expect(r.label).toBe(DEMO_TOKENIZER_LABEL);
    expect(r.count).toBeGreaterThan(0);
  });

  it("demo tokenizer is deterministic and splits long words", () => {
    const a = demoTokenize("Tokenization is amazing");
    const b = demoTokenize("Tokenization is amazing");
    expect(a).toEqual(b);
    expect(a.map((t) => t.text).join("")).toContain("Token");
    expect(a.length).toBeGreaterThan(3);
    expect(demoTokenize("").length).toBe(0);
  });

  it("displayToken makes the space marker visible", () => {
    expect(displayToken("Ġis")).toBe("␣is");
    expect(displayToken("##ization")).toBe("##ization");
  });
});
