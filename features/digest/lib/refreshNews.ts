import { supabase } from "@/lib/supabase";

const FRESH_FOR_MS = 60 * 60 * 1000;
const FETCH_TIMEOUT_MS = 20_000;

/**
 * Fetches new articles for these topics. generate-digest only writes about news
 * fetched in the last day and doesn't fetch any itself. Sources read within the
 * last hour are left alone, and one that can't be read doesn't stop the rest.
 *
 * Returns the topics that have a news source, so nobody spends a credit on one
 * that can't produce a digest.
 */
export async function refreshNews<T extends string>(topics: T[]): Promise<T[]> {
  const { data: sources, error } = await supabase
    .from("sources")
    .select("id,category_slug,last_fetched_at")
    .eq("status", "active")
    .in("category_slug", topics as never[]);
  if (error || !sources) return topics; // let the backend decide

  const cutoff = Date.now() - FRESH_FOR_MS;
  const stale = sources.filter((s) => !s.last_fetched_at || Date.parse(s.last_fetched_at) < cutoff);
  await Promise.allSettled(
    stale.map((s) =>
      supabase.functions.invoke("ingest", { body: { source_id: s.id }, timeout: FETCH_TIMEOUT_MS }),
    ),
  );

  const covered = new Set<string>(sources.map((s) => s.category_slug));
  return topics.filter((t) => covered.has(t));
}
