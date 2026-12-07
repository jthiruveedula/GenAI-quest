import { describe, expect, it } from "vitest";
import {
  BACKUP_KEY,
  MAIN_KEY,
  MAX_IMPORT_CHARS,
  MAX_XP,
  buildExportEnvelope,
  createFreshProgress,
  createProgressStore,
  migrateToCurrent,
  normalizeProgress,
} from "../../../src/storage/progress";
import { awardReviewBonus } from "../../../src/engine/xp";
import type { PersistenceLike, ProgressV1, StorageLike } from "../../../src/storage/progress";
import v0Fixture from "./fixtures/v0.json";

class FakeStorage implements StorageLike {
  private map = new Map<string, string>();
  failSetWith: Error | null = null;

  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    if (this.failSetWith) throw this.failSetWith;
    this.map.set(key, value);
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
  key(index: number): string | null {
    return [...this.map.keys()][index] ?? null;
  }
  get length(): number {
    return this.map.size;
  }
  keys(): string[] {
    return [...this.map.keys()];
  }
}

const T0 = new Date("2026-12-06T12:00:00.000Z");
const fixedNow = () => new Date(T0.getTime());

function makeStore(storage: StorageLike | null = new FakeStorage()) {
  return { store: createProgressStore({ storage, now: fixedNow }), storage };
}

function sampleProgress(): ProgressV1 {
  const p = createFreshProgress(T0);
  return {
    ...p,
    xp: 140,
    lifetimeXp: 200,
    bossesPassed: ["world-01"],
    levels: {
      "w1-l1": {
        status: "completed",
        labCompleted: true,
        challengePassed: true,
        bestScore01: 1,
        extrasBanked: false,
        attempts: 1,
        completedAt: T0.toISOString(),
        contentVersion: 2,
      },
    },
  };
}

describe("storage: fresh load + save round-trip", () => {
  it("returns a fresh v1 save when storage is empty", () => {
    const { store } = makeStore();
    const p = store.loadProgress();
    expect(p.version).toBe(1);
    expect(p.xp).toBe(0);
    expect(p.lifetimeXp).toBe(0);
    expect(p.streak.freezesBanked).toBe(0);
  });

  it("round-trips a saved progress through a new store instance", () => {
    const storage = new FakeStorage();
    const { store } = makeStore(storage);
    const sample = sampleProgress();
    expect(store.saveProgress(sample).ok).toBe(true);

    const store2 = createProgressStore({ storage, now: fixedNow });
    const loaded = store2.loadProgress();
    expect(loaded.xp).toBe(140);
    expect(loaded.lifetimeXp).toBe(200);
    expect(loaded.bossesPassed).toEqual(["world-01"]);
    expect(loaded.levels["w1-l1"].bestScore01).toBe(1);
  });

  it("stamps updatedAt on every save", () => {
    const storage = new FakeStorage();
    const { store } = makeStore(storage);
    store.saveProgress(sampleProgress());
    const raw = JSON.parse(storage.getItem(MAIN_KEY) as string) as ProgressV1;
    expect(raw.updatedAt).toBe(T0.toISOString());
  });
});

describe("storage: backup rotation + corrupt quarantine", () => {
  it("rotates the previous good save into the backup key on save", () => {
    const storage = new FakeStorage();
    const { store } = makeStore(storage);
    store.saveProgress(sampleProgress());
    const updated = { ...sampleProgress(), xp: 999 };
    store.saveProgress(updated);
    const backup = JSON.parse(storage.getItem(BACKUP_KEY) as string) as ProgressV1;
    expect(backup.xp).toBe(140);
  });

  it("quarantines a corrupt main save and falls back to the backup", () => {
    const storage = new FakeStorage();
    const { store } = makeStore(storage);
    store.saveProgress(sampleProgress());
    store.saveProgress({ ...sampleProgress(), xp: 555 }); // backup now holds xp=140
    storage.setItem(MAIN_KEY, "{not json!!");

    const loaded = store.loadProgress();
    expect(loaded.xp).toBe(140);
    const corruptKeys = storage.keys().filter((k) => k.includes(".corrupt."));
    expect(corruptKeys).toHaveLength(1);
    expect(storage.getItem(corruptKeys[0])).toBe("{not json!!");
    expect(store.lastLoadNote()).toContain("quarantined");
  });

  it("falls back to a fresh save when main and backup are both corrupt", () => {
    const storage = new FakeStorage();
    storage.setItem(MAIN_KEY, "garbage");
    storage.setItem(BACKUP_KEY, "also garbage");
    const { store } = makeStore(storage);
    const loaded = store.loadProgress();
    expect(loaded.version).toBe(1);
    expect(loaded.xp).toBe(0);
    expect(storage.keys().some((k) => k.includes(".corrupt."))).toBe(true);
  });

  it("never backs up a corrupt string over a good backup", () => {
    const storage = new FakeStorage();
    const { store } = makeStore(storage);
    store.saveProgress(sampleProgress());
    store.saveProgress({ ...sampleProgress(), xp: 141 }); // backup now holds xp=140
    storage.setItem(MAIN_KEY, "junk{");
    store.saveProgress({ ...sampleProgress(), xp: 42 });
    const backup = JSON.parse(storage.getItem(BACKUP_KEY) as string) as ProgressV1;
    expect(backup.xp).toBe(140); // unchanged good backup, not the junk
  });
});

