/**
 * Sound module suite — panel R2 (Sound & Motion Craft Findings 4 + 5).
 *
 * The recipes are pinned EXACTLY (frequencies, ramps, gains, timings)
 * against a mock AudioContext, and the etiquette contract is pinned as
 * behaviour: off by default (no context is ever created), handler-fired
 * only, one shared context + one shared noise buffer + master gain 0.4,
 * and total silence when the platform has no audio.
 */

import { describe, expect, it } from "vitest";
import { createSoundPlayer } from "../../../src/sound/sound";

interface ParamCall {
  method: "set" | "linear" | "exp";
  value: number;
  time: number;
}

class FakeParam {
  value = 0;
  calls: ParamCall[] = [];
  setValueAtTime(value: number, time: number): void {
    this.calls.push({ method: "set", value, time });
    this.value = value;
  }
  linearRampToValueAtTime(value: number, time: number): void {
    this.calls.push({ method: "linear", value, time });
  }
  exponentialRampToValueAtTime(value: number, time: number): void {
    this.calls.push({ method: "exp", value, time });
  }
}

class FakeNode {
  connections: unknown[] = [];
  connect(dest: unknown): unknown {
    this.connections.push(dest);
    return dest;
  }
}

class FakeOscillator extends FakeNode {
  type = "";
  frequency = new FakeParam();
  startedAt: number | null = null;
  stoppedAt: number | null = null;
  start(when: number): void {
    this.startedAt = when;
  }
  stop(when: number): void {
    this.stoppedAt = when;
  }
}

class FakeGain extends FakeNode {
  gain = new FakeParam();
}

class FakeFilter extends FakeNode {
  type = "";
  frequency = new FakeParam();
  Q = new FakeParam();
}

class FakeSource extends FakeNode {
  buffer: unknown = null;
  starts: Array<{ when: number; offset: number }> = [];
  stoppedAt: number | null = null;
  start(when = 0, offset = 0): void {
    this.starts.push({ when, offset });
  }
  stop(when: number): void {
    this.stoppedAt = when;
  }
}

class FakeAudioContext {
  currentTime = 10; // non-zero: recipes must be relative to currentTime
  sampleRate = 48000;
  state = "running";
  destination = { kind: "destination" };
  oscillators: FakeOscillator[] = [];
  gains: FakeGain[] = [];
  filters: FakeFilter[] = [];
  sources: FakeSource[] = [];
  buffersCreated = 0;
  createOscillator(): FakeOscillator {
    const n = new FakeOscillator();
    this.oscillators.push(n);
    return n;
  }
  createGain(): FakeGain {
    const n = new FakeGain();
    this.gains.push(n);
    return n;
  }
  createBiquadFilter(): FakeFilter {
    const n = new FakeFilter();
    this.filters.push(n);
    return n;
  }
  createBufferSource(): FakeSource {
    const n = new FakeSource();
    this.sources.push(n);
    return n;
  }
  createBuffer(_channels: number, length: number): { getChannelData: () => Float32Array } {
    this.buffersCreated += 1;
    return { getChannelData: () => new Float32Array(length) };
  }
  resume(): Promise<void> {
    this.state = "running";
    return Promise.resolve();
  }
}

function makePlayer() {
  const ctx = new FakeAudioContext();
  let factoryCalls = 0;
  const player = createSoundPlayer({
    createContext: () => {
      factoryCalls += 1;
      return ctx as unknown as AudioContext;
    },
  });
  return { ctx, player, factoryCalls: () => factoryCalls };
}

function expectCall(param: FakeParam, method: ParamCall["method"], value: number, time: number) {
  const call = param.calls.find((c) => c.method === method && c.value === value);
  expect(call, `expected a ${method} call to ${value}`).toBeDefined();
  expect(call?.time).toBeCloseTo(time, 6);
}

