/**
 * Tokenizer Web Worker — owns the heavy work: fetching the ~1.4 MB
 * tokenizer JSON, parsing it, constructing the Tokenizer and encoding.
 * Keeps all of it off the main thread so typing in the lab never janks.
 */
import type { Tokenizer } from "@huggingface/tokenizers";
import { tokenizerFileFor, type RealTokenizerKind } from "./tokenizerFiles";
import type { WorkerRequest, WorkerResponse } from "./worker-protocol";

const loaded = new Map<RealTokenizerKind, Promise<Tokenizer>>();

function load(kind: RealTokenizerKind): Promise<Tokenizer> {
  let p = loaded.get(kind);
  if (!p) {
    p = (async () => {
      const res = await fetch(tokenizerFileFor(kind));
      if (!res.ok) throw new Error(`tokenizer file fetch failed: ${res.status}`);
      const json = (await res.json()) as object;
      const { Tokenizer: TokenizerCtor } = await import("@huggingface/tokenizers");
      return new TokenizerCtor(json, {});
    })();
    p.catch(() => loaded.delete(kind));
    loaded.set(kind, p);
  }
  return p;
}

const scope = self as unknown as {
  onmessage: ((e: MessageEvent<WorkerRequest>) => void) | null;
  postMessage: (m: WorkerResponse) => void;
};

scope.onmessage = (e) => {
  // Messages from the page that owns this worker carry an empty origin.
  if (e.origin !== "" && e.origin !== self.location.origin) return;
  const { id, op, kind, text } = e.data;
  void (async () => {
    try {
      const tokenizer = await load(kind);
      if (op === "load") {
        scope.postMessage({ id, ok: true });
        return;
      }
      const enc = tokenizer.encode(text ?? "", { add_special_tokens: false });
      scope.postMessage({ id, ok: true, tokens: [...enc.tokens], ids: [...enc.ids] });
    } catch (err) {
      scope.postMessage({ id, ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  })();
};