describe("storage: migrations", () => {
  it("migrates the v0 fixture to a valid v1 save", () => {
    const migrated = migrateToCurrent(v0Fixture, T0);
    expect(migrated).not.toBeNull();
    const m = migrated as ProgressV1;
    expect(m.version).toBe(1);
    expect(m.xp).toBe(120);
    expect(m.lifetimeXp).toBe(120);
    expect(m.levels["w1-l1"].status).toBe("completed");
    expect(m.levels["w1-l2"].challengePassed).toBe(true);
    expect(m.bossesPassed).toEqual(["world-01"]);
    expect(m.streak.current).toBe(3);
    expect(m.streak.lastActivityDate).toBe("2026-11-30");
    expect(Object.keys(m.badges)).toEqual(["boss-world-01"]);
  });

  it("loads a legacy v0 key by prefix scan, backs it up, and writes v1", () => {
    const storage = new FakeStorage();
    storage.setItem("genai-quest.progress.v0", JSON.stringify(v0Fixture));
    const { store } = makeStore(storage);
    const loaded = store.loadProgress();
    expect(loaded.xp).toBe(120);
    expect(storage.getItem(BACKUP_KEY)).toBe(JSON.stringify(v0Fixture));
    const main = JSON.parse(storage.getItem(MAIN_KEY) as string) as ProgressV1;
    expect(main.version).toBe(1);
    expect(main.xp).toBe(120);
    expect(store.lastLoadNote()).toContain("migrated legacy");
  });

  it("rejects saves from a future version", () => {
    expect(migrateToCurrent({ version: 99 }, T0)).toBeNull();
  });

  it("normalizeProgress fills defaults for added fields but rejects bad core types", () => {
    const filled = normalizeProgress({ version: 1, xp: 5, lifetimeXp: 5 }, T0);
    expect(filled?.settings.theme).toBe("system");
    expect(filled?.levels).toEqual({});
    expect(normalizeProgress({ version: 1, xp: "lots", lifetimeXp: 5 }, T0)).toBeNull();
    expect(normalizeProgress({ version: 1, xp: -1, lifetimeXp: 5 }, T0)).toBeNull();
    expect(normalizeProgress(null, T0)).toBeNull();
  });
});

describe("storage: failure posture (never throws)", () => {
  it("returns quota SaveResult when setItem throws QuotaExceededError", () => {
    const storage = new FakeStorage();
    const quota = new Error("no space");
    quota.name = "QuotaExceededError";
    storage.failSetWith = quota;
    const { store } = makeStore(storage);
    const result = store.saveProgress(sampleProgress());
    expect(result).toEqual({ ok: false, reason: "quota" });
  });

  it("returns unavailable when storage is null, and load still works in-memory", () => {
    const { store } = makeStore(null);
    expect(store.saveProgress(sampleProgress())).toEqual({
      ok: false,
      reason: "unavailable",
    });
    const loaded = store.loadProgress(); // must not throw
    expect(loaded.version).toBe(1);
    expect(loaded.xp).toBe(140); // in-memory copy survives the session
  });
});

