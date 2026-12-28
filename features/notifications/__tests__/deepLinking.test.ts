import {
  parseDeepLinkUrl,
  resolveNotificationTarget,
  isSafeId,
  getDeepLinkUrl,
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
    expect(result?.pathname).toBe("/digest/[id]");
    expect(result?.params?.id).toBe("abc123");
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

  it("leaves the end of a sign-in alone", () => {
    expect(parseDeepLinkUrl("lumi://auth/callback?code=abc")).toBeNull();
  });

  it("leaves a password reset alone", () => {
    expect(parseDeepLinkUrl("lumi://new-password#access_token=a.b/c&type=recovery")).toBeNull();
  });

  it("falls back to tabs root for unknown segments", () => {
    const result = parseDeepLinkUrl("lumi://unknown/path");
    expect(result?.pathname).toBe("/(tabs)/");
  });

  it("drops an unsafe digest id but still routes to the tab", () => {
    const result = parseDeepLinkUrl("lumi://digest/..%2f..%2fetc");
    expect(result?.pathname).toBe("/(tabs)/");
    expect(result?.params?.digestId).toBeUndefined();
  });

  it("refuses to route to a story with an unsafe id", () => {
    expect(parseDeepLinkUrl("lumi://story/../../secret")).toBeNull();
    expect(parseDeepLinkUrl("lumi://story/has spaces")).toBeNull();
  });
});

describe("isSafeId", () => {
  it("accepts UUIDs and simple tokens", () => {
    expect(isSafeId("550e8400-e29b-41d4-a716-446655440000")).toBe(true);
    expect(isSafeId("abc123")).toBe(true);
  });

  it("rejects traversal, injection, and oversized values", () => {
    expect(isSafeId("../../etc/passwd")).toBe(false);
    expect(isSafeId("a b")).toBe(false);
    expect(isSafeId("'; DROP TABLE--")).toBe(false);
    expect(isSafeId("x".repeat(65))).toBe(false);
    expect(isSafeId(undefined)).toBe(false);
    expect(isSafeId(123)).toBe(false);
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

  it("ignores an unsafe storyId in push data and falls back to type routing", () => {
    const n = makeNotification({
      type: "daily_digest_ready",
      data: { storyId: "../../admin" },
    });
    const target = resolveNotificationTarget(n);
    // Must NOT route to /story/[id] with the poisoned id.
    expect(target?.pathname).toBe("/(tabs)/");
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
