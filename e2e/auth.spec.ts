import { expect, test, type Page } from "@playwright/test";
import { PASSWORD, expectFeed, openTab, signIn, startOnboarded } from "./helpers";

const openTwoStep = async (page: Page) => {
  await openTab(page, "Settings");
  await page.getByText("Two-step verification").click();
};
const signOut = async (page: Page) => {
  await openTab(page, "Settings");
  await page.getByText("Sign out", { exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("button", { name: "I already have an account" })).toBeVisible();
};

test("Google, Facebook and Apple are on the welcome, sign-in and sign-up screens", async ({ page }) => {
  const expectButtons = async () => {
    for (const name of ["Apple", "Google", "Facebook"]) {
      await expect(page.getByRole("button", { name: `Continue with ${name}` })).toBeVisible();
    }
  };
  await page.goto("/");
  await expectButtons();
  await page.getByRole("button", { name: "Create a free account" }).click();
  await expect(page.getByText("Three quick questions")).toBeVisible();
  await expectButtons();
  await page.getByRole("link", { name: "Sign in" }).click();
  await expect(page.getByText("Welcome back")).toBeVisible();
  await expectButtons();
});

for (const provider of ["Google", "Facebook", "Apple"]) {
  test(`a new reader signs up with ${provider}`, async ({ page }) => {
    await page.goto("/");
    const signUp = page.getByRole("button", { name: "Create a free account" });
    await signUp.click();
    await expect(signUp).toBeHidden(); // the welcome screen has the same buttons
    const popup = page.waitForEvent("popup");
    await page.getByRole("button", { name: `Continue with ${provider}` }).click();
    await expect(page.getByText("Step 1 of 3")).toBeVisible();
    expect((await popup).isClosed()).toBe(true);

    await page.reload(); // still signed in
    await expect(page.getByText("Step 1 of 3")).toBeVisible();
  });
}

test("a provider that isn't switched on has no button", async ({ page }) => {
  await page.route("**/auth/v1/settings", (route) =>
    route.fulfill({ json: { external: { email: true, google: true, facebook: false, apple: false } } }),
  );
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Facebook|Apple/ })).toHaveCount(0);
});

test("backing out of the provider's page changes nothing, a failure is explained", async ({ page, context }) => {
  let error = "error=access_denied&error_description=The+user+said+no";
  await context.route("**/auth/v1/authorize*", (route) => {
    const back = new URL(route.request().url()).searchParams.get("redirect_to");
    return route.fulfill({ status: 302, headers: { location: `${back}?${error}` } });
  });
  await page.goto("/");
  const facebook = page.getByRole("button", { name: "Continue with Facebook" });
  await facebook.click();
  await expect(facebook).toBeEnabled();
  await expect(facebook).not.toHaveAttribute("aria-busy", "true");
  await expect(page.getByRole("alert")).toHaveCount(0);

  error = "error=server_error&error_description=Error+getting+user+email+from+external+provider";
  await facebook.click();
  await expect(page.getByRole("alert").filter({ hasText: "Facebook sign-in didn't work" })).toContainText(
    "didn't share your email address",
  );
});

test("two-step verification: set up, sign in with a code, turn off", async ({ page, request }) => {
  test.slow(); // three sign-ins
  const email = await startOnboarded(page, request);
  await openTwoStep(page);
  await page.getByRole("button", { name: "Set it up" }).click();
  await expect(page.getByRole("img", { name: /QR code/ })).toBeVisible();
  await expect(page.getByText("JBSW Y3DP EHPK 3PXP")).toBeVisible();

  const code = page.getByLabel("6-digit code");
  await code.fill("000000");
  await expect(page.getByText("That code didn't work.")).toBeVisible();
  await expect(code).toHaveValue("");
  await code.fill("123 456"); // the way the apps show it
  await expect(page.getByRole("heading", { name: "Two-step verification is on" })).toBeVisible();
  await page.getByRole("button", { name: "Back" }).click();
  await signOut(page);

  // The password alone doesn't open anything, also after a reload.
  await signIn(page, email);
  await expect(page.getByText("Enter your code")).toBeVisible();
  await page.goto("/settings");
  await expect(page.getByText("Enter your code")).toBeVisible();
  await expect(page.getByText(email)).toHaveCount(0);

  await page.getByRole("button", { name: "Use a different account" }).click();
  await signIn(page, email);
  await code.fill("000000");
  await expect(page.getByText("That code didn't work.")).toBeVisible();
  await code.fill("123456");
  await expectFeed(page);

  await openTwoStep(page);
  await page.getByRole("button", { name: "Turn it off" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Turn it off" }).click();
  await expect(page.getByRole("button", { name: "Set it up" })).toBeVisible();
  await page.getByRole("button", { name: "Back" }).click();
  await signOut(page);
  await signIn(page, email, PASSWORD);
  await expectFeed(page);
});

test("a set-up that was left halfway can be started again", async ({ page, request }) => {
  await startOnboarded(page, request);
  await openTwoStep(page);
  await page.getByRole("button", { name: "Set it up" }).click();
  await expect(page.getByRole("img", { name: /QR code/ })).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Set it up" }).click();
  await expect(page.getByRole("img", { name: /QR code/ })).toBeVisible();
});

test("someone who signs in with Google isn't offered a code for a password they don't have", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Continue with Google" }).click();
  await expect(page.getByText("Step 1 of 3")).toBeVisible();
  await page.getByRole("checkbox", { name: "Technology" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Step 2 of 3")).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Start reading" }).click();
  await expectFeed(page);
  await openTab(page, "Settings");
  await expect(page.getByText("Sign out", { exact: true })).toBeVisible();
  await expect(page.getByText("Two-step verification")).toHaveCount(0);
});
