import { useCallback, useState } from "react";
import {
  isBiteDone,
  isFromNewerBatch,
  localDay,
  pickLumiBite,
} from "@/features/digest/lib/lumiBite";
import { useLumiBiteStore } from "@/features/digest/stores/lumiBiteStore";
import { useAppStore } from "@/lib/store";

/**
 * The latest bite, or null when there's nothing to bring or the user already
 * opened or closed it. `isReady` must be false while the ranking can still
 * change because the stories or the user's history are loading.
 */
export function useLumiBite<
  T extends { id: string; category_slug?: string | null; published_at?: string | null },
>(ranked: T[], topics: string[], isReady: boolean) {
  const userId = useAppStore((s) => s.userId);
  const { done, isLoaded } = useLumiBiteStore();
  const [picked, setPicked] = useState<T | null>(null);

  // The ranking shifts while the feed is open. Lumi keeps the story it brought,
  // unless the user stops following that topic or a newer digest comes in.
  const best = pickLumiBite(ranked, topics);
  const isKept =
    picked && topics.includes(picked.category_slug ?? "") && !(best && isFromNewerBatch(best, picked));
  const next = isKept ? picked : best;
  const isOff = !isReady || !isLoaded || !userId || !next || isBiteDone(done, userId, next);
  const bite = isOff ? null : next;

  if (bite && bite.id !== picked?.id) setPicked(bite);

  const biteDate = bite?.published_at;
  const finish = useCallback(() => {
    if (!userId) return;
    setPicked(null); // the next one is a new pick
    useLumiBiteStore.setState({ done: { userId, day: localDay(), published_at: biteDate } });
  }, [userId, biteDate]);

  return { bite, finish };
}
