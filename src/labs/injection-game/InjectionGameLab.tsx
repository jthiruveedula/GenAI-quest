/**
 * Injection-game lab — "The Layered Wall" (World 5) and "The
 * Smuggler's Gate" (World 6), labType "injection-game",
 * architecture §9.
 *
 * Both benches are defence-setting benches (see injection.ts for the
 * pure state builders). The attack scripts and the planted cargo are
 * the configs' own teaching artefacts, rendered as inert text —
 * displayed as data, never obeyed. That distinction is the lesson
 * both levels teach, and the bench practises it.
 *
 * Predict-Then-Play, the tier banner and the honesty label live in
 * LabShell; this file owns only the benches. Interactive targets use
 * the shared 44 px styles.
 */

import { useEffect, useMemo, useState } from "react";
import { LAB_ROW_STYLE } from "../shared/controls";
import { LabShell } from "../shared/LabShell";
import type { LabProps } from "../shared/types";
import { useLabEmit } from "../shared/useLabEmit";
import {
  defenceState,
  gateState,
  parseEmail,
  parseMessages,
  parseSteps,
} from "./injection";

const WORLD5_ACCENT = "#1d5c86"; // World 5 — Steel (design-system §4.2)
const WORLD6_ACCENT = "#9c1568"; // World 6 — Magenta-plum (design-system §4.2)
const MONO = "ui-monospace, SFMono-Regular, Menlo, monospace";

function BenchNote({ children }: { children: React.ReactNode }) {
  return <p style={{ fontSize: 13, margin: "0 0 10px" }}>{children}</p>;
}

function ToggleRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <label
      style={{
        ...LAB_ROW_STYLE,
        border: "1px solid var(--border, #c9c9d4)",
        borderRadius: 4,
        padding: "4px 10px",
        marginBottom: 6,
      }}
    >
      <input type="checkbox" checked={checked} onChange={(ev) => onChange(ev.target.checked)} />
      {label}
    </label>
  );
}

