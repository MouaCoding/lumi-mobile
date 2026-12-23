import { useState, useCallback } from "react";
import * as Haptics from "expo-haptics";
import { supabase } from "@/lib/supabase";
import { queryClient } from "@/lib/query-client";
import { NOTIFICATIONS_QUERY_KEY } from "@/features/notifications/hooks/useNotifications";
import { UNREAD_COUNT_QUERY_KEY } from "@/features/notifications/hooks/useUnreadNotifications";

export interface GenerateResult {
  succeeded: number;
  failed: number;
  noContent: number;
}

export interface GenerateOptions {
  /** User's preferred tone (already normalized to a backend-accepted value). */
  tone?: string;
  /** "daily" (default) or "weekly". */
  digestType?: "daily" | "weekly";
  /** Full list of topics the user follows — passed through so the AI can name
   *  cross-topic connections in why_it_matters and cross_topic_insights. */
  userTopics?: string[];
  /** Digest presentation style (RFC-013). 'bites' produces a compact ~3-min
   *  daily digest; only honored for the daily digest_type. */
  style?: "standard" | "bites";
  /** The automatic digest right after onboarding: reuses today's digest when
   *  one exists, and doesn't notify the topic's other subscribers. */
  isFirstDigest?: boolean;
}

export function useGenerateDigest() {
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generate = useCallback(
    async (topics: string[], opts: GenerateOptions = {}): Promise<GenerateResult> => {
    if (!topics.length) return { succeeded: 0, failed: 0, noContent: 0 };

    setIsGenerating(true);
    setError(null);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    const topicsToGenerate = topics.slice(0, 5); // cap — edge fn has per-day idempotency
    const digestType = opts.digestType ?? "daily";

    const results = await Promise.allSettled(
      topicsToGenerate.map((slug) =>
        supabase.functions.invoke("generate-digest", {
          // force=true: a user tap should always produce a fresh digest, even
          // when today's run already completed. The edge function still uses
          // idempotency for scheduled/retried runs (which omit this flag).
          body: {
            category_slug: slug,
            digest_type: digestType,
            user_tone: opts.tone,
            user_topics: opts.userTopics ?? topics,
            primary_topic: slug,
            force: !opts.isFirstDigest,
            style: opts.style ?? "standard",
          },
        }),
      ),
    );

    let succeeded = 0;
    let failed = 0;
    let noContent = 0;

    for (let i = 0; i < results.length; i++) {
      const r = results[i];
      if (r.status !== "fulfilled" || r.value.error) {
        failed++;
        continue;
      }

      const digestId: string | undefined = r.value.data?.digest_id;
      if (!digestId) {
        // 200 OK without a digest_id: edge function short-circuited (no source
        // items, or a concurrent run is already in flight). Don't count as a
        // real success — there's nothing new for the feed.
        noContent++;
        continue;
      }

      succeeded++;
      if (opts.isFirstDigest) continue;

      // Fire-and-forget: notify all users subscribed to this category.
      // send-digest-notification fans out via send-notification → push + in_app + email.
      supabase.functions
        .invoke("send-digest-notification", {
          body: {
            digestId,
            digestType,
            categorySlug: topicsToGenerate[i],
          },
        })
        .catch((err) =>
          console.warn("[useGenerateDigest] send-digest-notification:", err),
        );
    }

    // Refresh feed content
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["stories"] }),
      queryClient.invalidateQueries({ queryKey: ["digests"] }),
      queryClient.invalidateQueries({ queryKey: ["stories_global_important"] }),
    ]);

    // Refresh notification badge — the in-app notification will arrive via
    // Realtime, but invalidating here catches any timing edge cases.
    queryClient.invalidateQueries({ queryKey: [UNREAD_COUNT_QUERY_KEY] });
    queryClient.invalidateQueries({ queryKey: [NOTIFICATIONS_QUERY_KEY] });

    // No new digest is normal the first time: today's may already exist.
    if (succeeded === 0 && !(opts.isFirstDigest && failed === 0)) {
      setError(
        noContent > 0
          ? "No new content to digest yet — try again after the next source refresh."
          : "Digest generation failed — please try again.",
      );
    }

    setIsGenerating(false);

    if (succeeded > 0) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }

    return { succeeded, failed, noContent };
    },
    [],
  );

  return { generate, isGenerating, error };
}
