import { expect, test, type Page } from "@playwright/test";
import { PASSWORD, backend, expectFeed, openTab, signIn, startOnboarded } from "./helpers";

/** Each test uses its own topics, because fetched news is shared by everyone. */
const generate = (page: Page) =>
  page.getByText(/^Generate (digest|today's Bites)$/).click();
const switchTo = (page: Page, style: "Briefing" | "Bites") =>
  page.getByRole("button", { name: style, exact: true }).click();

test("a digest has today's news even when nothing fetched it", async ({ page, request }) => {
  const email = await startOnboarded(page, request, { selected_topics: ["finance"] });
  await generate(page);
  await expect(page.getByText("Your new digest is here")).toBeVisible();
  await expect(page.getByText("Your finance briefing is ready.")).toBeVisible();

  const { calls } = await backend(request, email);
  expect(calls.filter((c) => c.name === "ingest")).toHaveLength(1);
});

test("someone who deletes their account and comes back gets today's news, not last month's", async ({ page, request }) => {
  const preferences = { selected_topics: ["gaming"] };
  const email = await startOnboarded(page, request, preferences);
  const expectNoOldNews = async () => {
    await expect(page.getByText(/gaming headline 1|Fresh gaming story/).first()).toBeVisible();
    await expect(page.getByText(/^Old .* (news|story)$|Last month's/)).toHaveCount(0);
  };
  await expectNoOldNews();

  await openTab(page, "Settings");
  await page.getByText("Delete account", { exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete my account" }).click();
  await expect(page.getByRole("button", { name: "I already have an account" })).toBeVisible();

  await request.post("/__test/users", { data: { email, password: PASSWORD, name: "Ada Lovelace", onboarded: true, preferences } });
  await signIn(page, email);
  await expectFeed(page);
  await expectNoOldNews();
  await generate(page);
  await expect(page.getByText("Your gaming briefing is ready.")).toBeVisible();
  await expectNoOldNews();
});

test("the feed's cards stay in place after they fade in", async ({ page, request }) => {
  await startOnboarded(page, request, { selected_topics: ["sports", "startups"] });
  await page.waitForTimeout(1_500); // whatever the animations do when they end is done
  const generateButton = page.getByRole("button", { name: /^Generate digest/ });
  await generateButton.click({ trial: true }); // fails if another card covers it
  expect((await generateButton.boundingBox())?.x).toBeGreaterThanOrEqual(16);
});

test("every topic's digest shows up, in both styles", async ({ page, request }) => {
  await startOnboarded(page, request, { selected_topics: ["sports", "startups"] });
  await generate(page);
  await expect(page.getByText("Your sports briefing is ready.")).toBeVisible();
  await expect(page.getByText("Your startups briefing is ready.")).toBeVisible();

  await switchTo(page, "Bites");
  await expect(page.getByText("Fresh sports story")).toBeVisible();
  await expect(page.getByText("Fresh startups story")).toBeVisible();
});

test("making it again the same day shows the new stories", async ({ page, request }) => {
  await startOnboarded(page, request, { selected_topics: ["science"], digest_style: "bites" });
  await generate(page);
  await expect(page.getByText("Fresh science story", { exact: true })).toBeVisible();
  await generate(page);
  await expect(page.getByText("Fresh science story 2", { exact: true })).toBeVisible();
});

test("Lumi brings a new bite with a new digest", async ({ page, request }) => {
  await startOnboarded(page, request, { selected_topics: ["politics"] });
  await page.getByRole("button", { name: "Hide today's pick" }).click();
  await generate(page);
  await expect(page.getByRole("button", { name: /Fresh politics story$/ })).toBeVisible();
});

test("the feed slides when Lumi's pick comes or goes, it doesn't jump", async ({ page, request }) => {
  await startOnboarded(page, request, { selected_topics: ["politics"] });
  const pick = page.getByRole("button", { name: "Hide today's pick" });
  await expect(pick).toBeVisible();
  await page.waitForTimeout(1_000);

  // Where the Generate button is, in every frame the browser draws.
  await page.getByRole("button", { name: /^Generate digest/ }).evaluate((button) => {
    const w = window as unknown as { tops: number[] };
    w.tops = [];
    const look = () => {
      w.tops.push(Math.round(button.getBoundingClientRect().top));
      requestAnimationFrame(look);
    };
    look();
  });
  const stopsOnTheWay = async () => {
    await page.waitForTimeout(1_000);
    const tops = await page.evaluate(() => {
      const w = window as unknown as { tops: number[] };
      return w.tops.splice(0);
    });
    const [low, high] = [Math.min(...tops), Math.max(...tops)];
    expect(high - low).toBeGreaterThan(80);
    return new Set(tops.filter((top) => top > low + 2 && top < high - 2)).size;
  };

  await pick.click();
  expect(await stopsOnTheWay()).toBeGreaterThan(1);

  await generate(page);
  await expect(pick).toBeVisible();
  expect(await stopsOnTheWay()).toBeGreaterThan(1);
});

test("a weekly digest shows up for someone who only gets weekly ones", async ({ page, request }) => {
  await startOnboarded(page, request, {
    selected_topics: ["technology"], daily_digest: false, weekly_deep_dive: true,
  });
  await generate(page);
  await expect(page.getByText("Your technology briefing is ready.")).toBeVisible();
});

test("a topic without a news source says so", async ({ page, request }) => {
  const email = await startOnboarded(page, request, { selected_topics: ["business"] });
  await generate(page);
  await expect(page.getByText("Lumi doesn't have a news source for Business yet.")).toBeVisible();

  // The backend charges a credit for each request, even one that can't work.
  const { calls } = await backend(request, email);
  expect(calls.map((c) => c.name)).not.toContain("generate-digest");
});

test("running out of credits says when they come back", async ({ page, request }) => {
  await startOnboarded(page, request);
  await page.route("**/functions/v1/generate-digest", (route) =>
    route.fulfill({
      status: 402,
      json: { error: "Monthly limit", type: "credits_exhausted", creditsUsed: 10, creditsLimit: 10 },
    }),
  );
  await generate(page);
  await expect(page.getByText(/used all 10 AI credits for this month.*on the 1st/)).toBeVisible();
});
