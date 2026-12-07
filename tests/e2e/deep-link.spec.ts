import { test, expect } from "@playwright/test";
import { LEVEL_ONE_URL } from "./helpers";

/**
 * M1-T11 #3 — deep links under the /GenAI-quest/ base path: a level
 * URL renders the level on a cold load (the preview server's SPA
 * fallback + the app's own routing), and an unknown route renders
 * the in-app 404 inside the shell — never a blank page.
 */
test("deep link to a level renders the level", async ({ page }) => {
  await page.goto(LEVEL_ONE_URL);
  await expect(
    page.getByRole("heading", {
      name: "What a Language Model Actually Is",
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Challenge" }),
  ).toBeVisible();
});

test("unknown route renders the in-app 404, not a blank page", async ({
  page,
}) => {
  await page.goto("no/such/waypoint");
  await expect(
    page.getByRole("heading", { name: "This page is off the map" }),
  ).toBeVisible();
  // The shell is alive around it (header + a way back), so this is the
  // app's fallback — not a server error page or an empty document.
  await expect(page.getByText("GenAI Quest").first()).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Return to the Atlas" }),
  ).toBeVisible();
});