describe("storage: debounced save", () => {
  it("coalesces rapid scheduleSaveProgress calls into one write after 250 ms", () => {
    const storage = new FakeStorage();
    let scheduled: { fn: () => void; ms: number } | null = null;
    const store = createProgressStore({
      storage,
      now: fixedNow,
      scheduleTimeout: (fn, ms) => {
        scheduled = { fn, ms };
        return scheduled;
      },
      cancelTimeout: () => {
        scheduled = null;
      },
    });
    store.scheduleSaveProgress({ ...sampleProgress(), xp: 1 });
    store.scheduleSaveProgress({ ...sampleProgress(), xp: 2 });
    expect(storage.getItem(MAIN_KEY)).toBeNull(); // nothing written yet
    expect(scheduled?.ms).toBe(250);
    scheduled?.fn();
    const raw = JSON.parse(storage.getItem(MAIN_KEY) as string) as ProgressV1;
    expect(raw.xp).toBe(2); // latest wins
  });

  it("flushScheduledSave writes immediately", () => {
    const storage = new FakeStorage();
    const store = createProgressStore({
      storage,
      now: fixedNow,
      scheduleTimeout: () => ({}),
      cancelTimeout: () => undefined,
    });
    store.scheduleSaveProgress({ ...sampleProgress(), xp: 77 });
    expect(store.flushScheduledSave()).toEqual({ ok: true });
    const raw = JSON.parse(storage.getItem(MAIN_KEY) as string) as ProgressV1;
    expect(raw.xp).toBe(77);
    expect(store.flushScheduledSave()).toBeNull();
  });
});

describe("storage: export / import / reset", () => {
  it("exports the §6.5 envelope with contentVersionMax", () => {
    const { store } = makeStore();
    store.saveProgress(sampleProgress());
    const parsed = JSON.parse(store.exportProgress()) as {
      app: string;
      kind: string;
      storageVersion: number;
      contentVersionMax: number;
      data: ProgressV1;
    };
    expect(parsed.app).toBe("genai-quest");
    expect(parsed.kind).toBe("progress-export");
    expect(parsed.storageVersion).toBe(1);
    expect(parsed.contentVersionMax).toBe(2);
    expect(parsed.data.xp).toBe(140);
  });

  it("buildExportEnvelope computes max content version (0 when no levels)", () => {
    const env = buildExportEnvelope(createFreshProgress(T0), T0);
    expect(env.contentVersionMax).toBe(0);
  });

  it("imports a valid envelope, backing up the current save first", () => {
    const storage = new FakeStorage();
    const { store } = makeStore(storage);
    store.saveProgress({ ...sampleProgress(), xp: 10 });
    const incoming = buildExportEnvelope({ ...sampleProgress(), xp: 777 }, T0);
    const result = store.importProgress(JSON.stringify(incoming));
    expect(result.ok).toBe(true);
    const backup = JSON.parse(storage.getItem(BACKUP_KEY) as string) as ProgressV1;
    expect(backup.xp).toBe(10);
    expect(store.loadProgress().xp).toBe(777);
  });

  it("rejects bad imports with precise reasons", () => {
    const { store } = makeStore();
    expect(store.importProgress("not json")).toEqual({ ok: false, reason: "invalid-json" });
    const env = buildExportEnvelope(sampleProgress(), T0);
    expect(store.importProgress(JSON.stringify({ ...env, app: "other" }))).toEqual({
      ok: false,
      reason: "wrong-app",
    });
    expect(store.importProgress(JSON.stringify({ ...env, kind: "other" }))).toEqual({
      ok: false,
      reason: "wrong-kind",
    });
    expect(store.importProgress(JSON.stringify({ ...env, storageVersion: 99 }))).toEqual({
      ok: false,
      reason: "unsupported-version",
    });
    expect(store.importProgress(JSON.stringify({ ...env, data: { version: 1, xp: "x" } }))).toEqual(
      { ok: false, reason: "invalid-data" },
    );
  });

  it("imports a v0 envelope through the migration chain", () => {
    const { store } = makeStore();
    const env = {
      app: "genai-quest",
      kind: "progress-export",
      exportedAt: T0.toISOString(),
      storageVersion: 0,
      contentVersionMax: 0,
      data: v0Fixture,
    };
    const result = store.importProgress(JSON.stringify(env));
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.progress.xp).toBe(120);
  });

  it("resetProgress writes a backup, then loads fresh", () => {
    const storage = new FakeStorage();
    const { store } = makeStore(storage);
    store.saveProgress(sampleProgress());
    store.resetProgress();
    const backup = JSON.parse(storage.getItem(BACKUP_KEY) as string) as ProgressV1;
    expect(backup.xp).toBe(140);
    expect(store.loadProgress().xp).toBe(0);
  });
});

