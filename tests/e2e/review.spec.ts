import { expect, test, type Page } from "@playwright/test";
import { createFreshProgress } from "../../src/storage/progress";
import { PROGRESS_KEY, savedProgress } from "./helpers";

/**
 * /review against real content: w1-l3's opener quizzes `tokens` from
 * w1-l2, and nothing authored quizzes `bpe`.
 */

async function seed(page: Page, dueOn: string): Promise<void> {
  const save = createFreshProgress(new Date());
  save.levels["w1-l2"] = {
    labCompleted: true,
    challengePassed: true,
    bestScore01: 1,
    attempts: 1,
    hintsPurchased: 0,
    contentVersionSeen: 1,
    completedAt: "2020-01-01T00:00:00.000Z",
  };
  for (const tag of ["tokens", "bpe"]) {
    save.leitner[tag] = { box: 2, dueOn, lastReviewedOn: null, lastBonusOn: null };
  }
  await page.addInitScript(
    ([key, value]) => {
      if (!window.localStorage.getItem(key)) window.localStorage.setItem(key, value);
    },
    [PROGRESS_KEY, JSON.stringify(save)],
  );
}

type Entry = { box: number; dueOn: string };
const entry = async (page: Page, tag: string) =>
  ((await savedProgress(page)).leitner as Record<string, Entry>)[tag];

/** Local calendar date `days` from now, as the app writes it. */
const inDays = (page: Page, days: number) =>
  page.evaluate((n) => {
    const d = new Date();
    d.setDate(d.getDate() + n);
    return d.toLocaleDateString("en-CA");
  }, days);

for (const [answer, box, days] of [
  ["5", 3, 7],
  ["50", 1, 1],
] as const) {
  test(`answering ${answer} moves the due concept to box ${box}`, async ({ page }) => {
    await seed(page, "2020-01-01");
    await page.goto("review");
    await page.getByLabel(/Answer in tokens/).fill(answer);
    await page.getByRole("button", { name: "Answer the opener" }).click();
    await expect(page.getByText(box === 3 ? "Retrieved." : "Not retrieved")).toBeVisible();
    expect(await entry(page, "tokens")).toMatchObject({ box, dueOn: await inDays(page, days) });
    // The concept with no opener stays due, offered as a link only.
    await expect(page.getByText("does not clear it")).toBeVisible();
    await expect(page.getByRole("link", { name: /^Revisit / }).first()).toBeVisible();
    expect(await entry(page, "bpe")).toMatchObject({ box: 2, dueOn: "2020-01-01" });
  });
}

test("with nothing due, /review shows the next due date", async ({ page }) => {
  await seed(page, "2099-01-01");
  await page.goto("review");
  await expect(page.getByText(/Next due: tokens on 2099-01-01/)).toBeVisible();
});
