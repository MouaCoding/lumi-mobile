const mockCalls: string[] = [];
const mockResults: { rpc: unknown; update: unknown } = { rpc: null, update: null };
const mockPersist = jest.fn();

jest.mock("@sentry/react-native", () => ({ captureException: jest.fn() }));
jest.mock("@/lib/supabase", () => ({
  supabase: {
    rpc: (name: string) => {
      mockCalls.push(`rpc:${name}`);
      return Promise.resolve({ error: mockResults.rpc });
    },
    from: (table: string) => ({
      update: (values: Record<string, unknown>) => ({
        eq: () => {
          mockCalls.push(`${table}:${JSON.stringify(values)}`);
          return Promise.resolve({ error: mockResults.update });
        },
      }),
    }),
  },
}));
jest.mock("@/features/preferences/lib/userPreferences", () => ({
  normalizeTopics: (v: unknown) => v,
  normalizeTone: (v: unknown) => v,
  normalizeChannels: (v: unknown) => v,
  persistUserPreferences: (...args: unknown[]) => mockPersist(...args),
}));

import { completeOnboarding, saveOnboardingProgress } from "../lib/onboardingProgress";
import type { UserPreferences } from "@/lib/store";

const prefs = (tone: string): UserPreferences => ({
  topics: ["ai"], tone, dailyDigest: true, weeklyDeepDive: false, deliveryTime: "08:00",
  weeklyDeepDiveDay: "sunday", channels: ["push"], digestStyle: "standard",
});

beforeEach(() => {
  mockCalls.length = 0;
  mockResults.rpc = null;
  mockResults.update = null;
  mockPersist.mockReset().mockResolvedValue(undefined);
});

describe("saveOnboardingProgress", () => {
  it("writes steps in the order they were made, even when the first is slow", async () => {
    const order: string[] = [];
    mockPersist.mockImplementation(async (_id: string, p: UserPreferences) => {
      if (p.tone === "first") await new Promise((r) => setTimeout(r, 20));
      order.push(p.tone);
    });
    saveOnboardingProgress("u1", prefs("first"), 1);
    await saveOnboardingProgress("u1", prefs("second"), 2);
    expect(order).toEqual(["first", "second"]);
  });

  it("does not reject when a save fails, and later saves still run", async () => {
    mockPersist.mockRejectedValueOnce(new Error("offline"));
    await expect(saveOnboardingProgress("u1", prefs("a"), 1)).resolves.toBeUndefined();
    await saveOnboardingProgress("u1", prefs("b"), 2);
    expect(mockCalls).toEqual(['profiles:{"onboarding_step":2}']);
  });
});

describe("completeOnboarding", () => {
  it("saves preferences, then marks onboarding complete", async () => {
    await completeOnboarding("u1", prefs("neutral"));
    expect(mockPersist).toHaveBeenCalledTimes(1);
    expect(mockCalls).toEqual(["rpc:complete_onboarding"]);
  });

  it("falls back to the profile row when the function fails", async () => {
    mockResults.rpc = { message: "missing function" };
    await completeOnboarding("u1", prefs("neutral"));
    expect(mockCalls[1]).toContain('"onboarding_completed":true');
  });

  it("throws when neither path works, so the user isn't let through unsaved", async () => {
    mockResults.rpc = { message: "down" };
    mockResults.update = new Error("down");
    await expect(completeOnboarding("u1", prefs("neutral"))).rejects.toThrow("down");
  });

  it("throws when preferences can't be saved", async () => {
    mockPersist.mockRejectedValue(new Error("offline"));
    await expect(completeOnboarding("u1", prefs("neutral"))).rejects.toThrow("offline");
    expect(mockCalls).toEqual([]);
  });
});
