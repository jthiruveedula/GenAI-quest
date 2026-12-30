/** Message protocol between tokenizerEngine (main thread) and tokenizer.worker.ts. */
import type { RealTokenizerKind } from "./tokenizerFiles";

export interface WorkerRequest {
  id: number;
  op: "load" | "encode";
  /** Which shipped tokenizer to use; the worker maps the name to its file. */
  kind: RealTokenizerKind;
  /** Required for "encode". */
  text?: string;
}

export type WorkerResponse =
  | { id: number; ok: true; tokens?: string[]; ids?: number[] }
  | { id: number; ok: false; error: string };
