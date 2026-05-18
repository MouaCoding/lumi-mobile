export function isInQuietHours(
  quietStart: string | null,
  quietEnd: string | null,
  timezone: string,
): boolean {
  if (!quietStart || !quietEnd) return false;

  const now = new Date();
  const timeStr = now.toLocaleTimeString("en-US", {
    timeZone: timezone,
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
  });

  return isTimeBetween(timeStr, quietStart, quietEnd);
}

function isTimeBetween(current: string, start: string, end: string): boolean {
  const toMinutes = (t: string) => {
    const [h, m] = t.split(":").map(Number);
    return h * 60 + m;
  };
  const c = toMinutes(current);
  const s = toMinutes(start);
  const e = toMinutes(end);
  if (s <= e) return c >= s && c <= e;
  return c >= s || c <= e; // crosses midnight
}

export function formatQuietHoursLabel(
  start: string | null,
  end: string | null,
): string {
  if (!start || !end) return "Off";
  return `${formatTime(start)} – ${formatTime(end)}`;
}

function formatTime(time: string): string {
  const [h, m] = time.split(":").map(Number);
  const period = h >= 12 ? "PM" : "AM";
  const hour = h % 12 || 12;
  return `${hour}:${String(m).padStart(2, "0")} ${period}`;
}

export function getUserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return "UTC";
  }
}

export function isWeekend(): boolean {
  const day = new Date().getDay();
  return day === 0 || day === 6;
}

// Returns hours/minutes as a "HH:MM" string from a Date
export function toTimeString(date: Date): string {
  const h = String(date.getHours()).padStart(2, "0");
  const m = String(date.getMinutes()).padStart(2, "0");
  return `${h}:${m}`;
}
