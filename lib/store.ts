import { create } from "zustand";
import type { DigestStyle } from "@/features/digest/types/digestConfig";
import type { CategorySlug } from "@/constants/categories";

export interface UserPreferences {
  topics: CategorySlug[];
  tone: string;
  dailyDigest: boolean;
  weeklyDeepDive: boolean;
  deliveryTime: string;
  weeklyDeepDiveDay: string;
  channels: string[];
  // Presentation style for the daily digest (RFC-013). 'standard' = full
  // briefing; 'bites' = compact ~3-min daily digest.
  digestStyle: DigestStyle;
}

interface AppState {
  isAuthenticated: boolean;
  isAuthInitialized: boolean;
  // True once the profile + onboarding status has been loaded from DB for the
  // current session. AuthGate blocks redirects until this is true so it never
  // routes based on the default hasCompletedOnboarding=false before the real
  // value arrives from the database.
  isProfileSynced: boolean;
  // Signed in, but the code from the authenticator app is still missing.
  isCodeNeeded: boolean;
  // Came in with a password reset link and hasn't chosen a new password yet.
  isChoosingPassword: boolean;
  // Has an email and password, so two-step verification is theirs to set up.
  hasPassword: boolean;
  hasCompletedOnboarding: boolean;
  // Onboarding steps finished so far (profiles.onboarding_step) — where to resume.
  onboardingStep: number;
  // Set when onboarding finishes; the feed then generates the first digest.
  needsFirstDigest: boolean;
  userName: string;
  userEmail: string;
  userId: string | null;
  isPremium: boolean;
  isDarkMode: boolean;
  preferences: UserPreferences;
  // False while `preferences` may still be defaults rather than the user's own.
  // A save writes the whole row, so it must load the real one first.
  arePreferencesLoaded: boolean;
  bookmarks: string[];
  reactions: Record<string, string>;
  // Personalization: per-topic affinity scores (0–1, neutral = 0.5)
  interestScores: Record<string, number>;
  // Fatigue: 0 = fresh, 1 = saturated with negative/conflict content
  fatigueLevel: number;
  // Subscription cache: Unix ms of last successful check-subscription call; null = never checked
  subscriptionLastCheckedAt: number | null;
  // AI credit balance (synced from user_credits on login and after mutations)
  creditsUsed: number;
  creditsLimit: number;
  creditsResetAt: string | null;

  setAuthenticated: (v: boolean) => void;
  setAuthInitialized: (v: boolean) => void;
  setProfileSynced: (v: boolean) => void;
  setCodeNeeded: (v: boolean) => void;
  setChoosingPassword: (v: boolean) => void;
  setHasPassword: (v: boolean) => void;
  setOnboardingComplete: (v: boolean) => void;
  setOnboardingStep: (step: number) => void;
  setNeedsFirstDigest: (v: boolean) => void;
  setUserName: (name: string) => void;
  setUserEmail: (email: string) => void;
  setUserId: (id: string | null) => void;
  setPreferences: (p: Partial<UserPreferences>) => void;
  setPreferencesLoaded: (v: boolean) => void;
  setBookmarks: (ids: string[]) => void;
  toggleBookmark: (storyId: string) => void;
  setReactions: (reactions: Record<string, string>) => void;
  setReaction: (storyId: string, reaction: string) => void;
  clearReaction: (storyId: string) => void;
  setPremium: (v: boolean) => void;
  toggleDarkMode: () => void;
  setInterestScores: (scores: Record<string, number>) => void;
  setFatigueLevel: (v: number) => void;
  incrementFatigue: () => void;
  resetFatigue: () => void;
  setSubscriptionLastCheckedAt: (ts: number) => void;
  setCredits: (used: number, limit: number, resetAt: string | null) => void;
  signOut: () => void;
}

const defaultPreferences: UserPreferences = {
  topics: [],
  tone: "neutral",
  dailyDigest: true,
  weeklyDeepDive: false,
  deliveryTime: "08:00",
  weeklyDeepDiveDay: "sunday",
  channels: ["push"],
  digestStyle: "standard",
};

