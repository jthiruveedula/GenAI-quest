/**
 * swToastKind — v1.0.1 defect 5 (false offline toast).
 *
 * The live defect: on first load WHILE ONLINE an offline-flavoured
 * toast appeared. The decision matrix now guarantees: the offline
 * notice only when actually offline; the "downloaded" announcement
 * never while offline; the update prompt yields to the offline
 * notice but is otherwise connectivity-independent.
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

  it("the offline notice outranks a pending update while offline", () => {
    expect(swToastKind({ ...base, online: false, needRefresh: true })).toBe("offline");
  });

  it("online + update pending: the refresh prompt (unchanged behaviour)", () => {
    expect(swToastKind({ ...base, needRefresh: true, offlineReady: true })).toBe("refresh");
  });

  it("online and quiet: no toast at all", () => {
    expect(swToastKind(base)).toBeNull();
  });
});
