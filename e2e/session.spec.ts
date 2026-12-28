import { expect, test } from "@playwright/test";
import { PASSWORD, backend, expectFeed, openTab, signIn, signUp, startOnboarded, uniqueEmail } from "./helpers";

test("signup explains bad input and existing accounts", async ({ page, request }) => {
  const email = uniqueEmail();
  await request.post("/__test/users", { data: { email, password: PASSWORD, onboarded: true } });

  await page.goto("/");
  await page.getByRole("button", { name: "Create a free account" }).click();
  await page.getByLabel("Email").fill("not-an-email");
  await page.getByLabel("Password", { exact: true }).fill("short");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Enter a valid email address.")).toBeVisible();
  await expect(page.getByText("Use at least 8 characters.")).toBeVisible();

  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByLabel("Password", { exact: true }).press("Enter");
  await expect(page.getByText("That email already has an account.")).toBeVisible();
});

test("signing out and back in returns straight to the feed", async ({ page, request }) => {
  const email = await startOnboarded(page, request);
  const visited: string[] = [];
  page.on("framenavigated", (frame) => visited.push(frame.url()));

  await openTab(page, "Chat");
  await page.getByLabel("Message Lumi").fill("Something private");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByText(/short version\.$/)).toBeVisible();

  await openTab(page, "Settings");
  await page.getByText("Sign out", { exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("button", { name: "I already have an account" })).toBeVisible();

  await signIn(page, email, "wrong-password");
  await expect(page.getByText("That email and password don't match.")).toBeVisible();

  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expectFeed(page);
  expect(visited.filter((url) => /topics|tone|schedule/.test(url))).toEqual([]);

  // Chat history lives on the device, so it must not outlast the session.
  await openTab(page, "Chat");
  await expect(page.getByText(/Ask me anything about today's news/)).toBeVisible();
  await expect(page.getByText("Something private")).toHaveCount(0);
});

test("a failed account deletion says so and keeps the user signed in", async ({ page, request }) => {
  await startOnboarded(page, request);
  await page.route("**/functions/v1/delete-account", (route) =>
    route.fulfill({ status: 500, json: { error: "Failed to delete account" } }),
  );
  await openTab(page, "Settings");
  await page.getByText("Delete account", { exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete my account" }).click();

  await expect(page.getByRole("alert").filter({ hasText: "Couldn't delete your account" })).toBeVisible();
  await page.reload();
  await expectFeed(page);
});

test("deleting the account signs the user out", async ({ page, request }) => {
  const email = await startOnboarded(page, request);
  await openTab(page, "Settings");
  await page.getByText("Delete account", { exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete my account" }).click();

  await expect(page.getByRole("button", { name: "I already have an account" })).toBeVisible();
  const { calls } = await backend(request, email);
  expect(calls.map((c) => c.name)).toContain("delete-account");
});

test("an onboarded user isn't sent back to onboarding when their profile can't load", async ({ page, request }) => {
  await startOnboarded(page, request);
  await page.route("**/rest/v1/profiles*", (route) => route.abort());
  await page.reload();
  await expectFeed(page);
  await expect(page.getByText("Step 1 of 3")).toHaveCount(0);
});

test("turning on quiet hours leaves the other notification settings alone", async ({ page, request }) => {
  await startOnboarded(page, request);
  await openTab(page, "Settings");
  await page.getByText("Notification settings").click();
  const email = page.getByRole("switch", { name: "Email" });
  await expect(email).toBeChecked();
  await page.getByRole("switch", { name: "Quiet Hours" }).click();
  await expect(page.getByText("10:00 PM – 7:00 AM")).toBeVisible();
  await page.reload();
  await expect(page.getByText("10:00 PM – 7:00 AM")).toBeVisible();
  await expect(email).toBeChecked();
});

test("settings stay in place while the AI credits load", async ({ page, request }) => {
  await startOnboarded(page, request);
  let answer = () => {};
  const loaded = new Promise<void>((resolve) => (answer = resolve));
  await page.route("**/rest/v1/user_credits*", async (route) => {
    await loaded;
    await route.continue();
  });

  await openTab(page, "Settings");
  const topics = page.getByText("Topics", { exact: true });
  await expect(topics).toBeVisible();
  await page.waitForTimeout(500);
  const before = await topics.boundingBox();

  answer();
  await expect(page.getByText("0 / 10")).toBeVisible();
  expect(await topics.boundingBox()).toEqual(before);
});

test("a new visitor can switch between sign-up and sign-in and go back", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Create a free account" }).click();
  await page.getByRole("link", { name: "Sign in" }).click();
  await expect(page.getByText("Welcome back")).toBeVisible();
  await page.getByRole("link", { name: "Back" }).click();
  await expect(page.getByRole("button", { name: "Create a free account" })).toBeVisible();
  await signUp(page, uniqueEmail());
});