export const useAppStore = create<AppState>((set) => ({
  isAuthenticated: false,
  isAuthInitialized: false,
  isProfileSynced: false,
  isCodeNeeded: false,
  isChoosingPassword: false,
  hasPassword: false,
  hasCompletedOnboarding: false,
  onboardingStep: 0,
  needsFirstDigest: false,
  userName: "",
  userEmail: "",
  userId: null,
  isPremium: false,
  isDarkMode: false,
  preferences: defaultPreferences,
  arePreferencesLoaded: false,
  bookmarks: [],
  reactions: {},
  interestScores: {},
  fatigueLevel: 0,
  subscriptionLastCheckedAt: null,
  creditsUsed: 0,
  creditsLimit: 10,
  creditsResetAt: null,

  setAuthenticated: (v) => set({ isAuthenticated: v }),
  setAuthInitialized: (v) => set({ isAuthInitialized: v }),
  setProfileSynced: (v) => set({ isProfileSynced: v }),
  setCodeNeeded: (v) => set({ isCodeNeeded: v }),
  setChoosingPassword: (v) => set({ isChoosingPassword: v }),
  setHasPassword: (v) => set({ hasPassword: v }),
  setOnboardingComplete: (v) => set({ hasCompletedOnboarding: v }),
  setOnboardingStep: (step) => set({ onboardingStep: step }),
  setNeedsFirstDigest: (v) => set({ needsFirstDigest: v }),
  setUserName: (name) => set({ userName: name }),
  setUserEmail: (email) => set({ userEmail: email }),
  setUserId: (id) => set({ userId: id }),
  setPreferences: (p) =>
    set((state) => ({ preferences: { ...state.preferences, ...p } })),
  setPreferencesLoaded: (v) => set({ arePreferencesLoaded: v }),
  setBookmarks: (ids) => set({ bookmarks: ids }),
  toggleBookmark: (storyId) =>
    set((state) => ({
      bookmarks: state.bookmarks.includes(storyId)
        ? state.bookmarks.filter((id) => id !== storyId)
        : [...state.bookmarks, storyId],
    })),
  setReactions: (reactions) => set({ reactions }),
  setReaction: (storyId, reaction) =>
    set((state) => ({
      reactions: { ...state.reactions, [storyId]: reaction },
    })),
  clearReaction: (storyId) =>
    set((state) => {
      const next = { ...state.reactions };
      delete next[storyId];
      return { reactions: next };
    }),
  setPremium: (v) => set({ isPremium: v }),
  toggleDarkMode: () => set((state) => ({ isDarkMode: !state.isDarkMode })),
  setInterestScores: (scores) => set({ interestScores: scores }),
  setFatigueLevel: (v) => set({ fatigueLevel: Math.max(0, Math.min(1, v)) }),
  incrementFatigue: () =>
    set((state) => ({ fatigueLevel: Math.min(1, state.fatigueLevel + 0.1) })),
  resetFatigue: () => set({ fatigueLevel: 0 }),
  setSubscriptionLastCheckedAt: (ts) => set({ subscriptionLastCheckedAt: ts }),
  setCredits: (used, limit, resetAt) => set({ creditsUsed: used, creditsLimit: limit, creditsResetAt: resetAt }),
  signOut: () =>
    set({
      isAuthenticated: false,
      isProfileSynced: false,
      isCodeNeeded: false,
      isChoosingPassword: false,
      hasPassword: false,
      hasCompletedOnboarding: false,
      onboardingStep: 0,
      needsFirstDigest: false,
      userName: "",
      userEmail: "",
      userId: null,
      isPremium: false,
      // Otherwise signing back in within the cache window skips the check and
      // leaves a premium user on the free tier.
      subscriptionLastCheckedAt: null,
      preferences: defaultPreferences,
      arePreferencesLoaded: false,
      bookmarks: [],
      reactions: {},
      interestScores: {},
      fatigueLevel: 0,
      creditsUsed: 0,
      creditsLimit: 10,
      creditsResetAt: null,
    }),
}));
