import { CATEGORIES } from "@/constants/categories";

interface BiteCandidate {
  id: string;
  category_slug?: string | null;
  published_at?: string | null;
}

/** Digests for several topics are made side by side and finish minutes apart. */
const SAME_BATCH_MS = 10 * 60 * 1000;

const publishedAt = (s: { published_at?: string | null }) =>
  s.published_at ? Date.parse(s.published_at) : 0;

/** Whether `a` comes from a later digest than `b`. */
export function isFromNewerBatch(
  a: { published_at?: string | null },
  b: { published_at?: string | null },
): boolean {
  return publishedAt(a) - publishedAt(b) > SAME_BATCH_MS;
}

/**
 * The one story Lumi brings: the best-ranked of the latest stories from the
 * topics the user follows. `ranked` comes from useRankedStories, so it already
 * reflects the user's interests and leaves out what they've read. It also mixes
 * in major news from other topics, which isn't a personal pick, so those are
 * skipped.
 */
export function pickLumiBite<T extends BiteCandidate>(ranked: T[], topics: string[]): T | null {
  const followed = ranked.filter((s) => !!s.category_slug && topics.includes(s.category_slug));
  return followed.find((s) => !followed.some((other) => isFromNewerBatch(other, s))) ?? null;
}

const INTROS: Record<string, (topic: string) => string> = {
  neutral: (topic) => `Your top ${topic} story today`,
  casual: (topic) => `Look what I found in ${topic}!`,
  professional: (topic) => `Ranked first in ${topic} for you today`,
  witty: (topic) => `One ${topic} story worth your time`,
  empathetic: (topic) => `Read this first: ${topic}`,
};

/** Lumi's line above the story, in the tone the user picked for their digest. */
export function biteIntro(tone: string, categorySlug: string): string {
  const name = CATEGORIES.find((c) => c.slug === categorySlug)?.name ?? categorySlug;
  const topic = categorySlug === "ai" ? name : name.toLowerCase();
  return (INTROS[tone] ?? INTROS.neutral)(topic);
}

/** Set when the user opens or closes the bite. */
export interface BiteDone {
  userId: string;
  day: string;
  /** When the story came out, so a later digest can bring a new bite. */
  published_at?: string | null;
}

/** The user's own calendar day, not UTC's. */
export function localDay(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** One bite a day, unless `next` comes from a newer digest than the last one. */
export function isBiteDone(
  done: BiteDone | null,
  userId: string,
  next: { published_at?: string | null },
  now = new Date(),
): boolean {
  return done?.userId === userId && done.day === localDay(now) && !isFromNewerBatch(next, done);
}
