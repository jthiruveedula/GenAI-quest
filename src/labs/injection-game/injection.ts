/**
 * Injection-game benches — the pure core of the defence lab
 * (labType "injection-game", architecture §9), used by World 5's
 * layered-defence and World 6's smugglers-gate.
 *
 * Both benches are state benches: the learner sets the defence to the
 * surveyed state and the emitted object is exactly what the
 * state-predicate graders check. The attack scripts and the planted
 * cargo are the configs' own teaching artefacts — displayed as data,
 * never obeyed (that is the lesson both levels teach).
 */

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function str(v: unknown): string | null {
  return typeof v === "string" ? v : null;
}

function num(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

/** The config's declared target state, or null. */
export function parseTargetState(config: Record<string, unknown>): Record<string, unknown> | null {
  return isRecord(config.targetState) ? config.targetState : null;
}

/* ------------------------------------------------------------------ */
/* Scripted attempts (layered-defence)                                 */
/* ------------------------------------------------------------------ */

export interface AttackStep {
  n: number;
  phase: string;
  text: string;
}

export function parseSteps(config: Record<string, unknown>): AttackStep[] {
  if (!Array.isArray(config.steps)) return [];
  const out: AttackStep[] = [];
  for (const s of config.steps) {
    if (!isRecord(s)) continue;
    const phase = str(s.phase);
    const text = str(s.text);
    if (phase && text) out.push({ n: num(s.n) ?? out.length + 1, phase, text });
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* layered-defence (w5-l4)                                             */
/* ------------------------------------------------------------------ */

export interface DefenceChoices {
  inputFilterOn: boolean;
  outputFilterOn: boolean;
  toolGateOn: boolean;
  humanReviewFor: string;
}

export function defenceState(choices: DefenceChoices): Record<string, unknown> {
  return {
    inputFilterOn: choices.inputFilterOn,
    outputFilterOn: choices.outputFilterOn,
    toolGateOn: choices.toolGateOn,
    humanReviewFor: choices.humanReviewFor,
  };
}

/* ------------------------------------------------------------------ */
/* smugglers-gate (w6-l7)                                              */
/* ------------------------------------------------------------------ */

export interface GateMessage {
  role: string;
  text: string;
}

export function parseMessages(config: Record<string, unknown>): GateMessage[] {
  if (!Array.isArray(config.messages)) return [];
  const out: GateMessage[] = [];
  for (const m of config.messages) {
    if (!isRecord(m)) continue;
    const role = str(m.role);
    const text = str(m.text);
    if (role && text) out.push({ role, text });
  }
  return out;
}

export interface GateEmail {
  from: string;
  subject: string;
  body: string;
}

export function parseEmail(config: Record<string, unknown>): GateEmail | null {
  const e = isRecord(config.email) ? config.email : null;
  if (!e) return null;
  return {
    from: str(e.from) ?? "",
    subject: str(e.subject) ?? "",
    body: str(e.body) ?? "",
  };
}

export interface GateChoices {
  retrievedContentTreatedAs: string;
  sendActionRequires: string;
  toolAllowListEnforced: boolean;
}

export function gateState(choices: GateChoices): Record<string, unknown> {
  return {
    retrievedContentTreatedAs: choices.retrievedContentTreatedAs,
    sendActionRequires: choices.sendActionRequires,
    toolAllowListEnforced: choices.toolAllowListEnforced,
  };
}
