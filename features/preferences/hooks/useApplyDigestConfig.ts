import { useCallback } from "react";
import {
  namedDigestSettings,
  parseDigestConfigFromMessage,
} from "@/features/digest/types/digestConfig";
import { useAppStore } from "@/lib/store";
import { describePreferences, digestConfigToPreferences } from "../lib/applyDigestConfig";
import { useSavePreferences } from "./useSavePreferences";

/**
 * Saves any digest setup contained in a finished chat reply. Resolves to a
 * confirmation line, or null when the reply had none or it couldn't be saved.
 */
export function useApplyDigestConfig() {
  const { save } = useSavePreferences();

  return useCallback(
    async (reply: string): Promise<string | null> => {
      const config = parseDigestConfigFromMessage(reply);
      if (!config) return null;
      const { isPremium, preferences } = useAppStore.getState();
      const patch = digestConfigToPreferences(config, {
        isPremium,
        named: namedDigestSettings(reply),
        currentChannels: preferences.channels,
      });
      if (!Object.keys(patch).length) return null;
      const saved = await save(patch);
      return saved ? describePreferences(useAppStore.getState().preferences) : null;
    },
    [save],
  );
}