describe("storage: recordActivity + persistence", () => {
  it("recordActivity advances the streak via the engine", () => {
    const { store } = makeStore();
    const p = createFreshProgress(T0);
    const day1 = store.recordActivity(p, "lab-attempt", "2026-12-06");
    expect(day1.streak.current).toBe(1);
    const sameDay = store.recordActivity(day1, "challenge-attempt", "2026-12-06");
    expect(sameDay.streak.current).toBe(1);
    const day2 = store.recordActivity(sameDay, "lab-attempt", "2026-12-07");
    expect(day2.streak.current).toBe(2);
    const pageView = store.recordActivity(day2, "other", "2026-12-08");
    expect(pageView.streak.current).toBe(2);
    expect(pageView.streak.lastActivityDate).toBe("2026-12-07");
  });

  it("recordActivity accepts the review kind (R2 Finding 9 contract for M2 /review)", () => {
    const { store } = makeStore();
    const p = createFreshProgress(T0);
    const reviewed = store.recordActivity(p, "review", "2026-12-06");
    expect(reviewed.streak.current).toBe(1);
    expect(reviewed.streak.lastActivityDate).toBe("2026-12-06");
  });

  it("persistence wrappers delegate and swallow failures", async () => {
    const good: PersistenceLike = {
      persisted: () => Promise.resolve(true),
      persist: () => Promise.resolve(true),
    };
    const store = createProgressStore({ storage: new FakeStorage(), now: fixedNow, persistence: good });
    await expect(store.isPersistenceDurable()).resolves.toBe(true);
    await expect(store.requestPersistence()).resolves.toBe(true);

    const bad: PersistenceLike = {
      persisted: () => Promise.reject(new Error("nope")),
      persist: () => Promise.reject(new Error("nope")),
    };
    const store2 = createProgressStore({ storage: new FakeStorage(), now: fixedNow, persistence: bad });
    await expect(store2.isPersistenceDurable()).resolves.toBe(false);
    await expect(store2.requestPersistence()).resolves.toBe(false);

    const store3 = createProgressStore({ storage: new FakeStorage(), now: fixedNow, persistence: null });
    await expect(store3.isPersistenceDurable()).resolves.toBe(false);
  });
});

describe("storage: panel wave — Survey Kit reservation (FULL-4) + Leitner extension (M1-6)", () => {
  it("fresh progress carries the empty Survey Kit and empty Leitner boxes", () => {
    const p = createFreshProgress(T0);
    expect(p.surveyKit).toEqual({ ownedInstrumentIds: [], equippedByWorld: {} });
    expect(p.leitner).toEqual({});
  });

  it("surveyKit survives a save/load round-trip untouched", () => {
    const { store, storage } = makeStore();
    const p: ProgressV1 = {
      ...createFreshProgress(T0),
      surveyKit: {
        ownedInstrumentIds: ["reranker-lens"],
        equippedByWorld: { "world-03": ["reranker-lens", "chunk-ruler"] },
      },
    };
    expect(store.saveProgress(p)).toEqual({ ok: true });
    const loaded = store.loadProgress();
    expect(loaded.surveyKit).toEqual(p.surveyKit);
    expect(storage.getItem(MAIN_KEY)).toContain("reranker-lens");
  });

  it("a v1 save written before the surveyKit field existed loads with the empty default (filled, not migrated)", () => {
    const legacy = createFreshProgress(T0) as unknown as Record<string, unknown>;
    delete legacy.surveyKit;
    const normalized = normalizeProgress(legacy, T0);
    expect(normalized).not.toBeNull();
    expect(normalized?.surveyKit).toEqual({ ownedInstrumentIds: [], equippedByWorld: {} });
    expect(normalized?.version).toBe(1); // still v1 — no migration was needed
  });

  it("a structurally wrong surveyKit invalidates the save (backup path, not a crash)", () => {
    const broken = {
      ...createFreshProgress(T0),
      surveyKit: { ownedInstrumentIds: "reranker-lens", equippedByWorld: {} },
    };
    expect(normalizeProgress(broken, T0)).toBeNull();
  });

  it("the v0 migration emits the reserved field too", () => {
    const migrated = migrateToCurrent(v0Fixture, T0);
    expect(migrated?.surveyKit).toEqual({ ownedInstrumentIds: [], equippedByWorld: {} });
  });

  it("old-shape leitner entries (box/dueOn only) gain null review fields; extended entries round-trip", () => {
    const legacy = {
      ...createFreshProgress(T0),
      leitner: { tokens: { box: 2, dueOn: "2026-12-07" } },
    };
    const normalized = normalizeProgress(legacy, T0);
    expect(normalized?.leitner["tokens"]).toEqual({
      box: 2,
      dueOn: "2026-12-07",
      lastReviewedOn: null,
      lastBonusOn: null,
    });

    const { store } = makeStore();
    const p: ProgressV1 = {
      ...createFreshProgress(T0),
      leitner: {
        tokens: { box: 3, dueOn: "2026-12-13", lastReviewedOn: "2026-12-06", lastBonusOn: "2026-12-06" },
      },
    };
    expect(store.saveProgress(p)).toEqual({ ok: true });
    expect(store.loadProgress().leitner["tokens"]).toEqual(p.leitner["tokens"]);

    const broken = {
      ...createFreshProgress(T0),
      leitner: { tokens: { box: 3, dueOn: "2026-12-13", lastReviewedOn: 42 } },
    };
    expect(normalizeProgress(broken, T0)).toBeNull();
  });
});

