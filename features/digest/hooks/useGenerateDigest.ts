import { useState, useCallback } from "react";
import * as Haptics from "expo-haptics";
import { supabase } from "@/lib/supabase";
import { queryClient } from "@/lib/query-client";
import { CATEGORIES } from "@/constants/categories";
import { refreshFeed } from "@/features/digest/lib/refreshFeed";
import { refreshNews } from "@/features/digest/lib/refreshNews";
import { NOTIFICATIONS_QUERY_KEY } from "@/features/notifications/hooks/useNotifications";
import { UNREAD_COUNT_QUERY_KEY } from "@/features/notifications/hooks/useUnreadNotifications";
import { showAlert, type LumiTone } from "@/lib/dialog";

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

/** One request makes at most this many digests. */
const MAX_TOPICS = 5;

/** What the backend said about a request it turned down, if anything. */
async function readFailure(error: unknown): Promise<{ type?: string; creditsLimit?: number }> {
  const response = (error as { context?: Partial<Response> } | null)?.context;
  try {
    return (await response?.json?.()) ?? {};
  } catch {
    return {};
  }
}

function topicNames(slugs: string[]): string {
  return slugs.map((slug) => CATEGORIES.find((c) => c.slug === slug)?.name ?? slug).join(" or ");
}

export function useGenerateDigest() {
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<{ tone: LumiTone; message: string } | null>(null);

  const generate = useCallback(
    async (topics: string[], opts: GenerateOptions = {}): Promise<GenerateResult> => {
    if (!topics.length) return { succeeded: 0, failed: 0, noContent: 0 };

    setIsGenerating(true);
    setError(null);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    const covered = await refreshNews(topics);
    if (!covered.length) {
      setError({
        tone: "info",
        message: `Lumi doesn't have a news source for ${topicNames(topics)} yet.`,
      });
      setIsGenerating(false);
      return { succeeded: 0, failed: 0, noContent: topics.length };
    }

    const topicsToGenerate = covered.slice(0, opts.isFirstDigest ? 1 : MAX_TOPICS);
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
    const made: string[] = [];
    let creditsLimit: number | undefined;

    for (let i = 0; i < results.length; i++) {
      const r = results[i];
      if (r.status !== "fulfilled" || r.value.error) {
        failed++;
        const reason = r.status === "fulfilled" ? await readFailure(r.value.error) : {};
        if (reason.type === "credits_exhausted") creditsLimit = reason.creditsLimit ?? 0;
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
      made.push(topicsToGenerate[i]);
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

    await refreshFeed();

    // Refresh notification badge — the in-app notification will arrive via
    // Realtime, but invalidating here catches any timing edge cases.
    queryClient.invalidateQueries({ queryKey: [UNREAD_COUNT_QUERY_KEY] });
    queryClient.invalidateQueries({ queryKey: [NOTIFICATIONS_QUERY_KEY] });

    // No new digest is normal the first time: today's may already exist.
    if (creditsLimit !== undefined) {
      setError({
        tone: "warning",
        message: `You've used all ${creditsLimit || "your"} AI credits for this month. You'll get more on the 1st.`,
      });
    } else if (succeeded === 0 && !(opts.isFirstDigest && failed === 0)) {
      setError(
        noContent > 0
          ? { tone: "info", message: "There's nothing new to report yet. Try again a little later." }
          : { tone: "danger", message: "Couldn't make your digest. Please try again." },
      );
    }

    setIsGenerating(false);

    if (succeeded > 0) {
      const missing = topics.filter((slug) => !made.includes(slug)).slice(0, MAX_TOPICS);
      showAlert(
        "success",
        opts.isFirstDigest
          ? "Here's your first digest"
          : opts.style === "bites"
            ? "Your new Bites are here"
            : "Your new digest is here",
        missing.length && !opts.isFirstDigest ? `Nothing new on ${topicNames(missing)} this time.` : undefined,
      );
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }

    return { succeeded, failed, noContent };
    },
    [],
  );

  return { generate, isGenerating, error };
}
