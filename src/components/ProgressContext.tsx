import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  loadProgress,
  saveProgress,
  type ProgressV1,
} from "../storage/progress";
import { useOsDarkScheme, useOsReducedMotion } from "./hooks";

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
}

const ProgressContext = createContext<ProgressContextValue | null>(null);

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [progress, setProgress] = useState<ProgressV1>(() => loadProgress());
  const osDark = useOsDarkScheme();
  const osReduced = useOsReducedMotion();
  const firstSave = useRef(true);

  const update = useCallback((fn: (p: ProgressV1) => ProgressV1) => {
    setProgress((prev) => {
      const next = fn(prev);
      if (next !== prev) saveProgress(next);
      return next;
    });
  }, []);

  const resolvedTheme: "light" | "dark" =
    progress.settings.theme === "system"
      ? osDark
        ? "dark"
        : "light"
      : progress.settings.theme;

  const reducedMotion = progress.settings.reducedMotion ?? osReduced;

  // Mirror theme + motion onto <html>: CSS tokens key off these attributes
  // (styles/tokens.css), and View Transitions / WAAPI consult the same state.
  useEffect(() => {
    document.documentElement.dataset.theme = resolvedTheme;
  }, [resolvedTheme]);

  useEffect(() => {
    document.documentElement.dataset.motion = reducedMotion
      ? "reduced"
      : "full";
  }, [reducedMotion]);

  // Persist the freshly-created save once, so a first-run learner has a
  // createdAt on disk before any XP event (storage.loadProgress does not
  // write on its own).
  useEffect(() => {
    if (firstSave.current) {
      firstSave.current = false;
      saveProgress(progress);
    }
    // Only on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setTheme = useCallback(
    (theme: ProgressV1["settings"]["theme"]) =>
      update((p) => ({ ...p, settings: { ...p.settings, theme } })),
    [update],
  );

  const setReducedMotion = useCallback(
    (value: boolean | null) =>
      update((p) => ({
        ...p,
        settings: { ...p.settings, reducedMotion: value },
      })),
    [update],
  );

  const value = useMemo<ProgressContextValue>(
    () => ({
      progress,
      update,
      resolvedTheme,
      reducedMotion,
      setTheme,
      setReducedMotion,
    }),
    [progress, update, resolvedTheme, reducedMotion, setTheme, setReducedMotion],
  );

  return (
    <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>
  );
}

export function useProgress(): ProgressContextValue {
  const ctx = useContext(ProgressContext);
  if (!ctx) throw new Error("useProgress must be used inside ProgressProvider");
  return ctx;
}
