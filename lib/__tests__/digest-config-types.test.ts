import {
  parseDigestConfigFromMessage,
  validateDigestConfig,
  DEFAULT_DIGEST_CONFIG,
  VALID_TOPICS,
  VALID_TONES,
  type DigestConfig,
} from "../digest-config-types";

// ─── parseDigestConfigFromMessage ────────────────────────────────────────────

describe("parseDigestConfigFromMessage", () => {
  function fence(obj: object) {
    return "```digest_config\n" + JSON.stringify(obj) + "\n```";
  }

  it("returns null when no digest_config fence is present", () => {
    expect(parseDigestConfigFromMessage("Here is some plain text.")).toBeNull();
  });

  it("returns null when the fence contains invalid JSON", () => {
    expect(parseDigestConfigFromMessage("```digest_config\nnot-json\n```")).toBeNull();
  });

  it("parses a fully valid config", () => {
    const raw = {
      topics: ["ai", "technology"],
      tone: "casual",
      frequency: "daily",
      schedule: { type: "recurring", days: ["MON", "FRI"], time: "07:30", timezone: "America/New_York" },
      notifications: { email: true, sms: false, push: true },
      format: "standard",
      depth: "deep_dive",
      summaryStyle: { includeWhyItMatters: true, neutralityPreferred: true },
    };
    const result = parseDigestConfigFromMessage(fence(raw));
    expect(result).not.toBeNull();
    expect(result!.topics).toEqual(["ai", "technology"]);
    expect(result!.tone).toBe("casual");
    expect(result!.frequency).toBe("daily");
    expect(result!.schedule.time).toBe("07:30");
    expect(result!.notifications.email).toBe(true);
    expect(result!.format).toBe("standard");
    expect(result!.depth).toBe("deep_dive");
    expect(result!.summaryStyle.neutralityPreferred).toBe(true);
  });

  it("normalises topic slugs to lowercase", () => {
    const result = parseDigestConfigFromMessage(fence({ topics: ["AI", "Technology"] }));
    expect(result!.topics).toEqual(["ai", "technology"]);
  });

  it("filters out topics that are not in VALID_TOPICS", () => {
    const result = parseDigestConfigFromMessage(fence({ topics: ["ai", "fakecategory", "finance"] }));
    expect(result!.topics).toEqual(["ai", "finance"]);
  });

  it("returns empty topics array when none are valid", () => {
    const result = parseDigestConfigFromMessage(fence({ topics: ["notreal", "alsonotreal"] }));
    expect(result!.topics).toEqual([]);
  });

  it("validates tone against VALID_TONES — falls back to neutral for unknown tone", () => {
    const result = parseDigestConfigFromMessage(fence({ tone: "aggressive" }));
    expect(result!.tone).toBe("neutral");
  });

  it("accepts every valid tone (PRD §10.2 companion tone selection)", () => {
    for (const tone of VALID_TONES) {
      const result = parseDigestConfigFromMessage(fence({ tone }));
      expect(result!.tone).toBe(tone);
    }
  });

  it("falls back to daily frequency when frequency is missing", () => {
    const result = parseDigestConfigFromMessage(fence({}));
    expect(result!.frequency).toBe("daily");
  });

  it("falls back to daily frequency when frequency is not in VALID_FREQUENCIES", () => {
    const result = parseDigestConfigFromMessage(fence({ frequency: "hourly" }));
    expect(result!.frequency).toBe("daily");
  });

  it("defaults push to true when notifications block is absent", () => {
    const result = parseDigestConfigFromMessage(fence({}));
    expect(result!.notifications.push).toBe(true);
  });

  it("respects explicit push: false", () => {
    const result = parseDigestConfigFromMessage(fence({ notifications: { push: false } }));
    expect(result!.notifications.push).toBe(false);
  });

  it("defaults format to standard when format is invalid", () => {
    const result = parseDigestConfigFromMessage(fence({ format: "super_detail" }));
    expect(result!.format).toBe("standard");
  });

  it("defaults style to standard when style is absent (RFC-013)", () => {
    const result = parseDigestConfigFromMessage(fence({}));
    expect(result!.style).toBe("standard");
  });

  it("accepts the bites style", () => {
    const result = parseDigestConfigFromMessage(fence({ style: "bites" }));
    expect(result!.style).toBe("bites");
  });

  it("falls back to standard for an unknown style", () => {
    const result = parseDigestConfigFromMessage(fence({ style: "espresso" }));
    expect(result!.style).toBe("standard");
  });

  it("defaults includeWhyItMatters to true when summaryStyle is absent", () => {
    const result = parseDigestConfigFromMessage(fence({}));
    expect(result!.summaryStyle.includeWhyItMatters).toBe(true);
  });

  it("parses config embedded in surrounding prose", () => {
    const msg =
      "Sure! Here is your updated config:\n\n" +
      fence({ topics: ["sports"], tone: "witty" }) +
      "\n\nLet me know if you want changes.";
    const result = parseDigestConfigFromMessage(msg);
    expect(result!.topics).toEqual(["sports"]);
    expect(result!.tone).toBe("witty");
  });

  it("every valid VALID_TOPICS slug is accepted without filtering (PRD §8 category strategy)", () => {
    const result = parseDigestConfigFromMessage(fence({ topics: VALID_TOPICS }));
    expect(result!.topics).toEqual(VALID_TOPICS);
  });
});

