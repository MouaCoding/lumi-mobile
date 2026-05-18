import { formatQuietHoursLabel } from "../utils/quietHours";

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
