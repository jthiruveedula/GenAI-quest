/**
 * Main-thread client for tokenizer.worker.ts. Resolves null/rejects
 * when Workers are unavailable so callers fall back to the demo tokenizer.
 */
import type { RealTokenizerKind } from "./tokenizerFiles";
import type { WorkerRequest, WorkerResponse } from "./worker-protocol";

type Pending = { resolve: (r: Extract<WorkerResponse, { ok: true }>) => void; reject: (e: Error) => void };

let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, Pending>();
const ready = new Set<RealTokenizerKind>();

async function getWorker(): Promise<Worker> {
  if (worker) return worker;
  if (typeof Worker === "undefined") throw new Error("Worker unavailable");
  const { default: TokenizerWorker } = await import("./tokenizer.worker?worker");
  const w = new TokenizerWorker({ name: "tokenizer" });
  w.onmessage = (e: MessageEvent<WorkerResponse>) => {
    const p = pending.get(e.data.id);
    if (!p) return;
    pending.delete(e.data.id);
    if (e.data.ok) p.resolve(e.data);
    else p.reject(new Error(e.data.error));
  };
  w.onerror = () => {
    for (const p of pending.values()) p.reject(new Error("tokenizer worker crashed"));
    pending.clear();
    worker = null;
  };
  worker = w;
  return w;
}

async function call(req: Omit<WorkerRequest, "id">) {
  const w = await getWorker();
  const id = nextId++;
  return new Promise<Extract<WorkerResponse, { ok: true }>>((resolve, reject) => {
    pending.set(id, { resolve, reject });
    w.postMessage({ ...req, id } satisfies WorkerRequest);
  });
}

/** True once the `kind` tokenizer is parsed and ready in the worker. */
export function isWorkerTokenizerReady(kind: RealTokenizerKind): boolean {
  return ready.has(kind);
}

export async function loadInWorker(kind: RealTokenizerKind): Promise<void> {
  await call({ op: "load", kind });
  ready.add(kind);
}

export async function encodeInWorker(kind: RealTokenizerKind, text: string): Promise<{ tokens: string[]; ids: number[] }> {
  const r = await call({ op: "encode", kind, text });
  ready.add(kind);
  return { tokens: r.tokens ?? [], ids: r.ids ?? [] };
}
