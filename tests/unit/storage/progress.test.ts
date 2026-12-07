import { describe, expect, it } from "vitest";
import {
  BACKUP_KEY,
  MAIN_KEY,
  buildExportEnvelope,
  createFreshProgress,
  createProgressStore,
  migrateToCurrent,
  normalizeProgress,
} from "../../../src/storage/progress";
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
