jest.mock("@/lib/supabase", () => ({ supabase: {} }));

import { DEFAULT_DIGEST_CONFIG, type DigestConfig } from "@/features/digest/types/digestConfig";
import { digestConfigToPreferences } from "../lib/applyDigestConfig";

const config = (over: Partial<DigestConfig>): DigestConfig => ({
  ...DEFAULT_DIGEST_CONFIG,
  topics: ["ai"],
  ...over,
});
const free = { isPremium: false };

describe("digestConfigToPreferences", () => {
  it("maps topics, tone, time and channels", () => {
    const patch = digestConfigToPreferences(
      config({
        topics: ["ai", "finance"],
        tone: "casual",
        schedule: { ...DEFAULT_DIGEST_CONFIG.schedule, time: "07:30" },
        notifications: { push: false, email: true, sms: false },
      }),
      free,
    );
    expect(patch).toMatchObject({
      topics: ["ai", "finance"], tone: "casual", deliveryTime: "07:30",
      channels: ["email"], dailyDigest: true,
    });
  });

  it("keeps free users within their topic limit", () => {
    const topics = ["ai", "finance", "science", "sports", "gaming"];
    expect(digestConfigToPreferences(config({ topics }), free).topics).toHaveLength(3);
    expect(digestConfigToPreferences(config({ topics }), { isPremium: true }).topics).toHaveLength(5);
  });

  it("does not grant a premium tone to a free user", () => {
    expect(digestConfigToPreferences(config({ tone: "witty" }), free)).not.toHaveProperty("tone");
    expect(digestConfigToPreferences(config({ tone: "witty" }), { isPremium: true }).tone).toBe("witty");
  });

  it("switches to the weekly digest on the chosen day", () => {
    const schedule = { ...DEFAULT_DIGEST_CONFIG.schedule, days: ["FRI"] };
    expect(digestConfigToPreferences(config({ frequency: "weekly", schedule }), free)).toMatchObject({
      dailyDigest: false, weeklyDeepDive: true, weeklyDeepDiveDay: "friday",
    });
  });

  it("leaves settings alone when the reply's values are missing or invalid", () => {
    const patch = digestConfigToPreferences(
      config({
        topics: [],
        schedule: { ...DEFAULT_DIGEST_CONFIG.schedule, time: "8am" },
        notifications: { push: false, email: false, sms: false },
      }),
      free,
    );
    expect(patch).not.toHaveProperty("topics");
    expect(patch).not.toHaveProperty("deliveryTime");
    expect(patch).not.toHaveProperty("channels");
  });
});
