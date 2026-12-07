/**
 * swToastKind — v1.0.1 defect 5 (false offline toast), precedence
 * amended v1.2.1.
 *
 * The live defect: on first load WHILE ONLINE an offline-flavoured
 * toast appeared. The decision matrix guarantees: the offline
 * notice only when actually offline; the "downloaded" announcement
 * never while offline. v1.2.1 amendment: the UPDATE prompt now
 * outranks both — on the stale-build crash it sat behind the
 * downloaded announcement while the old shell dead-ended, and the
 * restart it offers is precisely the stale build's recovery path.
 */

import { describe, expect, it } from "vitest";
import { swToastKind, type SwToastInput } from "../../../src/components/sw-toast";

const base: SwToastInput = {
  needRefresh: false,
  offlineReady: false,
  online: true,
  offlineDismissed: false,
};

describe("swToastKind", () => {
  it("first load while online with the SW ready: the announcement, in its truthful context", () => {
    expect(swToastKind({ ...base, offlineReady: true })).toBe("ready");
  });

  it("while OFFLINE the announcement is suppressed — the offline notice shows instead", () => {
    expect(swToastKind({ ...base, online: false, offlineReady: true })).toBe("offline");
  });

  it("offline with nothing else pending: the offline notice", () => {
    expect(swToastKind({ ...base, online: false })).toBe("offline");
  });

  it("a dismissed offline notice stays dismissed for that episode", () => {
    expect(swToastKind({ ...base, online: false, offlineDismissed: true })).toBeNull();
  });

  it("a pending update outranks the offline notice (v1.2.1: the update is the recovery path)", () => {
    expect(swToastKind({ ...base, online: false, needRefresh: true })).toBe("refresh");
  });

  it("a pending update outranks the downloaded announcement in every state", () => {
    expect(
      swToastKind({ ...base, needRefresh: true, offlineReady: true }),
    ).toBe("refresh");
    expect(
      swToastKind({
        ...base,
        online: false,
        needRefresh: true,
        offlineReady: true,
      }),
    ).toBe("refresh");
  });

  it("online + update pending: the refresh prompt (unchanged behaviour)", () => {
    expect(swToastKind({ ...base, needRefresh: true, offlineReady: true })).toBe("refresh");
  });

  it("online and quiet: no toast at all", () => {
    expect(swToastKind(base)).toBeNull();
  });
});
