/**
 * LabShell — the shared lab chrome (M1-T9, architecture §9 + design-system
 * §"Lab panel"): instrument-styled panel, tier banner, and the honesty
 * label. Every lab renders inside this shell so tier/labelling behaviour
 * is identical across labs and driven by the level's lab config
 * (`config.simulatedDataLabel` is required by the content schema).
 *
 * Honesty rules (binding):
 * - Tier C always shows the config's `simulatedDataLabel` verbatim.
 * - A real path shows what actually produced the numbers.
 * - State is never conveyed by colour alone: the banner is text.
 */

import { useEffect, useState, type ReactNode } from "react";
import type { Lab } from "../../content/types";
import { probeCapabilities, resolveTier } from "./probe";
import type { TierInfo } from "./types";

export interface LabShellProps {
  lab: Lab;
  /** Registry flag: does this lab type have a real-model path at all? */
  hasRealPath: boolean;
  /** The lab sets this true once its real path is loaded and producing numbers. */
  realEngaged?: boolean;
  /** Set when a real-path load was attempted and failed (→ Tier C + reason). */
  loadFailed?: boolean;
  /** Label for the real path, e.g. "Real tokenizer · GPT-2 BPE (bundled)". */
  realLabel?: string;
  /** World accent colour for the panel's lit part (design-system §4.2). */
  accent?: string;
  children: ReactNode;
}

/**
 * Presentational tier banner. Exported separately so labs (and tests) can
 * render the banner for a pre-resolved TierInfo without the async probe.
 */
export function TierBanner({ tier }: { tier: TierInfo }) {
  return (
    <p
      role="status"
      data-tier={tier.tier}
      style={{
        margin: "0 0 12px",
        padding: "6px 10px",
        border: "1px solid var(--ink-muted, #4b4f5e)",
        borderRadius: 4,
        fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
        fontSize: 12,
        lineHeight: 1.5,
      }}
    >
      Tier {tier.tier} · {tier.label}
    </p>
  );
}

export function LabShell({
  lab,
  hasRealPath,
  realEngaged = false,
  loadFailed = false,
  realLabel,
  accent,
  children,
}: LabShellProps) {
  const [tier, setTier] = useState<TierInfo | null>(null);

  useEffect(() => {
    let cancelled = false;
    void probeCapabilities().then((probe) => {
      if (cancelled) return;
      setTier(
        resolveTier({
          hasRealPath,
          realEngaged,
          loadFailed,
          probe,
          simulatedDataLabel: lab.config.simulatedDataLabel,
          realLabel,
        }),
      );
    });
    return () => {
      cancelled = true;
    };
  }, [hasRealPath, realEngaged, loadFailed, lab, realLabel]);

  return (
    <section
      aria-label={lab.title}
      style={{
        border: "1px solid var(--ink, #191a24)",
        borderTop: `4px solid ${accent ?? "var(--brand, #4b2fbf)"}`,
        borderRadius: 4,
        padding: 16,
        background: "var(--surface, #ffffff)",
        color: "var(--ink, #191a24)",
      }}
    >
      <h3 style={{ margin: "0 0 4px" }}>{lab.title}</h3>
      <p style={{ margin: "0 0 12px" }}>{lab.instructions}</p>
      {tier ? (
        <TierBanner tier={tier} />
      ) : (
        <p role="status" style={{ fontSize: 12, margin: "0 0 12px" }}>
          Checking this device’s capabilities…
        </p>
      )}
      {children}
    </section>
  );
}
