import { expect, test } from "@playwright/test";
import { backend, expectFeed, signUp, uniqueEmail } from "./helpers";

test("a new user goes from signup to their first digest", async ({ page, request }) => {
  const email = uniqueEmail();
  await signUp(page, email);

  // Topics
  await expect(page.getByRole("button", { name: "Continue" })).toBeDisabled();
  await page.getByRole("checkbox", { name: "AI", exact: true }).click();
  await page.getByRole("checkbox", { name: "Science" }).click();
  await page.getByRole("button", { name: "Continue" }).click();

  // Tone
  await expect(page.getByText("Step 2 of 3")).toBeVisible();
  await page.getByText("Friendly Companion").click();
  await page.getByRole("button", { name: "Continue" }).click();

  // Schedule and channels
  await expect(page.getByText("Step 3 of 3")).toBeVisible();
  const weekly = page.getByRole("switch", { name: "Weekly deep dive" });
  await weekly.click();
  await expect(weekly).toBeChecked();
  await page.getByRole("radio", { name: "07:00" }).click();
  // Push is suggested for a new account; email is up to the user.
  await expect(page.getByRole("checkbox", { name: "Push notifications" })).toBeChecked();
  await expect(page.getByRole("checkbox", { name: "Email digest" })).not.toBeChecked();
  await page.getByRole("checkbox", { name: "Email digest" }).click();
  await page.getByRole("button", { name: "Start reading" }).click();

  // The feed opens right away, with stories to read while the digest is made.
  await expectFeed(page);
  await expect(page.getByText("Your digest is on its way.")).toBeVisible();
  await expect(page.getByText("ai headline 1", { exact: true })).toBeVisible();
  await expect(page.getByText("Your ai briefing is ready.")).toBeVisible();
  await expect(page.getByText("Fresh ai story", { exact: true })).toBeVisible();

  const { profile, preferences, calls } = await backend(request, email);
  expect(profile?.onboarding_completed).toBe(true);
  expect(preferences).toMatchObject({
    selected_topics: ["ai", "science"],
    selected_tone: "casual",
    daily_digest: true,
    weekly_deep_dive: true,
    delivery_time: "07:00",
    delivery_channels: ["push", "in_app", "email"],
  });

  // One digest, and nobody else gets notified about it.
  const names = calls.map((c) => c.name);
  expect(names.filter((n) => n === "generate-digest")).toHaveLength(1);
  expect(names).not.toContain("send-digest-notification");

  // A reload keeps the user signed in and doesn't generate another one.
  await page.reload();
  await expectFeed(page);
  await expect(page.getByText("Fresh ai story", { exact: true })).toBeVisible();
  const after = await backend(request, email);
  expect(after.calls.filter((c) => c.name === "generate-digest")).toHaveLength(1);
});

test("leaving part-way resumes at the same step with earlier answers kept", async ({ page, request }) => {
  const email = uniqueEmail();
  await signUp(page, email);
  await page.getByRole("checkbox", { name: "Finance" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Step 2 of 3")).toBeVisible();
  await expect.poll(async () => (await backend(request, email)).profile?.onboarding_step).toBe(1);

  await page.goto("/");
  await expect(page.getByText("Step 2 of 3")).toBeVisible();

  await page.getByRole("button", { name: "Back" }).click();
  await expect(page.getByText("Step 1 of 3")).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "Finance" })).toBeChecked();
});

test("a failed save explains itself and can be retried", async ({ page, request }) => {
  const email = uniqueEmail();
  await signUp(page, email);
  await page.getByRole("checkbox", { name: "Gaming" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Step 2 of 3")).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Step 3 of 3")).toBeVisible();

  await page.route("**/rest/v1/user_preferences*", (route) => route.abort());
  await page.getByRole("button", { name: "Start reading" }).click();
  await expect(page.getByText("Couldn't save your setup.")).toBeVisible();
  expect((await backend(request, email)).profile?.onboarding_completed).toBe(false);

  await page.unroute("**/rest/v1/user_preferences*");
  await page.getByRole("button", { name: "Start reading" }).click();
  await expectFeed(page);
});

test("the last step asks for at least one digest", async ({ page }) => {
  await signUp(page, uniqueEmail());
  await page.getByRole("checkbox", { name: "Sports" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Step 2 of 3")).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("switch", { name: "Daily quick check" }).click();
  await page.getByRole("button", { name: "Start reading" }).click();
  await expect(page.getByText("Turn on at least one digest.")).toBeVisible();
});
