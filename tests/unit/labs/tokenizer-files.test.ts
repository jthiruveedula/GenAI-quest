import { describe, expect, it } from "vitest";
import { TOKENIZER_FILES, tokenizerFileFor } from "../../../src/labs/tokenizer/tokenizerFiles";

describe("tokenizerFileFor", () => {
  it("maps each shipped tokenizer to its own file", () => {
    expect(tokenizerFileFor("gpt2")).toBe(TOKENIZER_FILES.gpt2);
    expect(tokenizerFileFor("bert")).toBe(TOKENIZER_FILES.bert);
  });

  it("refuses addresses and unknown names", () => {
    for (const bad of ["https://example.com/x.json", "constructor", "", undefined]) {
      expect(() => tokenizerFileFor(bad)).toThrow("unknown tokenizer");
    }
  });
});
