import { getNotificationIcon, getNotificationLumi } from "../utils/notificationIcon";
import { Bell, Broadcast, Crown, Fire, Newspaper, TrendUp } from "@/components/icons";

jest.mock("expo-image", () => ({ Image: "ExpoImage" }));

describe("getNotificationIcon", () => {
  it("shows a newspaper for digests, a missed one included", () => {
    expect(getNotificationIcon("daily_digest_ready")).toBe(Newspaper);
    expect(getNotificationIcon("weekly_digest_ready")).toBe(Newspaper);
    expect(getNotificationIcon("missed_digest")).toBe(Newspaper);
  });

  it("tells trending and breaking news apart", () => {
    expect(getNotificationIcon("trending_story")).toBe(TrendUp);
    expect(getNotificationIcon("breaking_topic_update")).toBe(Broadcast);
  });

  it("shows a crown for premium types", () => {
    expect(getNotificationIcon("premium_trial_started")).toBe(Crown);
    expect(getNotificationIcon("premium_subscription_failed")).toBe(Crown);
  });

  it("shows a flame for a streak and a bell for everything else", () => {
    expect(getNotificationIcon("digest_streak")).toBe(Fire);
    expect(getNotificationIcon("onboarding_reminder")).toBe(Bell);
  });
});

describe("getNotificationLumi", () => {
  it("is sad about bad news and brings the paper for a new digest", () => {
    expect(getNotificationLumi("digest_failed")).toBe("danger");
    expect(getNotificationLumi("daily_digest_ready")).toBe("bite");
    expect(getNotificationLumi("onboarding_reminder")).toBe("info");
  });
});
