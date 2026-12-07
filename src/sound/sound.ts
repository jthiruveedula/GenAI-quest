/**
 * Sound — the Atlas's one instrument: paper, wood, and ink.
 *
 * Creative Panel R2, Sound & Motion Craft Finding 4 (recipes) and
 * Finding 5 (the etiquette contract), adopted in r2-synthesis.md.
 * Exactly THREE synthesised sounds exist in M1; a fourth slot is
 * reserved (Finding 4, S4) and stays unassigned until a moment earns
 * it. One-in-one-out: any future sound must retire one of these.
 *
 * The etiquette contract, enforced by this module's shape:
 *  1. OFF by default. `settings.sound` starts "off"; the player starts
 *     disabled and fire functions are no-ops until `setEnabled(true)`.
 *     Nothing here is ever introduced by a modal or first-run prompt.
 *  2. Gesture-unlocked, always. The AudioContext is created/resumed
 *     only from `unlock()` or a fire function — both are called from
 *     pointer/key event handlers by contract, never on page load,
 *     route change, or from a React effect.
 *  3. Handler-fired only. Callers fire from the code path that CAUSED
 *     the event (the seal-set handler, the grade handler) — never from
 *     an effect watching state, so re-renders and reloads stay silent.
 *  4. Independent axes. Sound opt-in and reduced-motion are separate
 *     settings; this module knows nothing about motion.
 *  5. Nothing ambient. No loops, no beds, no hover/route/XP sounds.
 *
 * All recipes share one AudioContext, one generated 1 s white-noise
 * buffer, and one master GainNode at 0.4; no single sound peaks above
 * ≈ −12 dBFS. Zero audio assets, zero imports beyond the platform.
 */

export interface SoundPlayer {
  /** The settings toggle's write path. Turning off silences immediately. */
  setEnabled(value: boolean): void;
  isEnabled(): boolean;
  /**
   * Create/resume the context. Call from a pointer or key handler
   * (e.g. Press Your Seal's pointerdown, the settings toggle itself) —
   * browser autoplay policy makes the gesture mandatory, not polite.
   * No-op while disabled: a learner who never opts in never pays for
   * an AudioContext.
   */
  unlock(): void;
  /** S1 · "Seal Set" — a Press Your Seal hold completes. */
  sealSet(): void;
  /** S2 · "Waypoint Charted" — a level/challenge pass. */
  waypointCharted(): void;
  /** S3 · "Fault Annotated" — a challenge fail (a margin note, not an error). */
  faultAnnotated(): void;
}

export interface SoundPlayerDeps {
  /** Injectable for tests; defaults to the platform AudioContext. */
  createContext: () => AudioContext | null;
}

