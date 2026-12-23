/** What a chat reply may change: only the settings it actually names. */
import React from "react";
import TestRenderer, { act } from "react-test-renderer";

const mockPersist = jest.fn(() => Promise.resolve());
jest.mock("@/lib/supabase", () => ({ supabase: {} }));
jest.mock("@/features/preferences/lib/userPreferences", () => ({
  ...jest.requireActual("@/features/preferences/lib/userPreferences"),
  persistUserPreferences: (...a: unknown[]) => mockPersist(...(a as [])),
}));

import { useAppStore } from "@/lib/store";
import { useApplyDigestConfig } from "../hooks/useApplyDigestConfig";

const ref: { apply: ReturnType<typeof useApplyDigestConfig> | null } = { apply: null };
function Harness() {
  ref.apply = useApplyDigestConfig();
  return null;
}
const reply = (config: unknown) => `Done.\n\n\`\`\`digest_config\n${JSON.stringify(config)}\n\`\`\``;

const CURRENT = {
  topics: ["finance" as const], tone: "casual", dailyDigest: false, weeklyDeepDive: true,
  deliveryTime: "18:00", weeklyDeepDiveDay: "friday", channels: ["email", "app"],
  digestStyle: "bites" as const,
};

async function apply(config: unknown) {
  await act(async () => {
    await ref.apply!(reply(config));
  });
  return useAppStore.getState().preferences;
}

beforeEach(() => {
  mockPersist.mockClear();
  useAppStore.setState({ userId: "u1", arePreferencesLoaded: true, isPremium: false, preferences: CURRENT });
  act(() => {
    TestRenderer.create(React.createElement(Harness));
  });
});

it("changes only the topics when that's all the reply names", async () => {
  expect(await apply({ topics: ["ai"] })).toEqual({ ...CURRENT, topics: ["ai"] });
});

it("changes only the time when that's all the reply names", async () => {
  expect(await apply({ schedule: { time: "07:00" } })).toEqual({ ...CURRENT, deliveryTime: "07:00" });
});

it("keeps in-app delivery, which a chat setup has no way to mention", async () => {
  const { channels } = await apply({ notifications: { push: true, email: false } });
  expect(channels).toEqual(["push", "app"]);
});

it("saves nothing when the reply has no setup in it", async () => {
  await act(async () => {
    expect(await ref.apply!("Just the news.")).toBeNull();
  });
  expect(mockPersist).not.toHaveBeenCalled();
});
