import { useCallback } from "react";
import { showAlert } from "@/lib/dialog";
import { useAppStore, type UserPreferences } from "@/lib/store";
import {
  loadUserPreferences,
  persistUserPreferences,
} from "@/features/preferences/lib/userPreferences";

/**
 * Single facade for editing user preferences: patches the store optimistically,
 * persists to Supabase, and rolls back + surfaces an alert on failure.
 *
 * Replaces the ~10 call sites that each hand-rolled
 * `setPreferences(patch); persistUserPreferences(userId, {...}).catch(() => {})`
 * — every one of those swallowed failures silently, leaving local state and the
 * DB permanently out of sync on a dropped connection (docs/ENGINEERING_AUDIT.md
 * F-2 / §12).
 */
export function useSavePreferences() {
  const save = useCallback(async (patch: Partial<UserPreferences>): Promise<boolean> => {
    const userId = useAppStore.getState().userId;
    let previous = useAppStore.getState().preferences;

    // Optimistic update — applies even when signed out (e.g. mid-onboarding).
    useAppStore.getState().setPreferences(patch);

    if (!userId) return true;

    try {
      if (!useAppStore.getState().arePreferencesLoaded) {
        // Startup couldn't load them, so the store holds defaults. Writing those
        // would replace everything the user had chosen.
        previous = (await loadUserPreferences(userId)) ?? previous;
        useAppStore.getState().setPreferences({ ...previous, ...patch });
        useAppStore.getState().setPreferencesLoaded(true);
      }
      await persistUserPreferences(userId, useAppStore.getState().preferences);
      return true;
    } catch {
      useAppStore.getState().setPreferences(previous);
      showAlert("danger", "Couldn't save your changes", "Check your connection and try again.");
      return false;
    }
  }, []);

  return { save };
}
