import { useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAppStore } from "@/lib/store";

export type InteractionType =
  | "view"
  | "scroll_deep"
  | "bookmark"
  | "reaction"
  | "share"
  | "citation_click"
  | "external_link_open"
  | "skip"
  | "mute_topic";

interface TrackPayload {
  storyId?: string;
  categorySlug?: string;
  interactionType: InteractionType;
  metadata?: Record<string, unknown>;
}

// Fire-and-forget: never blocks the UI, never throws
export function useTrackInteraction() {
  const { userId } = useAppStore();

  return useCallback(
    (payload: TrackPayload) => {
      if (!userId) return;
      supabase.functions
        .invoke("track-interaction", {
          body: {
            story_id: payload.storyId ?? null,
            category_slug: payload.categorySlug ?? null,
            interaction_type: payload.interactionType,
            metadata: payload.metadata ?? {},
          },
        })
        .catch(() => {
          // Silently swallow — tracking failures must never affect UX
        });
    },
    [userId],
  );
}