describe("storage: R2 wave — LevelState.extrasBanked (filled within v1, no version bump)", () => {
  it("a v1 save written before extrasBanked existed loads with false (filled, not migrated)", () => {
    const legacy = sampleProgress() as unknown as Record<string, unknown>;
    const levels = legacy.levels as Record<string, Record<string, unknown>>;
    delete levels["w1-l1"].extrasBanked;
    const normalized = normalizeProgress(legacy, T0);
    expect(normalized).not.toBeNull();
    expect(normalized?.version).toBe(1); // still v1 — §6.4 fill, no migration
    expect(normalized?.levels["w1-l1"].extrasBanked).toBe(false);
  });

  it("extrasBanked: true round-trips through save/load (banked extras are never lost)", () => {
    const { store } = makeStore();
    const base = sampleProgress();
    const p: ProgressV1 = {
      ...base,
      levels: { "w1-l1": { ...base.levels["w1-l1"], extrasBanked: true } },
    };
    expect(store.saveProgress(p)).toEqual({ ok: true });
    expect(store.loadProgress().levels["w1-l1"].extrasBanked).toBe(true);
  });

  it("a non-boolean extrasBanked is repaired to false, not treated as corruption", () => {
    const broken = sampleProgress() as unknown as Record<string, unknown>;
    const levels = broken.levels as Record<string, Record<string, unknown>>;
    levels["w1-l1"].extrasBanked = "yes";
    const normalized = normalizeProgress(broken, T0);
    expect(normalized?.levels["w1-l1"].extrasBanked).toBe(false);
  });

  it("the v0 migration emits extrasBanked: false on migrated levels", () => {
    const migrated = migrateToCurrent(v0Fixture, T0);
    const states = Object.values(migrated?.levels ?? {});
    expect(states.length).toBeGreaterThan(0);
    for (const s of states) expect(s.extrasBanked).toBe(false);
  });
});

