/**
 * The onboarding steps in order. `profiles.onboarding_step` stores how many of
 * them the user has finished, so it doubles as the index of the step to resume.
 */
export const ONBOARDING_ROUTES = [
  "/(onboarding)/topics",
  "/(onboarding)/tone",
  "/(onboarding)/schedule",
] as const;

export type OnboardingRoute = (typeof ONBOARDING_ROUTES)[number];

export const ONBOARDING_STEP_COUNT = ONBOARDING_ROUTES.length;

/**
 * Delivery channels to preselect on the final step. The database gives every new
 * account in-app delivery only; that's a default, not a choice, so suggest push
 * too. The user sees it here, and the system still asks before any notification.
 * Accounts that already finished this step keep what they picked.
 */
export function suggestedChannels(
  saved: string[],
  completedSteps: number | null | undefined,
): string[] {
  if ((completedSteps ?? 0) >= ONBOARDING_STEP_COUNT && saved.length) return saved;
  return Array.from(new Set(["push", ...saved]));
}

/**
 * Where to send a user who left onboarding part-way. Accounts created by the
 * earlier five-step flow can hold 3 or 4; they resume on the final step.
 */
export function resumeRoute(completedSteps: number | null | undefined): OnboardingRoute {
  const step = Number.isFinite(completedSteps) ? Math.trunc(completedSteps as number) : 0;
  const index = Math.min(Math.max(step, 0), ONBOARDING_STEP_COUNT - 1);
  return ONBOARDING_ROUTES[index];
}
