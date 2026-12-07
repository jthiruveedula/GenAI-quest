import { test, expect } from "@playwright/test";
import { LEVEL_ONE_URL } from "./helpers";

/**
 * M1-T11 #4 — offline: after one online visit, the service worker
 * serves the app shell and a previously visited level with the
 * network fully off (Workbox precache for the shell, CacheFirst
 * runtime cache for the per-world chunks — vite.config.ts §8).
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
