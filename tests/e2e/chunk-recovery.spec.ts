import { test, expect } from "@playwright/test";

/**
 * v1.2.1 — stale-build chunk recovery, end to end.
 *
 * Simulates the 2026-12-07 live failure in the only reproducible
 * way: the LevelZero lazy chunk (the one whose failure dead-ended
 * the home route) is made to fail on every request, exactly as it
 * does when a deploy has replaced the hashed chunk an old shell
 * asks for. Expected behaviour:
 *   load 1 — import fails, retry fails, ONE guarded auto-reload;
 *   load 2 — import fails, retry fails, guard (30s window) declines
 *            a second reload, the ErrorBoundary's honest fallback
 *            renders and STAYS (no reload loop).
 * Full page loads are counted with a localStorage marker installed
 * by an init script (it survives reloads; the app's own guard stamp
 * lives in sessionStorage, which a same-tab reload also keeps).
 *
 * The failure is injected with CONTEXT routing, not page routing:
 * on the auto-reload the page is service-worker controlled, and a
 * page-level route cannot starve a chunk the SW fetches itself —
 * the SW would pull the real file from the server and heal the page
 * (which is the production behaviour, and why the guard's terminal
 * state needs the context-level block to be observable at all).
 */
test("a stale lazy chunk heals by one guarded reload, then settles on the fallback", async ({
  page,
  context,
}) => {
  await page.addInitScript(() => {
    const loads = Number(localStorage.getItem("gq-test-loads") ?? "0") + 1;
    localStorage.setItem("gq-test-loads", String(loads));
  });
  await context.route(/LevelZero-[^/]*\.js$/, (route) => route.abort());

  await page.goto("");

  // Terminal state: the boundary fallback, reached after exactly
  // one auto-reload (initial load + 1 = 2 full page loads).
  await expect(
    page.getByRole("heading", { name: "This page failed to load" }),
  ).toBeVisible();
  await expect
    .poll(async () => page.evaluate(() => localStorage.getItem("gq-test-loads")))
    .toBe("2");

  // Settled, not looping: the count must not move again.
  await page.waitForTimeout(2_000);
  expect(await page.evaluate(() => localStorage.getItem("gq-test-loads"))).toBe(
    "2",
  );
  await expect(
    page.getByRole("button", { name: "Reload the page" }),
  ).toBeVisible();
});
