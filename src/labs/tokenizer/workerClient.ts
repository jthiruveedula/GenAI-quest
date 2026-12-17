/**
 * Main-thread client for tokenizer.worker.ts. Resolves null/rejects
 * when Workers are unavailable so callers fall back to the demo tokenizer.
 */
import type { WorkerRequest, WorkerResponse } from "./worker-protocol";

type Pending = { resolve: (r: Extract<WorkerResponse, { ok: true }>) => void; reject: (e: Error) => void };

let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, Pending>();
const ready = new Set<string>();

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

/** True once the tokenizer at `url` is parsed and ready in the worker. */
export function isWorkerTokenizerReady(url: string): boolean {
  return ready.has(url);
}

export async function loadInWorker(url: string): Promise<void> {
  await call({ op: "load", url });
  ready.add(url);
}

export async function encodeInWorker(url: string, text: string): Promise<{ tokens: string[]; ids: number[] }> {
  const r = await call({ op: "encode", url, text });
  ready.add(url);
  return { tokens: r.tokens ?? [], ids: r.ids ?? [] };
}
