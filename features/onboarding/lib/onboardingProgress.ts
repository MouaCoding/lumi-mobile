import * as Sentry from "@sentry/react-native";
import { supabase } from "@/lib/supabase";
import type { UserPreferences } from "@/lib/store";
import {
  normalizeChannels,
  normalizeTone,
  normalizeTopics,
  persistUserPreferences,
} from "@/features/preferences/lib/userPreferences";
import { ONBOARDING_STEP_COUNT } from "./steps";

// Each save writes the whole preferences row, so saves must land in the order
// they were made: a slow step-1 write finishing after step 2 would undo it.
let queue: Promise<void> = Promise.resolve();

/**
 * Saves a finished step in the background so the user can move on immediately
 * and resume later. A failure is reported but never blocks: the final step
 * writes everything again and does surface errors.
 */
export function saveOnboardingProgress(
  userId: string,
  preferences: UserPreferences,
  completedSteps: number,
): Promise<void> {
  queue = queue.then(async () => {
    try {
      await persistUserPreferences(userId, preferences);
      const { error } = await supabase
        .from("profiles")
        .update({ onboarding_step: completedSteps })
        .eq("id", userId);
      if (error) throw error;
    } catch (err) {
      Sentry.captureException(err, { extra: { step: `onboarding_progress_${completedSteps}` } });
    }
  });
  return queue;
}

/** Saves the final choices and marks onboarding complete. Throws if it can't. */
export async function completeOnboarding(
  userId: string,
  preferences: UserPreferences,
): Promise<void> {
  await queue;
  await persistUserPreferences(userId, preferences);

  const { error } = await supabase.rpc("complete_onboarding", {
    _topics: normalizeTopics(preferences.topics),
    _tone: normalizeTone(preferences.tone),
    _delivery_time: preferences.deliveryTime || "08:00",
    _channels: normalizeChannels(preferences.channels),
    _daily: preferences.dailyDigest,
    _weekly: preferences.weeklyDeepDive,
    _timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
    _digest_config: null,
  });
  if (!error) return;

  Sentry.captureException(error, { extra: { step: "complete_onboarding_rpc" } });
  const { error: fallbackError } = await supabase
    .from("profiles")
    .update({ onboarding_completed: true, onboarding_step: ONBOARDING_STEP_COUNT })
    .eq("id", userId);
  if (fallbackError) {
    Sentry.captureException(fallbackError, { extra: { step: "complete_onboarding_fallback" } });
    throw fallbackError;
  }
}
