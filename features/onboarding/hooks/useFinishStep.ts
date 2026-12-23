import { useCallback } from "react";
import { useAppStore, type UserPreferences } from "@/lib/store";
import { saveOnboardingProgress } from "../lib/onboardingProgress";

/** Records a finished step locally and saves it in the background. */
export function useFinishStep() {
  return useCallback((patch: Partial<UserPreferences>, completedSteps: number) => {
    const { userId, onboardingStep, setPreferences, setOnboardingStep } = useAppStore.getState();
    // Going back to change an earlier answer must not lose later progress.
    const furthest = Math.max(onboardingStep, completedSteps);
    setPreferences(patch);
    setOnboardingStep(furthest);
    if (userId) saveOnboardingProgress(userId, useAppStore.getState().preferences, furthest);
  }, []);
}
