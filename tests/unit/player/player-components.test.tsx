/**
 * Player component SSR smoke tests (M1-T8) — repo convention: Vitest in
 * node env, no DOM library; interactive behaviour is covered by the
 * Playwright suite in M1-T11. These prove the player's accessible
 * structure: the plate frame, the unpressed seal, concept blocks, the
 * field-note sheet (frame string + faded-hint blanks), the opener, and
 * the boss artefact in its as-found state with descriptions withheld.
 */

import { createElement, type ReactElement } from "react";
import { renderToString } from "react-dom/server";
import { readFileSync } from "node:fs";

/** SSR html with React's text-boundary comment nodes stripped, so
 * assertions match the text a learner reads, not the wire format. */
const ssr = (el: ReactElement): string => renderToString(el).replace(/<!-- -->/g, "");
import { describe, expect, it } from "vitest";
import type { Hint, Level } from "../../../src/content/types";
import { purchaseHint } from "../../../src/engine/hints";
import { createFreshProgress } from "../../../src/storage/progress";
import { AnswerSurface } from "../../../src/components/player/AnswerSurface";
import { BossArtefact } from "../../../src/components/player/BossArtefact";
import { ChallengePanel } from "../../../src/components/player/ChallengePanel";
import { ConceptBlocks } from "../../../src/components/player/ConceptBlocks";
import { HintSheet } from "../../../src/components/player/HintSheet";
import { OpenerSlot } from "../../../src/components/player/OpenerSlot";
import { PlateFrame } from "../../../src/components/player/PlateFrame";
import { PressYourSeal } from "../../../src/components/player/PressYourSeal";
import { HINT_FRAME, type OpenerConfig } from "../../../src/components/player/player-lib";

const noop = () => undefined;

describe("PlateFrame (M1-12)", () => {
  it("renders the double-rule frame, coordinate line, corner stamp and children", () => {
    const html = ssr(
      createElement(
        PlateFrame,
        { worldOrder: 1, coordinate: "W1 · THE TOKEN COAST · WAYPOINT 2" },
        createElement("p", null, "the machine"),
      ),
    );
    expect(html).toContain("W1 · THE TOKEN COAST · WAYPOINT 2");
    expect(html).toContain(">W1<");
    expect(html).toContain("the machine");
  });
});

describe("PressYourSeal (M1-9)", () => {
  it("renders unpressed with the invitation, as a real button", () => {
    const html = ssr(
      createElement(PressYourSeal, { worldOrder: 1, face: "W1·2", reducedMotion: false }),
    );
    expect(html).toContain("Press your seal.");
    expect(html).toContain('data-seal-state="unpressed"');
    expect(html).toContain('aria-describedby=');
    expect(html).toContain("already saved");
  });

  it("demotes the tap to a footnote — the hold is the path (R3 B3)", () => {
    const html = ssr(
      createElement(PressYourSeal, { worldOrder: 1, face: "W1·2", reducedMotion: false }),
    );
    expect(html).toContain("Press and hold to stamp the survey onto your chart.");
    expect(html).toContain("A tap works too — it lands as a shorter press.");
    expect(html).not.toContain("or just tap");
  });

  it("never sets the seal instantly: no handler binds the raw completion (R3 B3)", () => {
    const source = readFileSync(
      new URL("../../../src/components/player/PressYourSeal.tsx", import.meta.url),
      "utf8",
    );
    expect(source).toContain("SEAL_TAP_MS = 150");
    expect(source).not.toContain("onPointerUp={complete}");
    expect(source).not.toContain("onClick={complete}");
    expect(source).toContain("onPointerUp={finishAsTap}");
  });

  it("renders the already-set form statically on a return visit", () => {
    const html = ssr(
      createElement(PressYourSeal, {
        worldOrder: 1,
        face: "W1·2",
        reducedMotion: true,
        alreadySet: true,
      }),
    );
    expect(html).toContain('data-seal-state="set-static"');
    expect(html).toContain("Seal set — this survey is charted.");
    expect(html).not.toContain("<button");
  });
});

