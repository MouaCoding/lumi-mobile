import { resumeRoute, suggestedChannels } from "../lib/steps";

describe("suggestedChannels", () => {
  it("adds push to the in-app-only default of a new account", () => {
    expect(suggestedChannels(["app"], 2)).toEqual(["push", "app"]);
    expect(suggestedChannels([], 0)).toEqual(["push"]);
  });

  it("keeps channels the user already chose", () => {
    expect(suggestedChannels(["email"], 4)).toEqual(["email"]);
  });
});

describe("resumeRoute", () => {
  it.each([
    [0, "/(onboarding)/topics"],
    [1, "/(onboarding)/tone"],
    [2, "/(onboarding)/schedule"],
  ])("resumes after %i finished steps at %s", (step, route) => {
    expect(resumeRoute(step)).toBe(route);
  });

  it("sends accounts from the old five-step flow to the final step", () => {
    expect(resumeRoute(3)).toBe("/(onboarding)/schedule");
    expect(resumeRoute(4)).toBe("/(onboarding)/schedule");
  });

  it.each([null, undefined, NaN, -1])("starts at the beginning for %p", (step) => {
    expect(resumeRoute(step)).toBe("/(onboarding)/topics");
  });
});
