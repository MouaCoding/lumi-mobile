import { expect, test } from "@playwright/test";
import { backend, openTab, startOnboarded } from "./helpers";

test("chat streams a reply, keeps focus, and survives a reload", async ({ page, request }) => {
  await startOnboarded(page, request);
  await openTab(page, "Chat");
  const box = page.getByLabel("Message Lumi");
  await box.fill("What happened in AI today?");
  await box.press("Enter");

  await expect(page.getByText("Thinking…")).toBeVisible();
  await expect(page.getByText(/^You asked: What/)).toBeVisible();
  // Text is on screen before the reply has finished arriving.
  await expect(page.getByText(/That's the short version\.$/)).toHaveCount(0);
  await expect(box).toBeFocused();
  await expect(page.getByText(/That's the short version\.$/)).toBeVisible();

  await page.reload();
  await expect(page.getByText("What happened in AI today?", { exact: true })).toBeVisible();
  await expect(page.getByText(/That's the short version\.$/)).toBeVisible();
});

test("a failed chat message shows the reason and the next one works", async ({ page, request }) => {
  await startOnboarded(page, request);
  await openTab(page, "Chat");
  const box = page.getByLabel("Message Lumi");

  await page.route("**/functions/v1/chat", (route) =>
    route.fulfill({ status: 503, json: { error: "Lumi is busy right now." } }));
  await box.fill("First try");
  await box.press("Enter");
  await expect(page.getByText("Lumi is busy right now.")).toBeVisible();

  await page.unroute("**/functions/v1/chat");
  await box.fill("Second try");
  await box.press("Enter");
  await expect(page.getByText(/^You asked: Second try.*short version\.$/)).toBeVisible();
  await expect(page.getByText("Lumi is busy right now.")).toHaveCount(0);
});

test("asking Lumi to change the digest saves the new settings", async ({ page, request }) => {
  const email = await startOnboarded(page, request);
  await openTab(page, "Chat");
  const box = page.getByLabel("Message Lumi");
  await box.fill("Switch my digest to science and sports at 7");
  await box.press("Enter");

  await expect(page.getByText("Digest updated: Sports, Science · daily at 07:00")).toBeVisible();
  await expect(page.getByText("digest_config")).toHaveCount(0);
  expect((await backend(request, email)).preferences).toMatchObject({
    selected_topics: ["science", "sports"],
    selected_tone: "casual",
    delivery_time: "07:00",
    delivery_channels: ["push", "email", "in_app"],
  });
});

test("a story can be opened, bookmarked and found again", async ({ page, request }) => {
  const email = await startOnboarded(page, request);
  await page.getByText("ai headline 1", { exact: true }).click();
  await expect(page.getByText("Why it matters")).toBeVisible();
  await page.getByRole("button", { name: "Bookmark story" }).click();
  await expect(page.getByRole("button", { name: "Remove bookmark" })).toBeVisible();
  await expect.poll(async () => (await backend(request, email)).bookmarks).toBe(1);

  const reaction = page.getByRole("button", { name: "Insightful" });
  await reaction.click();
  await expect(reaction).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("button", { name: "Back" }).click();
  await openTab(page, "Saved");
  await expect(page.getByText("Stories you've bookmarked")).toBeVisible();
  await expect(page.getByText("ai headline 1", { exact: true }).last()).toBeVisible();
});
