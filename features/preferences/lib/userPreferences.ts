import { supabase } from '@/lib/supabase';
import type { UserPreferences } from '@/lib/store';
import type { CategorySlug } from '@/constants/categories';
import { toDbChannels, toUiChannels } from '@/constants/channels';
import type { Database } from '@/types/supabase';

type ToneKey = Database['public']['Enums']['tone_key'];

const TOPIC_MAP: Record<string, CategorySlug> = {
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

const VALID_TOPICS = new Set<CategorySlug>([
  'ai', 'technology', 'finance', 'startups', 'politics',
  'sports', 'gaming', 'science', 'business',
]);

const TONE_MAP: Record<string, ToneKey> = {
  'calm-sage': 'neutral',
  'curious-scout': 'casual',
  'direct-reporter': 'professional',
};

const VALID_TONES = new Set<ToneKey>(['neutral', 'casual', 'professional', 'witty', 'empathetic']);

export function normalizeTopics(topics: string[]): CategorySlug[] {
  const normalized = topics
    .map((topic) => TOPIC_MAP[topic] ?? (topic as CategorySlug))
    .filter((topic) => VALID_TOPICS.has(topic));
  return Array.from(new Set(normalized));
}

export function normalizeTone(tone: string): ToneKey {
  const mapped = TONE_MAP[tone] ?? (tone as ToneKey);
  return VALID_TONES.has(mapped) ? mapped : 'neutral';
}

export const normalizeChannels = toDbChannels;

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

/** Reads the saved preferences, or null when the user has none yet. Throws if it can't. */
export async function loadUserPreferences(userId: string): Promise<UserPreferences | null> {
  const { data, error } = await supabase
    .from('user_preferences')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return {
    topics: data.selected_topics ?? [],
    tone: data.selected_tone ?? 'neutral',
    dailyDigest: data.daily_digest,
    weeklyDeepDive: data.weekly_deep_dive,
    deliveryTime: data.delivery_time?.slice(0, 5) ?? '08:00',
    weeklyDeepDiveDay: data.weekly_delivery_day ?? 'sunday',
    channels: toUiChannels(data.delivery_channels ?? ['push']),
    digestStyle: data.digest_style === 'bites' ? 'bites' : 'standard',
  };
}

export async function persistUserPreferences(userId: string, preferences: UserPreferences) {
  const payload = {
    user_id: userId,
    selected_topics: normalizeTopics(preferences.topics),
    selected_tone: normalizeTone(preferences.tone),
    daily_digest: preferences.dailyDigest,
    weekly_deep_dive: preferences.weeklyDeepDive,
    delivery_time: preferences.deliveryTime || '08:00',
    weekly_delivery_day: preferences.weeklyDeepDiveDay || 'sunday',
    delivery_channels: normalizeChannels(preferences.channels),
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    digest_style: preferences.digestStyle ?? 'standard',
  };

  const { error } = await supabase
    .from('user_preferences')
    .upsert(payload, { onConflict: 'user_id' });

  if (error) throw error;
  return payload;
}
