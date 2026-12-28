import { expect, type APIRequestContext, type Page } from "@playwright/test";

export const PASSWORD = "correct-horse-1";
export const uniqueEmail = () => `reader-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}@example.com`;

export interface BackendState {
  profile: { onboarding_completed: boolean; onboarding_step: number } | null;
  preferences: Record<string, unknown> | null;
  bookmarks: number;
  calls: { name: string; body: Record<string, unknown> }[];
}

/** What the stand-in backend has stored for a user. */
export async function backend(request: APIRequestContext, email: string): Promise<BackendState> {
  return (await request.get(`/__test/state?email=${encodeURIComponent(email)}`)).json();
}

export async function signUp(page: Page, email: string) {
  await page.goto("/");
  await page.getByRole("button", { name: "Create a free account" }).click();
  await page.getByLabel("Name (optional)").fill("Ada Lovelace");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Step 1 of 3")).toBeVisible();
}

export async function signIn(page: Page, email: string, password = PASSWORD) {
  await page.getByRole("button", { name: "I already have an account" }).click();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

/** Asks for a password reset on the sign-in screen. Returns the link from the email. */
export async function askForResetLink(page: Page, request: APIRequestContext, email: string): Promise<string> {
  await page.getByRole("button", { name: "I already have an account" }).click();
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Forgot password?" }).click();
  await expect(page.getByText("a reset link is on its way")).toBeVisible();
  return (await (await request.get(`/__test/email?to=${encodeURIComponent(email)}`)).json()).link;
}

/** Signs in as a new user who has already finished onboarding. */
export async function startOnboarded(
  page: Page,
  request: APIRequestContext,
  preferences: Record<string, unknown> = {},
): Promise<string> {
  const email = uniqueEmail();
  await request.post("/__test/users", {
    data: { email, password: PASSWORD, name: "Ada Lovelace", onboarded: true, preferences },
  });
  await page.goto("/");
  await signIn(page, email);
  await expectFeed(page);
  return email;
}

export async function expectFeed(page: Page) {
  // The splash screen shows the same greeting, so wait until it's gone.
  const greeting = page.getByText(/Good (morning|afternoon|evening), Ada/);
  await expect(greeting).toHaveCount(1);
  await expect(greeting).toBeVisible();
}

export async function openTab(page: Page, name: "Digest" | "Chat" | "Archive" | "Saved" | "Settings") {
  await page.getByRole("tab", { name }).click();
}
