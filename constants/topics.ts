/**
 * Canonical free/premium topic caps (docs/ENGINEERING_AUDIT.md F-3).
 * Previously defined independently as 1 (onboarding), 3 (settings hub), and an
 * unbounded "keep whatever you already have" (the now-deleted orphaned
 * app/settings/topics.tsx) — three different answers to the same question.
 * Single source of truth; see docs/PAYMENT_ENTITLEMENT.md for the tier matrix.
 */
export const FREE_TOPIC_CAP = 3;
export const PREMIUM_TOPIC_CAP = 9;

/** The effective cap for a given premium state. */
export function topicCapFor(isPremium: boolean): number {
  return isPremium ? PREMIUM_TOPIC_CAP : FREE_TOPIC_CAP;
}
