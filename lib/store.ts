import { create } from "zustand";

export interface UserPreferences {
  topics: string[];
  tone: string;
  dailyDigest: boolean;
  weeklyDeepDive: boolean;
  deliveryTime: string;
  channels: string[];
}

interface AppState {
  isAuthenticated: boolean;
  isAuthInitialized: boolean;
  hasCompletedOnboarding: boolean;
  userName: string;
  userEmail: string;
  userId: string | null;
  isPremium: boolean;
  isDarkMode: boolean;
  preferences: UserPreferences;
  bookmarks: string[];
  reactions: Record<string, string>;
  // Personalization: per-topic affinity scores (0–1, neutral = 0.5)
  interestScores: Record<string, number>;
  // Fatigue: 0 = fresh, 1 = saturated with negative/conflict content
  fatigueLevel: number;

  setAuthenticated: (v: boolean) => void;
  setAuthInitialized: (v: boolean) => void;
  setOnboardingComplete: (v: boolean) => void;
  setUserName: (name: string) => void;
  setUserEmail: (email: string) => void;
  setUserId: (id: string | null) => void;
  setPreferences: (p: Partial<UserPreferences>) => void;
  setBookmarks: (ids: string[]) => void;
  toggleBookmark: (storyId: string) => void;
  setReaction: (storyId: string, reaction: string) => void;
  setPremium: (v: boolean) => void;
  toggleDarkMode: () => void;
  setInterestScores: (scores: Record<string, number>) => void;
  setFatigueLevel: (v: number) => void;
  incrementFatigue: () => void;
  resetFatigue: () => void;
  signOut: () => void;
}

const defaultPreferences: UserPreferences = {
  topics: [],
  tone: "neutral",
  dailyDigest: true,
  weeklyDeepDive: false,
  deliveryTime: "08:00",
  channels: ["push"],
};

export const useAppStore = create<AppState>((set) => ({
  isAuthenticated: false,
  isAuthInitialized: false,
  hasCompletedOnboarding: false,
  userName: "",
  userEmail: "",
  userId: null,
  isPremium: false,
  isDarkMode: false,
  preferences: defaultPreferences,
  bookmarks: [],
  reactions: {},
  interestScores: {},
  fatigueLevel: 0,

  setAuthenticated: (v) => set({ isAuthenticated: v }),
  setAuthInitialized: (v) => set({ isAuthInitialized: v }),
  setOnboardingComplete: (v) => set({ hasCompletedOnboarding: v }),
  setUserName: (name) => set({ userName: name }),
  setUserEmail: (email) => set({ userEmail: email }),
  setUserId: (id) => set({ userId: id }),
  setPreferences: (p) =>
    set((state) => ({ preferences: { ...state.preferences, ...p } })),
  setBookmarks: (ids) => set({ bookmarks: ids }),
  toggleBookmark: (storyId) =>
    set((state) => ({
      bookmarks: state.bookmarks.includes(storyId)
        ? state.bookmarks.filter((id) => id !== storyId)
        : [...state.bookmarks, storyId],
    })),
  setReaction: (storyId, reaction) =>
    set((state) => ({
      reactions: { ...state.reactions, [storyId]: reaction },
    })),
  setPremium: (v) => set({ isPremium: v }),
  toggleDarkMode: () => set((state) => ({ isDarkMode: !state.isDarkMode })),
  setInterestScores: (scores) => set({ interestScores: scores }),
  setFatigueLevel: (v) => set({ fatigueLevel: Math.max(0, Math.min(1, v)) }),
  incrementFatigue: () =>
    set((state) => ({ fatigueLevel: Math.min(1, state.fatigueLevel + 0.1) })),
  resetFatigue: () => set({ fatigueLevel: 0 }),
  signOut: () =>
    set({
      isAuthenticated: false,
      hasCompletedOnboarding: false,
      userName: "",
      userEmail: "",
      userId: null,
      isPremium: false,
      preferences: defaultPreferences,
      bookmarks: [],
      reactions: {},
      interestScores: {},
      fatigueLevel: 0,
    }),
}));