describe("storage: import hardening — size + collection caps (security L-01)", () => {
  it("rejects an import longer than MAX_IMPORT_CHARS before parsing; the current save is untouched", () => {
    const { store } = makeStore();
    expect(store.saveProgress(sampleProgress())).toEqual({ ok: true });
    const env = buildExportEnvelope(sampleProgress(), T0);
    const oversized = JSON.stringify({ ...env, padding: "x".repeat(MAX_IMPORT_CHARS) });
    expect(oversized.length).toBeGreaterThan(MAX_IMPORT_CHARS);
    expect(store.importProgress(oversized)).toEqual({ ok: false, reason: "invalid-data" });
    expect(store.loadProgress().xp).toBe(sampleProgress().xp);
  });

  it("accepts an import at exactly MAX_IMPORT_CHARS and rejects one char over", () => {
    const { store } = makeStore();
    const env = buildExportEnvelope(sampleProgress(), T0);
    const skeleton = JSON.stringify({ ...env, padding: "" });
    const pad = MAX_IMPORT_CHARS - skeleton.length;
    const atCap = JSON.stringify({ ...env, padding: "x".repeat(pad) });
    expect(atCap.length).toBe(MAX_IMPORT_CHARS);
    expect(store.importProgress(atCap).ok).toBe(true);
    const overCap = JSON.stringify({ ...env, padding: "x".repeat(pad + 1) });
    expect(store.importProgress(overCap)).toEqual({ ok: false, reason: "invalid-data" });
  });

  it("rejects a levels record larger than the 54 units that exist", () => {
    const levels: Record<string, unknown> = {};
    for (let i = 0; i < 55; i += 1) levels[`junk-${i}`] = {};
    expect(normalizeProgress({ version: 1, xp: 0, lifetimeXp: 0, levels }, T0)).toBeNull();
  });

  it("rejects over-cap badges, leitner, bossesPassed and survey-kit collections", () => {
    const badges: Record<string, string> = {};
    for (let i = 0; i < 65; i += 1) badges[`badge-${i}`] = T0.toISOString();
    expect(normalizeProgress({ version: 1, xp: 0, lifetimeXp: 0, badges }, T0)).toBeNull();

    const leitner: Record<string, unknown> = {};
    for (let i = 0; i < 513; i += 1) {
      leitner[`concept-${i}`] = { box: 1, dueOn: "2026-12-07" };
    }
    expect(normalizeProgress({ version: 1, xp: 0, lifetimeXp: 0, leitner }, T0)).toBeNull();

    expect(
      normalizeProgress(
        { version: 1, xp: 0, lifetimeXp: 0, bossesPassed: Array(7).fill("world-01") },
        T0,
      ),
    ).toBeNull();

    const surveyKit = {
      ownedInstrumentIds: Array.from({ length: 33 }, (_, i) => `inst-${i}`),
      equippedByWorld: {},
    };
    expect(normalizeProgress({ version: 1, xp: 0, lifetimeXp: 0, surveyKit }, T0)).toBeNull();
  });

  it("rejects thousands of junk keys via the raw-count check, without walking them", () => {
    const leitner: Record<string, unknown> = {};
    for (let i = 0; i < 5000; i += 1) leitner[`junk-${i}`] = null;
    expect(normalizeProgress({ version: 1, xp: 0, lifetimeXp: 0, leitner }, T0)).toBeNull();
  });
});

