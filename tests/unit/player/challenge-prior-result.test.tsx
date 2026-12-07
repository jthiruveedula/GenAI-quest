/**
 * ChallengePanel — v1.0.1 defect 4 (completed-level revisit).
 *
 * A charted level's challenge must PRESENT its recorded result —
 * best score, attempts, XP banked — with a deliberate Replay
 * affordance, never a silently cleared answer surface. An unpassed
 * challenge with attempts on record shows the record line above the
 * (still open) answer surface.
 */

import { createElement, type ReactElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ChallengePanel } from "../../../src/components/player/ChallengePanel";
import type { GraderSpec } from "../../../src/graders/types";

const ssr = (el: ReactElement): string => renderToString(el).replace(/<!-- -->/g, "");

const mcSpec: GraderSpec = {
  kind: "multiple-choice",
  options: [" alpha", " beta"],
  correctIndex: 0,
  explanation: "Because alpha.",
};

const base = {
  seedKey: "w1-l1",
  prompt: "Prove the survey.",
  spec: mcSpec,
  artefactLabel: "Test Artefact",
  passXp: 40,
  reducedMotion: false,
  onGraded: () => {},
};

describe("ChallengePanel — prior result presentation", () => {
  it("a banked pass is presented as completed, with Replay — not a cleared form", () => {
    const html = ssr(
      createElement(ChallengePanel, {
        ...base,
        priorResult: { passed: true, bestScore01: 1, attempts: 2 },
      }),
    );
    expect(html).toContain("Survey proved on an earlier expedition.");
    expect(html).toContain("Best score 100%");
    expect(html).toContain("2 attempts on record");
    expect(html).toContain("Replay the challenge");
    // The answer surface is deliberately absent until Replay is chosen.
    expect(html).not.toContain("Submit survey");
    expect(html).not.toContain('type="radio"');
  });

  it("an unpassed record shows the record line above the open surface", () => {
    const html = ssr(
      createElement(ChallengePanel, {
        ...base,
        priorResult: { passed: false, bestScore01: 0.5, attempts: 3 },
      }),
    );
    expect(html).toContain("On record: 3 attempts");
    expect(html).toContain("best score 50%");
    expect(html).toContain("Submit survey");
  });

  it("no prior result renders the plain first-visit panel", () => {
    const html = ssr(createElement(ChallengePanel, base));
    expect(html).toContain("Submit survey");
    expect(html).not.toContain("earlier expedition");
    expect(html).not.toContain("On record:");
  });
});
