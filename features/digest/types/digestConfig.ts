export interface DigestSchedule {
  type: 'recurring';
  days: string[];
  time: string;
  timezone: string;
}

export interface DigestNotifications {
  email: boolean;
  sms: boolean;
  push: boolean;
}

export interface DigestSummaryStyle {
  includeWhyItMatters: boolean;
  neutralityPreferred: boolean;
}

// Digest presentation style. Orthogonal to `depth` (which controls length):
// 'standard' = the full briefing; 'bites' = a compact, conversational ~3-min
// daily digest (RFC-013). v1 applies 'bites' to daily digests only.
export type DigestStyle = 'standard' | 'bites';

export interface DigestConfig {
  topics: string[];
  tone: string;
  frequency: 'daily' | 'every_other_day' | 'weekly' | 'custom';
  schedule: DigestSchedule;
  notifications: DigestNotifications;
  format: 'quick_scan' | 'standard' | 'deep_dive';
  depth: 'quick_scan' | 'standard' | 'deep_dive';
  style: DigestStyle;
  summaryStyle: DigestSummaryStyle;
}

export const DEFAULT_DIGEST_CONFIG: DigestConfig = {
  topics: [],
  tone: 'neutral',
  frequency: 'daily',
  schedule: {
    type: 'recurring',
    days: [],
    time: '08:00',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
  },
  notifications: { email: false, sms: false, push: true },
  format: 'standard',
  depth: 'standard',
  style: 'standard',
  summaryStyle: { includeWhyItMatters: true, neutralityPreferred: false },
};

export const VALID_TOPICS = ['ai', 'technology', 'finance', 'startups', 'politics', 'sports', 'gaming', 'science', 'business'];
export const VALID_TONES = ['neutral', 'casual', 'professional', 'witty', 'empathetic'];
export const VALID_FREQUENCIES = ['daily', 'every_other_day', 'weekly', 'custom'];
export const VALID_FORMATS = ['quick_scan', 'standard', 'deep_dive'];
export const VALID_STYLES = ['standard', 'bites'] as const;
export const DAYS_OF_WEEK = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];

const DIGEST_CONFIG_BLOCK = /```digest_config\s*\n([\s\S]*?)\n```/;

export type NamedDigestSetting = 'topics' | 'tone' | 'frequency' | 'time' | 'channels' | 'style';

/**
 * Which settings a reply actually names. parseDigestConfigFromMessage fills the
 * rest with defaults, which must not be saved over what the user already has.
 */
export function namedDigestSettings(content: string): Set<NamedDigestSetting> {
  const named = new Set<NamedDigestSetting>();
  const match = content.match(DIGEST_CONFIG_BLOCK);
  if (!match) return named;
  try {
    const raw = JSON.parse(match[1]);
    if (raw?.topics != null) named.add('topics');
    if (raw?.tone != null) named.add('tone');
    if (raw?.frequency != null) named.add('frequency');
    if (raw?.schedule?.time != null) named.add('time');
    if (raw?.notifications != null) named.add('channels');
    if (raw?.style != null) named.add('style');
  } catch {
    // Not valid JSON: the parser rejects the block too, so nothing is saved.
  }
  return named;
}

export function parseDigestConfigFromMessage(content: string): DigestConfig | null {
  const match = content.match(DIGEST_CONFIG_BLOCK);
  if (!match) return null;
  try {
    const parsed = JSON.parse(match[1]);
    return {
      topics: Array.isArray(parsed.topics)
        ? parsed.topics.filter((t: string) => VALID_TOPICS.includes(t.toLowerCase())).map((t: string) => t.toLowerCase())
        : [],
      tone: VALID_TONES.includes(parsed.tone) ? parsed.tone : 'neutral',
      frequency: VALID_FREQUENCIES.includes(parsed.frequency) ? parsed.frequency : 'daily',
      schedule: {
        type: 'recurring',
        days: Array.isArray(parsed.schedule?.days) ? parsed.schedule.days : [],
        time: parsed.schedule?.time || '08:00',
        timezone: parsed.schedule?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
      },
      notifications: {
        email: !!parsed.notifications?.email,
        sms: !!parsed.notifications?.sms,
        push: parsed.notifications?.push !== false,
      },
      format: VALID_FORMATS.includes(parsed.format) ? parsed.format : 'standard',
      depth: VALID_FORMATS.includes(parsed.depth) ? parsed.depth : 'standard',
      style: (VALID_STYLES as readonly string[]).includes(parsed.style) ? parsed.style : 'standard',
      summaryStyle: {
        includeWhyItMatters: parsed.summaryStyle?.includeWhyItMatters !== false,
        neutralityPreferred: !!parsed.summaryStyle?.neutralityPreferred,
      },
    };
  } catch {
    return null;
  }
}

/** Hides the machine-readable setup block, including while it's still arriving. */
export function stripDigestConfig(content: string): string {
  return content.replace(/```digest_config[\s\S]*?(```|$)/g, '').trim();
}

export function validateDigestConfig(config: DigestConfig, recurringEnabled?: boolean): string[] {
  const errors: string[] = [];
  if (!config.topics.length) errors.push('At least one topic is required.');
  const invalidTopics = config.topics.filter((t) => !VALID_TOPICS.includes(t));
  if (invalidTopics.length) errors.push(`Unknown topic(s): ${invalidTopics.join(', ')}.`);
  if (!VALID_TONES.includes(config.tone)) errors.push(`Unknown tone "${config.tone}".`);
  if (!VALID_FORMATS.includes(config.format)) errors.push(`Unknown format "${config.format}".`);
  if (!VALID_FORMATS.includes(config.depth)) errors.push(`Unknown depth "${config.depth}".`);
  if (!(VALID_STYLES as readonly string[]).includes(config.style)) errors.push(`Unknown style "${config.style}".`);
  if (config.frequency === 'weekly' && !config.schedule.days.length) errors.push('Weekly frequency requires at least one day.');
  if (config.frequency === 'custom' && !config.schedule.days.length) errors.push('Custom schedule requires specific days.');
  if (recurringEnabled && !config.notifications.email && !config.notifications.push && !config.notifications.sms) {
    errors.push('At least one notification method is required for recurring delivery.');
  }
  return errors;
}
