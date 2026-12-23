/**
 * Saving writes the whole preferences row. If the row couldn't be loaded at
 * startup the store still holds defaults, so a save must fetch it first or it
 * would replace the user's real choices with those defaults.
 */
import React from "react";
import TestRenderer, { act } from "react-test-renderer";

const mockDb: { row: Record<string, unknown> | null; readError: unknown; writes: Record<string, unknown>[] } = {
  row: null, readError: null, writes: [],
};
const mockAlert = jest.fn();

jest.mock("@/lib/dialog", () => ({ showAlert: (...a: unknown[]) => mockAlert(...a) }));
jest.mock("@/lib/supabase", () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: () =>
            Promise.resolve({ data: mockDb.readError ? null : mockDb.row, error: mockDb.readError }),
        }),
      }),
      upsert: (row: Record<string, unknown>) => {
        mockDb.writes.push(row);
        return Promise.resolve({ error: null });
      },
    }),
  },
}));

import { useAppStore } from "@/lib/store";
import { useSavePreferences } from "../hooks/useSavePreferences";

const ref: { save: ReturnType<typeof useSavePreferences>["save"] | null } = { save: null };
function Harness() {
  ref.save = useSavePreferences().save;
  return null;
}

beforeEach(() => {
  useAppStore.getState().signOut();
  useAppStore.setState({ userId: "u1" });
  Object.assign(mockDb, {
    readError: null,
    writes: [],
    row: {
      selected_topics: ["finance", "sports"], selected_tone: "casual", daily_digest: false,
      weekly_deep_dive: true, delivery_time: "18:00:00", weekly_delivery_day: "friday",
      delivery_channels: ["email"], digest_style: "standard",
    },
  });
  mockAlert.mockReset();
  act(() => {
    TestRenderer.create(React.createElement(Harness));
  });
});

const save = async (patch: Parameters<NonNullable<typeof ref.save>>[0]) => {
  let ok: boolean | undefined;
  await act(async () => {
    ok = await ref.save!(patch);
  });
  return ok;
};

it("keeps the saved choices when they weren't loaded at startup", async () => {
  expect(await save({ digestStyle: "bites" })).toBe(true);
  expect(mockDb.writes).toHaveLength(1);
  expect(mockDb.writes[0]).toMatchObject({
    selected_topics: ["finance", "sports"], selected_tone: "casual", daily_digest: false,
    weekly_deep_dive: true, delivery_time: "18:00", weekly_delivery_day: "friday",
    delivery_channels: ["email"], digest_style: "bites",
  });
});

it("writes nothing when the saved choices still can't be loaded", async () => {
  mockDb.readError = { message: "offline" };
  expect(await save({ digestStyle: "bites" })).toBe(false);
  expect(mockDb.writes).toEqual([]);
  expect(mockAlert).toHaveBeenCalled();
  expect(useAppStore.getState().preferences.digestStyle).toBe("standard");
});
