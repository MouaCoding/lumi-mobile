import { expect, test, type Page } from "@playwright/test";
import { openTab, startOnboarded } from "./helpers";

const bite = (page: Page) => page.getByRole("button", { name: /headline 1$/ });
const hide = (page: Page) => page.getByRole("button", { name: "Hide today's pick" });

test("Lumi brings one story a day, and it isn't listed twice", async ({ page, request }) => {
  await startOnboarded(page, request);
  await expect(bite(page)).toBeVisible();
  const title = /(\w+ headline 1)$/.exec((await bite(page).getAttribute("aria-label"))!)![1];
  await expect(page.getByText(title, { exact: true })).toHaveCount(1);

  await bite(page).click();
  await expect(page.getByText("Why it matters")).toBeVisible();
  await page.getByRole("button", { name: "Back" }).click();
  await expect(hide(page)).toHaveCount(0);

  await page.reload();
  await expect(page.getByText("Most Relevant")).toBeVisible();
  await expect(hide(page)).toHaveCount(0);
});

test("a hidden bite goes back into the list", async ({ page, request }) => {
  await startOnboarded(page, request);
  const title = /(\w+ headline 1)$/.exec((await bite(page).getAttribute("aria-label"))!)![1];
  await hide(page).click();
  await expect(hide(page)).toHaveCount(0);
  await expect(page.getByText(title, { exact: true })).toBeVisible();
});

test("the sign-out question can be cancelled from the keyboard", async ({ page, request }) => {
  await startOnboarded(page, request);
  await openTab(page, "Settings");
  await page.getByText("Sign out", { exact: true }).click();
  await expect(page.getByRole("dialog").getByText("Sign out of Lumi?")).toBeVisible();

  // Tab must not reach the page behind the dialog.
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'))).toBe(
      true,
    );
  }
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByText("Sign out", { exact: true })).toBeVisible();
});

test("a failed save says so until it's dismissed", async ({ page, request }) => {
  await startOnboarded(page, request);
  await bite(page).click();
  await page.route("**/rest/v1/bookmarks*", (route) => route.abort());
  await page.getByRole("button", { name: "Bookmark story" }).click();

  const alert = page.getByRole("alert").filter({ hasText: "Couldn't save your bookmark" });
  await expect(alert).toBeVisible();
  await page.waitForTimeout(6_000); // good news closes itself after 5 seconds
  await expect(alert).toBeVisible();
  await alert.getByRole("button", { name: "Dismiss" }).click();
  await expect(alert).toHaveCount(0);
});
