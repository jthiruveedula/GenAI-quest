import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { setSoundEnabled } from "../sound/sound";
import {
  loadProgress,
  saveProgress,
  type ProgressV1,
} from "../storage/progress";
import { useOsDarkScheme, useOsReducedMotion } from "./hooks";
import {
  ProgressContext,
  type ProgressContextValue,
} from "./progress-context";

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

  const setSound = useCallback(
    (value: ProgressV1["settings"]["sound"]) =>
      update((p) => ({ ...p, settings: { ...p.settings, sound: value } })),
    [update],
  );

  // Keep the sound module's gate in sync with the persisted opt-in
  // (src/sound/sound.ts). This effect only flips a boolean — it never
  // creates an AudioContext and never fires a sound (Finding 5:
  // gesture-unlocked, handler-fired only).
  useEffect(() => {
    setSoundEnabled(progress.settings.sound === "on");
  }, [progress.settings.sound]);

  const value = useMemo<ProgressContextValue>(
    () => ({
      progress,
      update,
      resolvedTheme,
      reducedMotion,
      setTheme,
      setReducedMotion,
      setSound,
    }),
    [progress, update, resolvedTheme, reducedMotion, setTheme, setReducedMotion, setSound],
  );

  return (
    <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>
  );
}