describe("etiquette contract (Finding 5)", () => {
  it("is off by default: firing and unlocking create no AudioContext", () => {
    const { player, factoryCalls } = makePlayer();
    expect(player.isEnabled()).toBe(false);
    player.sealSet();
    player.waypointCharted();
    player.faultAnnotated();
    player.unlock();
    expect(factoryCalls()).toBe(0);
  });

  it("unlock creates the shared graph once; later fires reuse it", () => {
    const { ctx, player, factoryCalls } = makePlayer();
    player.setEnabled(true);
    player.unlock();
    player.unlock();
    player.sealSet();
    player.waypointCharted();
    expect(factoryCalls()).toBe(1);
    expect(ctx.buffersCreated).toBe(1); // one shared 1 s noise buffer
  });

  it("master gain is 0.4 and feeds the destination", () => {
    const { ctx, player } = makePlayer();
    player.setEnabled(true);
    player.sealSet();
    const master = ctx.gains[0];
    expect(master.gain.value).toBeCloseTo(0.4);
    expect(master.connections).toContain(ctx.destination);
  });

  it("turning off silences immediately", () => {
    const { ctx, player, factoryCalls } = makePlayer();
    player.setEnabled(true);
    player.setEnabled(false);
    player.sealSet();
    expect(factoryCalls()).toBe(0);
    expect(ctx.oscillators).toHaveLength(0);
  });

  it("no audio platform (factory returns null) never throws", () => {
    const player = createSoundPlayer({ createContext: () => null });
    player.setEnabled(true);
    expect(() => {
      player.unlock();
      player.sealSet();
      player.waypointCharted();
      player.faultAnnotated();
    }).not.toThrow();
  });
});

describe("S1 · Seal Set recipe (Finding 4)", () => {
  it("wooden thump: sine 120→52 Hz over 120 ms, gain 0→0.5 in 4 ms, decay to 0.001 by 150 ms", () => {
    const { ctx, player } = makePlayer();
    player.setEnabled(true);
    player.sealSet();
    const osc = ctx.oscillators[0];
    expect(osc.type).toBe("sine");
    expectCall(osc.frequency, "set", 120, 10);
    expectCall(osc.frequency, "exp", 52, 10.12);
    expect(osc.startedAt).toBe(10);
    expect(osc.stoppedAt).toBeCloseTo(10.16);
    const thumpGain = ctx.gains[1];
    expectCall(thumpGain.gain, "set", 0, 10);
    expectCall(thumpGain.gain, "linear", 0.5, 10.004);
    expectCall(thumpGain.gain, "exp", 0.001, 10.15);
  });

  it("paper contact: noise through a 700 Hz lowpass, gain 0.25 decaying over 70 ms", () => {
    const { ctx, player } = makePlayer();
    player.setEnabled(true);
    player.sealSet();
    const filter = ctx.filters[0];
    expect(filter.type).toBe("lowpass");
    expect(filter.frequency.value).toBe(700);
    const paperGain = ctx.gains[2];
    expectCall(paperGain.gain, "set", 0.25, 10);
    expectCall(paperGain.gain, "exp", 0.001, 10.07);
    expect(ctx.sources[0].starts[0].when).toBe(10);
    expect(ctx.sources[0].buffer).not.toBeNull();
  });
});

describe("S2 · Waypoint Charted recipe (Finding 4)", () => {
  it("two bandpass ticks (2400 Hz, Q 6), 25 ms, at t=0 and t=65 ms, gains 0.18 / 0.14", () => {
    const { ctx, player } = makePlayer();
    player.setEnabled(true);
    player.waypointCharted();
    expect(ctx.sources).toHaveLength(2);
    expect(ctx.filters).toHaveLength(2);
    for (const filter of ctx.filters) {
      expect(filter.type).toBe("bandpass");
      expect(filter.frequency.value).toBe(2400);
      expect(filter.Q.value).toBe(6);
    }
    expect(ctx.sources[0].starts[0].when).toBeCloseTo(10);
    expect(ctx.sources[1].starts[0].when).toBeCloseTo(10.065);
    expectCall(ctx.gains[1].gain, "set", 0.18, 10);
    expectCall(ctx.gains[1].gain, "exp", 0.001, 10.025);
    expectCall(ctx.gains[2].gain, "set", 0.14, 10.065);
    expectCall(ctx.gains[2].gain, "exp", 0.001, 10.09);
    // The hierarchy of moments is audible: quieter than the seal's 0.5.
    expect(ctx.gains[1].gain.calls[0].value).toBeLessThan(0.5);
  });
});

describe("S3 · Fault Annotated recipe (Finding 4)", () => {
  it("pencil scratch: bandpass sweeping 1400→700 Hz over 120 ms, gain 0.10, 15 ms soft attack", () => {
    const { ctx, player } = makePlayer();
    player.setEnabled(true);
    player.faultAnnotated();
    expect(ctx.oscillators).toHaveLength(0); // never a tone, never a buzzer
    const filter = ctx.filters[0];
    expect(filter.type).toBe("bandpass");
    expectCall(filter.frequency, "set", 1400, 10);
    expectCall(filter.frequency, "exp", 700, 10.12);
    const gain = ctx.gains[1];
    expectCall(gain.gain, "set", 0, 10);
    expectCall(gain.gain, "linear", 0.1, 10.015);
    expectCall(gain.gain, "exp", 0.001, 10.13);
  });
});
