import {
  groupNotifications,
  getNotificationIcon,
  getDeepLinkUrl,
  type AppNotification,
} from "../types/index";
import { Sparkles, Zap, Star, Flame, Bell } from "lucide-react-native";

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

describe("getNotificationIcon", () => {
  it("returns Sparkles component for digest types", () => {
    expect(getNotificationIcon("daily_digest_ready")).toBe(Sparkles);
    expect(getNotificationIcon("weekly_digest_ready")).toBe(Sparkles);
  });

  it("returns Zap component for trending types", () => {
    expect(getNotificationIcon("trending_story")).toBe(Zap);
    expect(getNotificationIcon("breaking_topic_update")).toBe(Zap);
  });

  it("returns Star component for premium types", () => {
    expect(getNotificationIcon("premium_trial_started")).toBe(Star);
    expect(getNotificationIcon("premium_subscription_failed")).toBe(Star);
  });

  it("returns Flame component for streak", () => {
    expect(getNotificationIcon("digest_streak")).toBe(Flame);
  });

  it("returns Bell as default for types matching no pattern", () => {
    // "onboarding_reminder" does not match streak/digest/trending/premium/etc.
    expect(getNotificationIcon("onboarding_reminder")).toBe(Bell);
  });
});

describe("getDeepLinkUrl", () => {
  it("returns digest URL when digestId present", () => {
    const url = getDeepLinkUrl({ digestId: "abc" }, "daily_digest_ready");
    expect(url).toBe("lumi://digest/abc");
  });

  it("returns story URL when storyId present", () => {
    const url = getDeepLinkUrl({ storyId: "xyz" }, "trending_story");
    expect(url).toBe("lumi://story/xyz");
  });

  it("returns premium URL for subscription types", () => {
    const url = getDeepLinkUrl({}, "premium_trial_ending");
    expect(url).toBe("lumi://premium");
  });

  it("returns null for unknown type with no data", () => {
    const url = getDeepLinkUrl({}, "digest_streak");
    expect(url).toBeNull();
  });
});
