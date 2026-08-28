import { groupNotifications } from "../utils/grouping";
import type { AppNotification } from "../types";

function makeNotification(
  overrides: Partial<AppNotification> = {},
): AppNotification {
  return {
    id: "test-id",
    user_id: "user-1",
    type: "daily_digest_ready",
    title: "Your Daily Digest is Ready",
    body: "Catch up on today's stories.",
    data: {},
    priority: "normal",
    delivery_channels: ["push", "in_app"],
    read: false,
    read_at: null,
    created_at: new Date().toISOString(),
    ...overrides,
  };
}

describe("groupNotifications", () => {
  it("groups a notification from today into the Today section", () => {
    const n = makeNotification({ created_at: new Date().toISOString() });
    const groups = groupNotifications([n]);
    expect(groups[0].label).toBe("Today");
    expect(groups[0].data).toHaveLength(1);
  });

  it("groups a notification from yesterday into Yesterday", () => {
    const yesterday = new Date(Date.now() - 86_400_000).toISOString();
    const n = makeNotification({ created_at: yesterday });
    const groups = groupNotifications([n]);
    expect(groups.some((g) => g.label === "Yesterday")).toBe(true);
  });

  it("returns only non-empty groups", () => {
    const n = makeNotification({ created_at: new Date().toISOString() });
    const groups = groupNotifications([n]);
    expect(groups.every((g) => g.data.length > 0)).toBe(true);
  });

  it("returns empty array for no notifications", () => {
    expect(groupNotifications([])).toEqual([]);
  });
});