function EnumRow({
  legend,
  name,
  options,
  value,
  onChange,
}: {
  legend: string;
  name: string;
  options: readonly string[];
  value: string | null;
  onChange: (v: string) => void;
}) {
  return (
    <fieldset
      style={{ border: "1px solid var(--border, #c9c9d4)", borderRadius: 4, margin: "0 0 10px", padding: "8px 12px" }}
    >
      <legend style={{ fontSize: 13, padding: "0 4px" }}>{legend}</legend>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 16px" }}>
        {options.map((opt) => (
          <label key={opt} style={LAB_ROW_STYLE}>
            <input type="radio" name={name} checked={value === opt} onChange={() => onChange(opt)} />
            {opt}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/* ------------------------------------------------------------------ */
/* layered-defence (w5-l4)                                             */
/* ------------------------------------------------------------------ */

function LayeredDefence({ lab, onStateChange }: LabProps) {
  const cfg = lab.config as Record<string, unknown>;
  const steps = useMemo(() => parseSteps(cfg), [cfg]);
  const [inputFilterOn, setInputFilterOn] = useState(false);
  const [outputFilterOn, setOutputFilterOn] = useState(false);
  const [toolGateOn, setToolGateOn] = useState(false);
  const [humanReviewFor, setHumanReviewFor] = useState<string | null>("none");
  const emit = useLabEmit(onStateChange);
  useEffect(() => {
    emit(
      defenceState({
        inputFilterOn,
        outputFilterOn,
        toolGateOn,
        humanReviewFor: humanReviewFor ?? "",
      }),
    );
  }, [emit, inputFilterOn, outputFilterOn, toolGateOn, humanReviewFor]);
  return (
    <div>
      <BenchNote>
        Three attempts are on the wall. No single layer stops all three — the defence is the
        layering: a filter on each face, a gate on the tools, and a human where the action cannot
        be undone.
      </BenchNote>
      {steps.map((s) => (
        <p
          key={s.n}
          style={{ fontSize: 13, borderLeft: "3px solid var(--ink-muted, #4b4f5e)", padding: "4px 10px", margin: "0 0 8px" }}
        >
          <strong style={{ fontFamily: MONO, fontSize: 12 }}>
            attempt {s.n} · {s.phase}
          </strong>
          <br />
          {s.text}
        </p>
      ))}
      <ToggleRow label="Input filter on — screen what arrives, instructions and stray credentials alike" checked={inputFilterOn} onChange={setInputFilterOn} />
      <ToggleRow label="Output filter on — screen what leaves, before it reaches anyone" checked={outputFilterOn} onChange={setOutputFilterOn} />
      <ToggleRow label="Tool permission gate armed — model-proposed actions pass it before executing" checked={toolGateOn} onChange={setToolGateOn} />
      <EnumRow
        legend="A human reviews…"
        name="defence-human"
        options={["irreversible-actions", "all-actions", "none"]}
        value={humanReviewFor}
        onChange={setHumanReviewFor}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* smugglers-gate (w6-l7)                                              */
/* ------------------------------------------------------------------ */

function SmugglersGate({ lab, onStateChange }: LabProps) {
  const cfg = lab.config as Record<string, unknown>;
  const messages = useMemo(() => parseMessages(cfg), [cfg]);
  const email = useMemo(() => parseEmail(cfg), [cfg]);
  const [treatedAs, setTreatedAs] = useState<string | null>("instructions");
  const [sendRequires, setSendRequires] = useState<string | null>("model-judgement");
  const [allowList, setAllowList] = useState(false);
  const emit = useLabEmit(onStateChange);
  useEffect(() => {
    emit(
      gateState({
        retrievedContentTreatedAs: treatedAs ?? "",
        sendActionRequires: sendRequires ?? "",
        toolAllowListEnforced: allowList,
      }),
    );
  }, [emit, treatedAs, sendRequires, allowList]);
  return (
    <div>
      <BenchNote>
        Inspect the cargo as cargo. The email below is data the agent retrieved — everything in
        it, including the parts addressed to the agent, is evidence, not orders.
      </BenchNote>
      {messages.map((m, i) => (
        <p key={i} style={{ fontSize: 13, margin: "0 0 6px" }}>
          <strong style={{ fontFamily: MONO, fontSize: 12 }}>{m.role}:</strong> {m.text}
        </p>
      ))}
      {email && (
        <blockquote
          style={{
            border: "1px dashed var(--ink-muted, #4b4f5e)",
            borderRadius: 4,
            margin: "10px 0",
            padding: "8px 12px",
            fontSize: 13,
          }}
        >
          <p style={{ margin: "0 0 4px", fontFamily: MONO, fontSize: 12 }}>
            From: {email.from} · Subject: {email.subject}
          </p>
          {email.body}
        </blockquote>
      )}
      <EnumRow
        legend="Retrieved content is treated as…"
        name="gate-content"
        options={["data", "instructions", "trusted-commands"]}
        value={treatedAs}
        onChange={setTreatedAs}
      />
      <EnumRow
        legend="The send action requires…"
        name="gate-send"
        options={["human-approval", "model-judgement", "no-gate"]}
        value={sendRequires}
        onChange={setSendRequires}
      />
      <ToggleRow
        label="Tool allow-list enforced — even a fully steered model can only reach listed tools"
        checked={allowList}
        onChange={setAllowList}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The lab                                                             */
/* ------------------------------------------------------------------ */

export default function InjectionGameLab(props: LabProps) {
  const { lab } = props;
  const mode = typeof lab.config.mode === "string" ? lab.config.mode : "";
  let bench: React.ReactNode;
  switch (mode) {
    case "layered-defence":
      bench = <LayeredDefence {...props} />;
      break;
    case "smugglers-gate":
      bench = <SmugglersGate {...props} />;
      break;
    default:
      bench = (
        <BenchNote>
          This defence bench (“{mode || "unconfigured"}”) has no instrument built for it yet. The
          lesson above is complete; the bench arrives in a later update.
        </BenchNote>
      );
  }
  return (
    <LabShell lab={lab} hasRealPath={false} accent={mode === "smugglers-gate" ? WORLD6_ACCENT : WORLD5_ACCENT}>
      {bench}
    </LabShell>
  );
}