// ─── validateDigestConfig ────────────────────────────────────────────────────

describe("validateDigestConfig", () => {
  function makeConfig(overrides: Partial<DigestConfig> = {}): DigestConfig {
    return {
      ...DEFAULT_DIGEST_CONFIG,
      topics: ["ai"],
      ...overrides,
    };
  }

  it("returns no errors for a minimal valid config", () => {
    expect(validateDigestConfig(makeConfig())).toEqual([]);
  });

  it("returns no errors for the bites style (RFC-013)", () => {
    expect(validateDigestConfig(makeConfig({ style: "bites" }))).toEqual([]);
  });

  it("returns an error for an unknown style", () => {
    const errors = validateDigestConfig(makeConfig({ style: "espresso" as never }));
    expect(errors.some((e) => /style/i.test(e))).toBe(true);
  });

  it("returns an error when topics is empty (PRD §10.2 at least one topic required)", () => {
    const errors = validateDigestConfig(makeConfig({ topics: [] }));
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0]).toMatch(/topic/i);
  });

  it("returns an error for weekly frequency without schedule days", () => {
    const errors = validateDigestConfig(
      makeConfig({ frequency: "weekly", schedule: { type: "recurring", days: [], time: "08:00", timezone: "UTC" } }),
    );
    expect(errors.some((e) => /weekly/i.test(e))).toBe(true);
  });

  it("returns no error for weekly frequency when days are provided", () => {
    const errors = validateDigestConfig(
      makeConfig({
        frequency: "weekly",
        schedule: { type: "recurring", days: ["MON"], time: "08:00", timezone: "UTC" },
      }),
    );
    expect(errors).toEqual([]);
  });

  it("returns an error for custom frequency without schedule days", () => {
    const errors = validateDigestConfig(
      makeConfig({ frequency: "custom", schedule: { type: "recurring", days: [], time: "08:00", timezone: "UTC" } }),
    );
    expect(errors.some((e) => /custom/i.test(e))).toBe(true);
  });

  it("returns an error when recurringEnabled=true and no notification channel is set", () => {
    const errors = validateDigestConfig(
      makeConfig({ notifications: { email: false, sms: false, push: false } }),
      true,
    );
    expect(errors.some((e) => /notification/i.test(e))).toBe(true);
  });

  it("returns no error when recurringEnabled=true and at least one channel is active", () => {
    const errors = validateDigestConfig(
      makeConfig({ notifications: { email: false, sms: false, push: true } }),
      true,
    );
    expect(errors).toEqual([]);
  });

  it("can return multiple errors simultaneously", () => {
    const errors = validateDigestConfig(
      makeConfig({
        topics: [],
        frequency: "weekly",
        schedule: { type: "recurring", days: [], time: "08:00", timezone: "UTC" },
      }),
    );
    expect(errors.length).toBeGreaterThanOrEqual(2);
  });
});
