import {
  isInQuietHours,
  formatQuietHoursLabel,
  toTimeString,
  getUserTimezone,
} from "../utils/quietHours";

// ─── isInQuietHours ───────────────────────────────────────────────────────────
// Uses fake timers so "now" is deterministic. Tests pass UTC timezone to avoid
// locale-dependent toLocaleTimeString differences across CI environments.

describe("isInQuietHours", () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("returns false when quietStart is null", () => {
    jest.setSystemTime(new Date("2026-05-18T23:00:00Z"));
    expect(isInQuietHours(null, "08:00", "UTC")).toBe(false);
  });

  it("returns false when quietEnd is null", () => {
    jest.setSystemTime(new Date("2026-05-18T23:00:00Z"));
    expect(isInQuietHours("22:00", null, "UTC")).toBe(false);
  });

  it("returns false when both are null", () => {
    expect(isInQuietHours(null, null, "UTC")).toBe(false);
  });

  it("returns true when time is within a same-day range (10:00 in 09:00–12:00)", () => {
    jest.setSystemTime(new Date("2026-05-18T10:00:00Z"));
    expect(isInQuietHours("09:00", "12:00", "UTC")).toBe(true);
  });

  it("returns false when time is outside a same-day range (08:00 vs 09:00–12:00)", () => {
    jest.setSystemTime(new Date("2026-05-18T08:00:00Z"));
    expect(isInQuietHours("09:00", "12:00", "UTC")).toBe(false);
  });

  it("returns true when time is in the overnight span (23:30 in 22:00–08:00)", () => {
    jest.setSystemTime(new Date("2026-05-18T23:30:00Z"));
    expect(isInQuietHours("22:00", "08:00", "UTC")).toBe(true);
  });

  it("returns true when time is in the morning portion of overnight span (07:00 in 22:00–08:00)", () => {
    jest.setSystemTime(new Date("2026-05-18T07:00:00Z"));
    expect(isInQuietHours("22:00", "08:00", "UTC")).toBe(true);
  });

  it("returns false when time is outside the overnight span (12:00 in 22:00–08:00)", () => {
    jest.setSystemTime(new Date("2026-05-18T12:00:00Z"));
    expect(isInQuietHours("22:00", "08:00", "UTC")).toBe(false);
  });

  it("returns true at the exact start boundary", () => {
    jest.setSystemTime(new Date("2026-05-18T22:00:00Z"));
    expect(isInQuietHours("22:00", "08:00", "UTC")).toBe(true);
  });

  it("returns true at the exact end boundary", () => {
    jest.setSystemTime(new Date("2026-05-18T08:00:00Z"));
    expect(isInQuietHours("22:00", "08:00", "UTC")).toBe(true);
  });

  it("handles a midnight (00:00) start correctly — midnight is within 23:00–06:00", () => {
    jest.setSystemTime(new Date("2026-05-18T00:00:00Z"));
    expect(isInQuietHours("23:00", "06:00", "UTC")).toBe(true);
  });
});

// ─── toTimeString ─────────────────────────────────────────────────────────────

describe("toTimeString", () => {
  it("formats midnight as '00:00'", () => {
    const d = new Date("2026-05-18T00:00:00");
    d.setHours(0, 0, 0, 0);
    expect(toTimeString(d)).toBe("00:00");
  });

  it("formats noon as '12:00'", () => {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    expect(toTimeString(d)).toBe("12:00");
  });

  it("pads single-digit hours and minutes", () => {
    const d = new Date();
    d.setHours(9, 5, 0, 0);
    expect(toTimeString(d)).toBe("09:05");
  });
});

// ─── getUserTimezone ──────────────────────────────────────────────────────────

describe("getUserTimezone", () => {
  it("returns a non-empty string", () => {
    const tz = getUserTimezone();
    expect(typeof tz).toBe("string");
    expect(tz.length).toBeGreaterThan(0);
  });
});

// ─── formatQuietHoursLabel ────────────────────────────────────────────────────

describe("formatQuietHoursLabel", () => {
  it("returns Off when no times set", () => {
    expect(formatQuietHoursLabel(null, null)).toBe("Off");
    expect(formatQuietHoursLabel("22:00", null)).toBe("Off");
  });

  it("formats times in 12-hour format", () => {
    const label = formatQuietHoursLabel("22:00", "07:00");
    expect(label).toBe("10:00 PM – 7:00 AM");
  });

  it("handles midnight correctly", () => {
    const label = formatQuietHoursLabel("00:00", "06:00");
    expect(label).toBe("12:00 AM – 6:00 AM");
  });

  it("formats noon correctly", () => {
    const label = formatQuietHoursLabel("12:00", "13:00");
    expect(label).toBe("12:00 PM – 1:00 PM");
  });
});
