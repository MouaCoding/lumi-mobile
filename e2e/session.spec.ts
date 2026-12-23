import { expect, test } from "@playwright/test";
import { PASSWORD, expectFeed, openTab, signIn, signUp, startOnboarded, uniqueEmail } from "./helpers";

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
  page.on("dialog", (dialog) => dialog.accept());

  await openTab(page, "Chat");
  await page.getByLabel("Message Lumi").fill("Something private");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByText(/short version\.$/)).toBeVisible();

  await openTab(page, "Settings");
  await page.getByText("Sign out", { exact: true }).click();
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

test("an onboarded user isn't sent back to onboarding when their profile can't load", async ({ page, request }) => {
  await startOnboarded(page, request);
  await page.route("**/rest/v1/profiles*", (route) => route.abort());
  await page.reload();
  await expectFeed(page);
  await expect(page.getByText("Step 1 of 3")).toHaveCount(0);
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
