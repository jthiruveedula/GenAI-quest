import { createContext, useContext } from "react";
import type { ProgressV1 } from "../storage/progress";

export interface ProgressContextValue {
  progress: ProgressV1;
  /** Apply a pure update and persist it through the storage module. */
  update: (fn: (p: ProgressV1) => ProgressV1) => void;
  /** Resolved theme actually rendered ("system" already resolved). */
  resolvedTheme: "light" | "dark";
  /** Effective reduced motion: in-app setting wins, else the OS signal. */
  reducedMotion: boolean;
  setTheme: (theme: ProgressV1["settings"]["theme"]) => void;
  setReducedMotion: (value: boolean | null) => void;
  /** Sound opt-in (panel R2 Finding 5): "off" by default, forever. */
  setSound: (value: ProgressV1["settings"]["sound"]) => void;
}

export const ProgressContext = createContext<ProgressContextValue | null>(null);

export function useProgress(): ProgressContextValue {
  const ctx = useContext(ProgressContext);
  if (!ctx) throw new Error("useProgress must be used inside ProgressProvider");
  return ctx;
}