describe("ConceptBlocks", () => {
  it("renders every block kind with text labels, never colour alone", () => {
    const html = ssr(
      createElement(ConceptBlocks, {
        blocks: [
          { kind: "paragraph", text: "Models never see raw text." },
          { kind: "callout", variant: "myth", text: "One token equals one word." },
          { kind: "formula", latex: "P(a|b)", caption: "conditional" },
          { kind: "code", language: "text", code: "a | b", caption: "a split" },
          {
            kind: "comparison",
            columns: ["GPT-2"],
            rows: [{ label: "words", cells: ["13"] }],
          },
          { kind: "figure", figureId: "sorting-machine", alt: "slots sized by merges", caption: "The Sorting Machine" },
          { kind: "tryIt", labAnchor: "predict-the-split" },
        ],
      }),
    );
    expect(html).toContain("Models never see raw text.");
    expect(html).toContain("Myth — surveyed and corrected");
    expect(html).toContain("P(a|b)");
    expect(html).toContain("slots sized by merges");
    expect(html).toContain("predict-the-split");
    expect(html).toContain("<table");
  });
});

describe("HintSheet (M1-7 faded hints + R2 frame string)", () => {
  const hints: Hint[] = [
    { tier: 1, costXp: 10, text: "Count pieces, not words." },
    { tier: 2, costXp: 25, text: "Worked example: split, then the final step is yours: ⟦ ___ ⟧" },
    { tier: 3, costXp: 50, text: "Nearly complete." },
  ];

  it("shows the frame string and the first tier's honest price", () => {
    const progress = { ...createFreshProgress(new Date()), xp: 100 };
    const html = ssr(
      createElement(HintSheet, { levelId: "w1-l2", hints, isBoss: false, progress, onBuy: noop }),
    );
    expect(html).toContain(HINT_FRAME);
    expect(html).toContain("Field note 1 — 10 XP");
  });

  it("states the waiver in plain words when the learner cannot afford the note", () => {
    const progress = createFreshProgress(new Date()); // xp = 0 < 10
    const html = ssr(
      createElement(HintSheet, { levelId: "w1-l2", hints, isBoss: false, progress, onBuy: noop }),
    );
    expect(html).toContain("you&#x27;re out of XP, so the note is given anyway");
  });

  it("renders an owned faded hint's blank as an ungraded fill-in", () => {
    let progress = createFreshProgress(new Date());
    progress = { ...progress, xp: 100 };
    progress = purchaseHint(progress, "w1-l2", { isBoss: false }).progress;
    progress = purchaseHint(progress, "w1-l2", { isBoss: false }).progress;
    const html = ssr(
      createElement(HintSheet, { levelId: "w1-l2", hints, isBoss: false, progress, onBuy: noop }),
    );
    expect(html).toContain("Count pieces, not words.");
    expect(html).toContain("fill in the blanked final step (self-check — it is not graded)");
    expect(html).toContain("Field note 3 — 50 XP");
  });
});

describe("OpenerSlot (M1-6)", () => {
  it("frames the opener as retrieval practice that never blocks", () => {
    const opener: OpenerConfig = {
      id: "w1-l3-opener",
      sourceLevel: "w1-l2",
      prompt: "How many tokens is 'incomprehensible'?",
      grader: { kind: "numeric", target: 5, tolerancePct: 0, unit: "tokens" },
      xpBonus: 5,
    };
    const html = ssr(
      createElement(OpenerSlot, { opener, sourceTitle: "Tokens & Tokenizers", onAnswer: () => 5 }),
    );
    expect(html).toContain("Retrieval opener");
    expect(html).toContain("reaches back to Tokens &amp; Tokenizers");
    expect(html).toContain("A miss never blocks");
    expect(html).toContain("Answer the opener");
  });
});

describe("AnswerSurface — sequence-match", () => {
  it("renders every step with keyboard-operable move buttons", () => {
    const html = ssr(
      createElement(AnswerSurface, {
        spec: {
          kind: "sequence-match",
          expected: ["pretraining", "reward model training"],
          allowSubstitutions: false,
        },
        value: ["reward model training", "pretraining"],
        onChange: noop,
        idPrefix: "w1-l7",
      }),
    );
    expect(html).toContain("Move &quot;pretraining&quot; earlier");
    expect(html).toContain("Move &quot;reward model training&quot; later");
  });
});

describe("ChallengePanel", () => {
  it("carries the actual prompt in the answer group's legend (a11y M-3)", () => {
    const html = ssr(
      createElement(ChallengePanel, {
        seedKey: "w1-l7",
        prompt: "Which stage comes first?",
        spec: {
          kind: "multiple-choice",
          options: ["Pretraining", "Alignment"],
          correctIndex: 0,
          explanation: "Pretraining comes first.",
        },
        artefactLabel: "Stage order",
        passXp: 50,
        reducedMotion: false,
        onGraded: noop,
      }),
    );
    expect(html).toContain("Which stage comes first? — choose one answer");
  });

  it("renders the prompt, artefact line and a disabled-until-ready submit", () => {
    const html = ssr(
      createElement(ChallengePanel, {
        seedKey: "w1-l2",
        prompt: "How many tokens is this sentence?",
        spec: { kind: "numeric", target: 16, tolerancePct: 7, unit: "tokens" },
        artefactLabel: "Token count prediction",
        passXp: 55,
        reducedMotion: false,
        onGraded: noop,
      }),
    );
    expect(html).toContain("How many tokens is this sentence?");
    expect(html).toContain("Artefact: Token count prediction · Reward 55 XP · No attempt cap");
    expect(html).toContain("disabled");
  });
});

