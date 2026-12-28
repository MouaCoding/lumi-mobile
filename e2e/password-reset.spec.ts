import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { PASSWORD, askForResetLink, expectFeed, openTab, signIn, startOnboarded, uniqueEmail } from "./helpers";

const NEW_PASSWORD = "battery-staple-2";

const addReader = async (request: APIRequestContext) => {
  const email = uniqueEmail();
  await request.post("/__test/users", { data: { email, password: PASSWORD, name: "Ada Lovelace", onboarded: true } });
  return email;
};
const signOut = async (page: Page) => {
  await openTab(page, "Settings");
  await page.getByText("Sign out", { exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("button", { name: "I already have an account" })).toBeVisible();
};

test("a forgotten password can be replaced from the email", async ({ page, request }) => {
  const email = await addReader(request);
  await page.goto("/");
  await page.goto(await askForResetLink(page, request, email));

  await expect(page.getByText("Choose a new password")).toBeVisible();
  await expect(page.getByText(email)).toBeVisible();
  expect(page.url()).not.toContain("access_token"); // it would stay in the browser's history
  const password = page.getByLabel("New password", { exact: true });
  const save = page.getByRole("button", { name: "Save password" });
  await password.fill("short");
  await save.click();
  await expect(page.getByText("Use at least 8 characters.")).toBeVisible();
  await password.fill(PASSWORD);
  await save.click();
  await expect(page.getByText("New password should be different from the old password.")).toBeVisible();
  await password.fill(NEW_PASSWORD);
  await save.click();
  await expectFeed(page);
  await expect(page.getByText("Your new password is saved")).toBeVisible();

  await signOut(page);
  await signIn(page, email, PASSWORD);
  await expect(page.getByText("That email and password don't match.")).toBeVisible();
  await page.getByLabel("Password", { exact: true }).fill(NEW_PASSWORD);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expectFeed(page);
});

test("a reset link that was already used says so", async ({ page, request }) => {
  const email = await addReader(request);
  await page.goto("/");
  const link = await askForResetLink(page, request, email);
  await page.goto(link);
  await page.getByRole("button", { name: "Not now" }).click();
  await expectFeed(page);
  await signOut(page);

  await page.goto(link);
  await expect(page.getByRole("alert").filter({ hasText: "That link doesn't work anymore" })).toBeVisible();
  await expect(page.getByRole("button", { name: "I already have an account" })).toBeVisible();
});

test("a link for another account signs out of this one", async ({ page, request }) => {
  const email = await addReader(request);
  await page.goto("/");
  const link = await askForResetLink(page, request, email);
  await page.goto("/");
  const other = await startOnboarded(page, request);

  await page.goto(link);
  await expect(page.getByText("Choose a new password")).toBeVisible();
  await expect(page.getByText(email)).toBeVisible();
  await expect(page.getByText(other)).toHaveCount(0);
});

test("a reset asks for the two-step code first", async ({ page, request }) => {
  const email = await startOnboarded(page, request);
  await openTab(page, "Settings");
  await page.getByText("Two-step verification").click();
  await page.getByRole("button", { name: "Set it up" }).click();
  await page.getByLabel("6-digit code").fill("123456");
  await expect(page.getByRole("heading", { name: "Two-step verification is on" })).toBeVisible();
  await page.getByRole("button", { name: "Back" }).click();
  await signOut(page);

  await page.goto(await askForResetLink(page, request, email));
  await expect(page.getByText("Enter your code")).toBeVisible();
  await page.getByLabel("6-digit code").fill("123456");
  await expect(page.getByText("Choose a new password")).toBeVisible();
  await page.getByLabel("New password", { exact: true }).fill(NEW_PASSWORD);
  await page.getByRole("button", { name: "Save password" }).click();
  await expectFeed(page);
});