describe("storage: import hardening — prototype-safe records (security L-02)", () => {
  const ISO = "2026-12-06T12:00:00.000Z";
  const levelState = {
    status: "completed",
    labCompleted: true,
    challengePassed: true,
    bestScore01: 1,
    extrasBanked: false,
    attempts: 1,
    completedAt: ISO,
    contentVersion: 1,
  };

  function expectCleanPrototype(record: Record<string, unknown>, ownKeys: string[]) {
    expect(Object.getPrototypeOf(record)).toBe(Object.prototype);
    expect(Object.prototype.hasOwnProperty.call(record, "__proto__")).toBe(false);
    expect(Object.keys(record).sort()).toEqual([...ownKeys].sort());
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect((Object.prototype as Record<string, unknown>).polluted).toBeUndefined();
  }

  it("__proto__ in levels: prototype untouched, legit entries survive as own keys", () => {
    const raw = JSON.parse(
      `{"version":1,"xp":0,"lifetimeXp":0,"levels":{"__proto__":{"polluted":true},"w1-l1":${JSON.stringify(levelState)}}}`,
    ) as unknown;
    const normalized = normalizeProgress(raw, T0);
    expect(normalized).not.toBeNull();
    expectCleanPrototype(normalized!.levels, ["w1-l1"]);
    expect(normalized!.levels["w1-l1"].bestScore01).toBe(1);
  });

  it("__proto__ in badges: not silently dropped into the prototype, legit badges survive", () => {
    const raw = JSON.parse(
      `{"version":1,"xp":0,"lifetimeXp":0,"badges":{"__proto__":"${ISO}","boss-world-01":"${ISO}"}}`,
    ) as unknown;
    const normalized = normalizeProgress(raw, T0);
    expect(normalized).not.toBeNull();
    expectCleanPrototype(normalized!.badges, ["boss-world-01"]);
  });

  it("__proto__ in hintsUsed and leitner: same guarantees", () => {
    const raw = JSON.parse(
      `{"version":1,"xp":0,"lifetimeXp":0,` +
        `"hintsUsed":{"__proto__":[1],"w1-l1":[1,2]},` +
        `"leitner":{"__proto__":{"box":1,"dueOn":"2026-12-07"},"tokens":{"box":2,"dueOn":"2026-12-07","lastReviewedOn":null,"lastBonusOn":null}}}`,
    ) as unknown;
    const normalized = normalizeProgress(raw, T0);
    expect(normalized).not.toBeNull();
    expectCleanPrototype(normalized!.hintsUsed, ["w1-l1"]);
    expect(normalized!.hintsUsed["w1-l1"]).toEqual([1, 2]);
    expectCleanPrototype(normalized!.leitner, ["tokens"]);
    expect(normalized!.leitner["tokens"].box).toBe(2);
  });

  it("__proto__ in surveyKit.equippedByWorld: same guarantees", () => {
    const raw = JSON.parse(
      `{"version":1,"xp":0,"lifetimeXp":0,"surveyKit":{"ownedInstrumentIds":[],"equippedByWorld":{"__proto__":["x"],"world-01":["lens"]}}}`,
    ) as unknown;
    const normalized = normalizeProgress(raw, T0);
    expect(normalized).not.toBeNull();
    expectCleanPrototype(normalized!.surveyKit.equippedByWorld, ["world-01"]);
    expect(normalized!.surveyKit.equippedByWorld["world-01"]).toEqual(["lens"]);
  });

  it("importProgress end-to-end: a __proto__-laden export imports and pollutes nothing", () => {
    const { store } = makeStore();
    const data = JSON.parse(
      `{"version":1,"xp":5,"lifetimeXp":5,"levels":{"__proto__":{"polluted":true}},"badges":{"__proto__":"${ISO}","boss-world-01":"${ISO}"}}`,
    ) as unknown;
    const json = JSON.stringify({
      app: "genai-quest",
      kind: "progress-export",
      exportedAt: ISO,
      storageVersion: 1,
      contentVersionMax: 0,
      data,
    });
    const result = store.importProgress(json);
    expect(result.ok).toBe(true);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(store.loadProgress().xp).toBe(5);
  });

  it("the v0 migration drops __proto__ and other non-allowlisted ids", () => {
    const v0 = {
      version: 0,
      xp: 10,
      completedLevels: ["__proto__", "w1-l1", "not-a-level"],
      badges: ["__proto__", "boss-world-01"],
      bossesPassed: ["__proto__", "world-01"],
      streak: 1,
      lastActivityDate: "2026-11-30",
    };
    const migrated = migrateToCurrent(v0, T0);
    expect(migrated).not.toBeNull();
    expect(Object.keys(migrated!.levels)).toEqual(["w1-l1"]);
    expect(Object.keys(migrated!.badges)).toEqual(["boss-world-01"]);
    expect(migrated!.bossesPassed).toEqual(["world-01"]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it("constructor/prototype keys are dropped from records too", () => {
    const raw = JSON.parse(
      `{"version":1,"xp":0,"lifetimeXp":0,"badges":{"constructor":"${ISO}","prototype":"${ISO}","budget-hawk":"${ISO}"}}`,
    ) as unknown;
    const normalized = normalizeProgress(raw, T0);
    expect(normalized).not.toBeNull();
    expectCleanPrototype(normalized!.badges, ["budget-hawk"]);
  });
});

describe("storage: domain clamps (security L-03 / code review M-4)", () => {
  it("clamps bestScore01 above 1 to 1, and repairs non-finite scores to 0", () => {
    const base = sampleProgress();
    const over = {
      ...base,
      levels: { "w1-l1": { ...base.levels["w1-l1"], bestScore01: 5 } },
    };
    expect(normalizeProgress(over, T0)?.levels["w1-l1"].bestScore01).toBe(1);
    const inf = {
      ...base,
      levels: { "w1-l1": { ...base.levels["w1-l1"], bestScore01: Number.POSITIVE_INFINITY } },
    };
    expect(normalizeProgress(inf, T0)?.levels["w1-l1"].bestScore01).toBe(0);
    const nan = {
      ...base,
      levels: { "w1-l1": { ...base.levels["w1-l1"], bestScore01: Number.NaN } },
    };
    expect(normalizeProgress(nan, T0)?.levels["w1-l1"].bestScore01).toBe(0);
  });

  it("clamps imported XP near Number.MAX_VALUE to MAX_XP instead of carrying it", () => {
    const normalized = normalizeProgress(
      { version: 1, xp: Number.MAX_VALUE, lifetimeXp: Number.MAX_VALUE },
      T0,
    );
    expect(normalized?.xp).toBe(MAX_XP);
    expect(normalized?.lifetimeXp).toBe(MAX_XP);
  });

  it("rejects non-finite core XP outright (Infinity / NaN make the save invalid)", () => {
    expect(
      normalizeProgress({ version: 1, xp: Number.POSITIVE_INFINITY, lifetimeXp: 0 }, T0),
    ).toBeNull();
    expect(normalizeProgress({ version: 1, xp: 0, lifetimeXp: Number.NaN }, T0)).toBeNull();
  });

  it("the demonstrated overflow chain is dead: max import → award → save → reload stays valid", () => {
    const { store, storage } = makeStore();
    const json = JSON.stringify({
      app: "genai-quest",
      kind: "progress-export",
      exportedAt: T0.toISOString(),
      storageVersion: 1,
      contentVersionMax: 0,
      data: { version: 1, xp: Number.MAX_VALUE, lifetimeXp: Number.MAX_VALUE },
    });
    const imported = store.importProgress(json);
    expect(imported.ok).toBe(true);
    if (!imported.ok) return;
    expect(imported.progress.lifetimeXp).toBe(MAX_XP);

    const awarded = awardReviewBonus(imported.progress);
    expect(Number.isFinite(awarded.lifetimeXp)).toBe(true);
    expect(awarded.lifetimeXp).toBe(MAX_XP);

    expect(store.saveProgress(awarded)).toEqual({ ok: true });
    const storedRaw = (storage as FakeStorage).getItem(MAIN_KEY);
    const stored = JSON.parse(storedRaw!) as { lifetimeXp: unknown };
    // Before the fix this was null: JSON.stringify(Infinity) → null,
    // and the next load rejected the save it had just written.
    expect(typeof stored.lifetimeXp).toBe("number");
    expect(store.loadProgress().lifetimeXp).toBe(MAX_XP);
  });

  it("floors fractional XP and streak counters (counters are whole units)", () => {
    const normalized = normalizeProgress(
      {
        version: 1,
        xp: 10.9,
        lifetimeXp: 20.5,
        streak: {
          lastActivityDate: "2026-12-06",
          current: 3.7,
          longest: 9.2,
          freezesBanked: 1.5,
          freezesUsed: [],
        },
      },
      T0,
    );
    expect(normalized?.xp).toBe(10);
    expect(normalized?.lifetimeXp).toBe(20);
    expect(normalized?.streak.current).toBe(3);
    expect(normalized?.streak.longest).toBe(9);
    expect(normalized?.streak.freezesBanked).toBe(1);
  });

  it("repairs out-of-shape date strings instead of carrying them", () => {
    const base = sampleProgress();
    const normalized = normalizeProgress(
      {
        ...base,
        createdAt: "not a timestamp",
        streak: { ...base.streak, lastActivityDate: "yesterday" },
        levels: { "w1-l1": { ...base.levels["w1-l1"], completedAt: "soon" } },
      },
      T0,
    );
    expect(normalized?.createdAt).toBe(T0.toISOString()); // fell back to the fresh default
    expect(normalized?.streak.lastActivityDate).toBe("");
    expect(normalized?.levels["w1-l1"].completedAt).toBeNull();
  });

  it("a leitner entry with a non-date dueOn is structurally wrong (save rejected)", () => {
    const broken = {
      version: 1,
      xp: 0,
      lifetimeXp: 0,
      leitner: { tokens: { box: 1, dueOn: "next week" } },
    };
    expect(normalizeProgress(broken, T0)).toBeNull();
  });
});
