import { CATEGORIES } from "@/constants/categories";
import { TONES } from "@/constants/tones";
import { topicCapFor } from "@/constants/topics";
import type { DigestConfig, NamedDigestSetting } from "@/features/digest/types/digestConfig";
import type { UserPreferences } from "@/lib/store";
import { normalizeTopics } from "./userPreferences";

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

const DAY_NAMES: Record<string, string> = {
  MON: "monday", TUE: "tuesday", WED: "wednesday", THU: "thursday",
  FRI: "friday", SAT: "saturday", SUN: "sunday",
};

const ALL_SETTINGS: ReadonlySet<NamedDigestSetting> = new Set<NamedDigestSetting>([
  "topics", "tone", "frequency", "time", "channels", "style",
]);

interface ApplyOptions {
  isPremium: boolean;
  /** Settings the reply mentions; the others are only parser defaults. */
  named?: ReadonlySet<NamedDigestSetting>;
  /** The user's channels now. A chat setup can't express in-app delivery. */
  currentChannels?: string[];
}

/**
 * Turns a digest setup agreed in chat into a preferences update. Anything it
 * doesn't name, the plan doesn't allow, or isn't valid stays as the user had it.
 */
export function digestConfigToPreferences(
  config: DigestConfig,
  { isPremium, named = ALL_SETTINGS, currentChannels = [] }: ApplyOptions,
): Partial<UserPreferences> {
  const patch: Partial<UserPreferences> = {};
  if (named.has("style")) patch.digestStyle = config.style;

  const topics = normalizeTopics(config.topics).slice(0, topicCapFor(isPremium));
  if (named.has("topics") && topics.length) patch.topics = topics;

  const tone = TONES.find((t) => t.key === config.tone);
  if (named.has("tone") && tone && (isPremium || !tone.isPremium)) patch.tone = tone.key;

  if (named.has("frequency") && config.frequency === "weekly") {
    patch.dailyDigest = false;
    patch.weeklyDeepDive = true;
    const day = DAY_NAMES[config.schedule.days[0]?.toUpperCase()];
    if (day) patch.weeklyDeepDiveDay = day;
  } else if (named.has("frequency")) {
    patch.dailyDigest = true;
  }

  if (named.has("time") && TIME.test(config.schedule.time)) patch.deliveryTime = config.schedule.time;

  const channels = [
    config.notifications.push && "push",
    config.notifications.email && "email",
  ].filter((c): c is string => Boolean(c));
  if (named.has("channels") && channels.length) {
    if (currentChannels.includes("app")) channels.push("app");
    patch.channels = channels;
  }

  return patch;
}

/** One line confirming what the user's digest is now set to. */
export function describePreferences(p: UserPreferences): string {
  const topics = CATEGORIES.filter((c) => p.topics.includes(c.slug)).map((c) => c.name).join(", ");
  const cadence = p.dailyDigest ? "daily" : "weekly";
  return `Digest updated: ${topics || "all topics"} · ${cadence} at ${p.deliveryTime}`;
}
