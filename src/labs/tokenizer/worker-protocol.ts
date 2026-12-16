/** Message protocol between tokenizerEngine (main thread) and tokenizer.worker.ts. */

export interface WorkerRequest {
  id: number;
  op: "load" | "encode";
  /** Absolute tokenizer JSON url (resolved against BASE_URL on the main thread). */
  url: string;
  /** Required for "encode". */
  text?: string;
}

export type WorkerResponse =
  | { id: number; ok: true; tokens?: string[]; ids?: number[] }
  | { id: number; ok: false; error: string };
