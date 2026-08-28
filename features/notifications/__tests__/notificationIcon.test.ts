import { getNotificationIcon } from "../utils/notificationIcon";
import { Sparkles, Zap, Star, Flame, Bell } from "lucide-react-native";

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

  it("returns Sparkles for missed_digest (preserves original .includes precedence)", () => {
    expect(getNotificationIcon("missed_digest")).toBe(Sparkles);
  });
});
