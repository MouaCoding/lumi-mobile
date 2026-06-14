import { supabase } from '@/lib/supabase';
import type { UserPreferences } from '@/lib/store';

const TOPIC_MAP: Record<string, string> = {
  tech: 'technology',
  technology: 'technology',
  ai: 'ai',
  'artificial intelligence': 'ai',
  finance: 'finance',
  stocks: 'finance',
  market: 'finance',
  crypto: 'finance',
  startup: 'startups',
  startups: 'startups',
  politic: 'politics',
  politics: 'politics',
  policy: 'politics',
  sport: 'sports',
  sports: 'sports',
  gaming: 'gaming',
  game: 'gaming',
  science: 'science',
  climate: 'science',
  business: 'business',
};

const VALID_TOPICS = new Set([
  'ai', 'technology', 'finance', 'startups', 'politics',
  'sports', 'gaming', 'science', 'business',
]);

const TONE_MAP: Record<string, string> = {
  'calm-sage': 'neutral',
  'curious-scout': 'casual',
  'direct-reporter': 'professional',
};

const CHANNEL_MAP: Record<string, string> = {
  app: 'in_app',
  push: 'push',
  email: 'email',
};

export function normalizeTopics(topics: string[]) {
  const normalized = topics
    .map((topic) => TOPIC_MAP[topic] || topic)
    .filter((topic) => VALID_TOPICS.has(topic));
  return Array.from(new Set(normalized));
}

export function normalizeTone(tone: string) {
  return TONE_MAP[tone] || tone || 'neutral';
}

export function normalizeChannels(channels: string[]) {
  const mapped = (channels.length ? channels : ['push']).map(
    (channel) => CHANNEL_MAP[channel] || channel
  );
  return Array.from(new Set(mapped));
}

export async function ensureProfileForUser(userId: string, displayName?: string | null) {
  const { error } = await supabase.from('profiles').upsert(
    {
      id: userId,
      display_name: displayName ?? '',
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    },
    { onConflict: 'id' }
  );
  if (error) throw error;
}

export async function persistUserPreferences(userId: string, preferences: UserPreferences) {
  const payload = {
    user_id: userId,
    selected_topics: normalizeTopics(preferences.topics) as any,
    selected_tone: normalizeTone(preferences.tone) as any,
    daily_digest: preferences.dailyDigest,
    weekly_deep_dive: preferences.weeklyDeepDive,
    delivery_time: preferences.deliveryTime || '08:00',
    weekly_delivery_day: preferences.weeklyDeepDiveDay || 'sunday',
    delivery_channels: normalizeChannels(preferences.channels) as any,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    digest_style: preferences.digestStyle ?? 'standard',
  };

  const { error } = await supabase
    .from('user_preferences')
    // payload cast: digest_style column (RFC-013) isn't in the read-only
    // generated types yet; the column exists via migration.
    .upsert(payload as never, { onConflict: 'user_id' });

  if (error) throw error;
  return payload;
}