function defaultCreateContext(): AudioContext | null {
  try {
    const Ctor =
      globalThis.AudioContext ??
      (globalThis as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    return Ctor ? new Ctor() : null;
  } catch {
    return null; // no audio on this platform — silence is a valid state
  }
}

/** Master level for every sound (Finding 4: master gain 0.4). */
const MASTER_GAIN = 0.4;

export function createSoundPlayer(
  deps: SoundPlayerDeps = { createContext: defaultCreateContext },
): SoundPlayer {
  let enabled = false;
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let noiseBuffer: AudioBuffer | null = null;

  /**
   * Build (once) and return the shared graph: context → master gain →
   * destination, plus the shared 1 s white-noise buffer. Resumes a
   * suspended context. Returns null when audio is unavailable.
   */
  function ensureGraph(): AudioContext | null {
    if (ctx !== null) {
      if (ctx.state === "suspended") void ctx.resume();
      return ctx;
    }
    const created = deps.createContext();
    if (created === null) return null;
    ctx = created;
    master = ctx.createGain();
    master.gain.value = MASTER_GAIN;
    master.connect(ctx.destination);
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  }

  /** A fresh buffer source over the shared noise buffer, random offset. */
  function noiseSource(c: AudioContext): AudioBufferSourceNode {
    const src = c.createBufferSource();
    src.buffer = noiseBuffer;
    return src;
  }

  function noiseOffset(): number {
    // Random read offset so repeated ticks never phase identically;
    // the buffer is 1 s and no sound reads more than ~0.15 s.
    return Math.random() * 0.8;
  }

  function sealSet(): void {
    if (!enabled) return;
    const c = ensureGraph();
    if (c === null || master === null) return;
    const t = c.currentTime;

    // (a) The wooden thump: sine 120 Hz → 52 Hz over 120 ms; gain
    // 0 → 0.5 in 4 ms, exponential decay to 0.001 by 150 ms.
    const osc = c.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(120, t);
    osc.frequency.exponentialRampToValueAtTime(52, t + 0.12);
    const thumpGain = c.createGain();
    thumpGain.gain.setValueAtTime(0, t);
    thumpGain.gain.linearRampToValueAtTime(0.5, t + 0.004);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    osc.connect(thumpGain);
    thumpGain.connect(master);
    osc.start(t);
    osc.stop(t + 0.16);

    // (b) Paper contact: noise burst through a 700 Hz lowpass, gain
    // 0.25 decaying over 70 ms.
    const src = noiseSource(c);
    const lowpass = c.createBiquadFilter();
    lowpass.type = "lowpass";
    lowpass.frequency.value = 700;
    const paperGain = c.createGain();
    paperGain.gain.setValueAtTime(0.25, t);
    paperGain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    src.connect(lowpass);
    lowpass.connect(paperGain);
    paperGain.connect(master);
    src.start(t, noiseOffset());
    src.stop(t + 0.08);
  }

  function waypointCharted(): void {
    if (!enabled) return;
    const c = ensureGraph();
    if (c === null || master === null) return;
    const t = c.currentTime;

    // A check mark drawn in two strokes: noise ticks through a 2400 Hz
    // bandpass (Q 6), 25 ms each, at t = 0 and t = 65 ms, gains
    // 0.18 / 0.14 — deliberately smaller than the Seal Set.
    const ticks: ReadonlyArray<{ at: number; gain: number }> = [
      { at: 0, gain: 0.18 },
      { at: 0.065, gain: 0.14 },
    ];
    for (const tick of ticks) {
      const start = t + tick.at;
      const src = noiseSource(c);
      const bandpass = c.createBiquadFilter();
      bandpass.type = "bandpass";
      bandpass.frequency.value = 2400;
      bandpass.Q.value = 6;
      const tickGain = c.createGain();
      tickGain.gain.setValueAtTime(tick.gain, start);
      tickGain.gain.exponentialRampToValueAtTime(0.001, start + 0.025);
      src.connect(bandpass);
      bandpass.connect(tickGain);
      tickGain.connect(master);
      src.start(start, noiseOffset());
      src.stop(start + 0.03);
    }
  }

  function faultAnnotated(): void {
    if (!enabled) return;
    const c = ensureGraph();
    if (c === null || master === null) return;
    const t = c.currentTime;

    // A pencil scratch, not a buzzer: noise through a bandpass sweeping
    // 1400 Hz → 700 Hz over 120 ms, gain 0.10 with a 15 ms soft attack.
    // (The recipe fixes no Q; 1 keeps the scratch broad and papery.)
    const src = noiseSource(c);
    const bandpass = c.createBiquadFilter();
    bandpass.type = "bandpass";
    bandpass.frequency.setValueAtTime(1400, t);
    bandpass.frequency.exponentialRampToValueAtTime(700, t + 0.12);
    bandpass.Q.value = 1;
    const scratchGain = c.createGain();
    scratchGain.gain.setValueAtTime(0, t);
    scratchGain.gain.linearRampToValueAtTime(0.1, t + 0.015);
    scratchGain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    src.connect(bandpass);
    bandpass.connect(scratchGain);
    scratchGain.connect(master);
    src.start(t, noiseOffset());
    src.stop(t + 0.14);
  }

  return {
    setEnabled(value: boolean) {
      enabled = value;
    },
    isEnabled: () => enabled,
    unlock() {
      if (!enabled) return;
      ensureGraph();
    },
    sealSet,
    waypointCharted,
    faultAnnotated,
  };
}

/* ------------------------------------------------------------------ */
/* App-wide singleton — wired to settings by ProgressProvider.         */
/* Fire functions are exported for the handler call sites (Seal,       */
/* graders) that later waves wire up; this wave ships the module,      */
/* the settings field, and the toggle.                                 */
/* ------------------------------------------------------------------ */

const defaultPlayer = createSoundPlayer();

export const setSoundEnabled = (value: boolean): void =>
  defaultPlayer.setEnabled(value);
export const isSoundEnabled = (): boolean => defaultPlayer.isEnabled();
export const unlockAudio = (): void => defaultPlayer.unlock();
export const playSealSet = (): void => defaultPlayer.sealSet();
export const playWaypointCharted = (): void => defaultPlayer.waypointCharted();
export const playFaultAnnotated = (): void => defaultPlayer.faultAnnotated();