describe("BossArtefact (Cinematic F3 cold open, as-found state)", () => {
  const boss = {
    id: "w1-boss",
    challenge: {
      prompt: "Name every fault planted in this machine.",
      grader: {
        kind: "set-match",
        expected: ["fault-temperature-too-high", "fault-context-overflow"],
        labels: {
          "fault-temperature-too-high": "Sampling temperature too high",
          "fault-context-overflow": "Context window overflow",
          "not-temperature-too-low": "Sampling temperature too low",
        },
      },
    },
    lab: {
      labType: "tokenizer",
      title: "Gatekeeper Survey — Inspect the Broken Chatbot",
      instructions: "Inspect the pipeline state.",
      completableOffline: true,
      config: {
        simulatedDataLabel: "Simulated pipeline state — not a live system",
        pipelineState: {
          sampling: { temperature: 1.8, taskType: "factual policy answers" },
          context: { windowTokens: 8192, stuffedTokens: 9640 },
          retryWrapper: { maxRetries: 4 },
        },
        faults: [
          {
            id: "fault-temperature-too-high",
            label: "Sampling temperature too high",
            description: "Temperature is set to 1.8 for factual policy answers.",
            kind: "direct",
            sourceLevel: "w1-l6",
          },
          {
            id: "fault-context-overflow",
            label: "Context window overflow",
            description: "Stuffed past the window.",
            kind: "direct",
            sourceLevel: "w1-l5",
          },
        ],
      },
    },
  } as unknown as Level;

  it("shows the mis-set machine with fault labels and NO descriptions before a pass", () => {
    const html = ssr(
      createElement(BossArtefact, {
        level: boss,
        reducedMotion: true,
        selected: [],
        onToggle: noop,
        revealed: false,
        interactive: true,
        onColdOpenDone: noop,
      }),
    );
    expect(html).toContain("T = 1.8");
    expect(html).toContain("9,640 / 8,192 tokens");
    expect(html).toContain("Sampling temperature too high");
    expect(html).toContain("Fault report");
    // Wrong options sit in the same list, so ticking everything fails.
    expect(html).toContain("Sampling temperature too low");
    expect(html.match(/type="checkbox"/g)).toHaveLength(3);
    expect(html).not.toContain("Temperature is set to 1.8 for factual policy answers.");
  });

  it("exposes the evidence as ordinary semantics — no role=\"img\" wrapper (a11y H-1)", () => {
    const html = ssr(
      createElement(BossArtefact, {
        level: boss,
        reducedMotion: true,
        selected: [],
        onToggle: noop,
        revealed: false,
        interactive: true,
        onColdOpenDone: noop,
      }),
    );
    // role="img" would make every child presentational, hiding the
    // gauges and pipeline tables — the diagnostic evidence itself —
    // from assistive technology.
    expect(html).not.toContain('role="img"');
    expect(html).toContain("Sampling dial");
    expect(html).toContain("Retry wrapper");
  });

  it("renders the cold-open skip as a sibling after the artefact, never inside a labelled region (a11y H-2)", () => {
    const html = ssr(
      createElement(BossArtefact, {
        level: boss,
        reducedMotion: false,
        selected: [],
        onToggle: noop,
        revealed: false,
        interactive: true,
        onColdOpenDone: noop,
      }),
    );
    expect(html).not.toContain('role="img"');
    expect(html).toContain("Skip the cold open");
    // The button follows the machine's evidence in the document: it
    // is a sibling after the artefact display, not a child of it.
    expect(html.indexOf("Skip the cold open")).toBeGreaterThan(
      html.indexOf("9,640 / 8,192 tokens"),
    );
  });

  it("reveals fault descriptions only when told the survey passed", () => {
    const html = ssr(
      createElement(BossArtefact, {
        level: boss,
        reducedMotion: true,
        selected: ["fault-temperature-too-high"],
        onToggle: noop,
        revealed: true,
        interactive: true,
        onColdOpenDone: noop,
      }),
    );
    expect(html).toContain("Temperature is set to 1.8 for factual policy answers.");
  });
});
