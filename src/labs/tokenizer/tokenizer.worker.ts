/**
 * Tokenizer Web Worker — owns the heavy work: fetching the ~1.4 MB
 * tokenizer JSON, parsing it, constructing the Tokenizer and encoding.
 * Keeps all of it off the main thread so typing in the lab never janks.
 */
import type { Tokenizer } from "@huggingface/tokenizers";
import type { WorkerRequest, WorkerResponse } from "./worker-protocol";

const loaded = new Map<string, Promise<Tokenizer>>();

function load(url: string): Promise<Tokenizer> {
  let p = loaded.get(url);
  if (!p) {
    p = (async () => {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`tokenizer file fetch failed: ${res.status}`);
      const json = (await res.json()) as object;
      const { Tokenizer: TokenizerCtor } = await import("@huggingface/tokenizers");
      return new TokenizerCtor(json, {});
    })();
    p.catch(() => loaded.delete(url));
    loaded.set(url, p);
  }
  return p;
}

const scope = self as unknown as {
  onmessage: ((e: MessageEvent<WorkerRequest>) => void) | null;
  postMessage: (m: WorkerResponse) => void;
};

scope.onmessage = (e) => {
  const { id, op, url, text } = e.data;
  void (async () => {
    try {
      const tokenizer = await load(url);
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
