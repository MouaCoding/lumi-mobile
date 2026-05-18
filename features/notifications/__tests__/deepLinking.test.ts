import {
  parseDeepLinkUrl,
  resolveNotificationTarget,
} from "../utils/deepLinking";
import type { AppNotification } from "../types";

function makeNotification(
  overrides: Partial<AppNotification> = {},
): AppNotification {
  return {
    id: "n1",
    user_id: "u1",
    type: "daily_digest_ready",
    title: "Digest Ready",
    body: "Your digest is ready.",
    data: {},
    priority: "normal",
    delivery_channels: ["push"],
    read: false,
    read_at: null,
    created_at: new Date().toISOString(),
    ...overrides,
  };
}

describe("parseDeepLinkUrl", () => {
  it("returns null for non-lumi URLs", () => {
    expect(parseDeepLinkUrl("https://example.com")).toBeNull();
    expect(parseDeepLinkUrl("")).toBeNull();
  });

  it("parses lumi://digest/:id", () => {
    const result = parseDeepLinkUrl("lumi://digest/abc123");
    expect(result?.pathname).toBe("/(tabs)/");
    expect(result?.params?.digestId).toBe("abc123");
  });

  it("parses lumi://story/:id", () => {
    const result = parseDeepLinkUrl("lumi://story/xyz456");
    expect(result?.pathname).toBe("/story/[id]");
    expect(result?.params?.id).toBe("xyz456");
  });

  it("parses lumi://settings/notifications", () => {
    const result = parseDeepLinkUrl("lumi://settings/notifications");
    expect(result?.pathname).toBe("/settings/notifications");
  });

  it("parses lumi://premium", () => {
    const result = parseDeepLinkUrl("lumi://premium");
    expect(result?.pathname).toBe("/(tabs)/settings");
  });

  it("falls back to tabs root for unknown segments", () => {
    const result = parseDeepLinkUrl("lumi://unknown/path");
    expect(result?.pathname).toBe("/(tabs)/");
  });
});

describe("resolveNotificationTarget", () => {
  it("resolves to story screen when storyId present", () => {
    const n = makeNotification({ data: { storyId: "s1" } });
    const target = resolveNotificationTarget(n);
    expect(target?.pathname).toBe("/story/[id]");
    expect(target?.params?.id).toBe("s1");
  });

  it("resolves to digest tab for digest type", () => {
    const n = makeNotification({ type: "daily_digest_ready" });
    const target = resolveNotificationTarget(n);
    expect(target?.pathname).toBe("/(tabs)/");
  });

  it("resolves to settings for premium types", () => {
    const n = makeNotification({ type: "premium_subscription_failed" });
    const target = resolveNotificationTarget(n);
    expect(target?.pathname).toBe("/(tabs)/settings");
  });

  it("resolves to onboarding for onboarding_reminder", () => {
    const n = makeNotification({ type: "onboarding_reminder" });
    const target = resolveNotificationTarget(n);
    expect(target?.pathname).toBe("/(onboarding)/topics");
  });
});
