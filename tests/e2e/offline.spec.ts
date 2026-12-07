import { test, expect } from "@playwright/test";
import { LEVEL_ONE_URL } from "./helpers";

/**
 * M1-T11 #4 — offline: after one online visit, the service worker
 * serves the app shell and a previously visited level with the
 * network fully off (Workbox precache for the shell, CacheFirst
 * runtime cache for the per-world chunks — vite.config.ts §8).
 *
 * Both pages are revisited under SW control before going offline:
 * a visit made before the SW takes control bypasses the runtime
 * cache entirely, so without the controlled revisit the chunks a
 * page needs were never cached and its offline load hangs (the
 * map's per-world chunks were the proven case).
 */
test("app shell and a visited level render offline", async ({
  page,
  context,
}) => {
  // Online pass: load the map, then visit Level 1 so its lazy chunks
  // (route, world content, lab) enter the runtime cache.
  await page.goto("");
  await expect(
    page.getByRole("heading", { name: "The Latent Atlas" }),
  ).toBeVisible();
  await page.goto(LEVEL_ONE_URL);
  await expect(
    page.getByRole("heading", {
      name: "What a Language Model Actually Is",
    }),
  ).toBeVisible();

  // Wait until the SW is actually in control — registration alone is
  // not readiness, and racing it is how offline tests go flaky.
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise<void>((resolve) => {
        navigator.serviceWorker.addEventListener(
          "controllerchange",
          () => resolve(),
          { once: true },
        );
        // Already-controlled reload race: resolve on a short fuse too.
        setTimeout(resolve, 3_000);
      });
    }
  });
  // One controlled reload so every request below is SW-mediated.
  await page.reload();
  await expect(
    page.getByRole("heading", {
      name: "What a Language Model Actually Is",
    }),
  ).toBeVisible();

  // A SW-controlled visit to the MAP while still online. The first
  // map visit (top of this test) happened before the SW took
  // control, so its requests bypassed the runtime cache — the map
  // route chunk and the per-world content chunks were never cached,
  // and the offline map below hung waiting on them. Revisiting now,
  // with every request SW-mediated, lands those chunks in the
  // CacheFirst runtime cache. Then return to the level, still
  // online, so the offline sequence below is unchanged: reload the
  // level offline, then navigate to the map offline.
  await page.goto("");
  await expect(
    page.getByRole("heading", { name: "The Latent Atlas" }),
  ).toBeVisible();
  await page.goto(LEVEL_ONE_URL);
  await expect(
    page.getByRole("heading", {
      name: "What a Language Model Actually Is",
    }),
  ).toBeVisible();

  await context.setOffline(true);
  try {
    await page.reload();
    await expect(
      page.getByRole("heading", {
        name: "What a Language Model Actually Is",
      }),
    ).toBeVisible();

    await page.goto("");
    await expect(
      page.getByRole("heading", { name: "The Latent Atlas" }),
    ).toBeVisible();
  } finally {
    await context.setOffline(false);
  }
});
