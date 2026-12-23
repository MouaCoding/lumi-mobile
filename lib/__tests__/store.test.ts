import { useAppStore } from "../store";

// Reset to clean defaults before every test so cases don't bleed into each other
const INITIAL_STATE = {
  isAuthenticated: false,
  isAuthInitialized: false,
  hasCompletedOnboarding: false,
  userName: "",
  userEmail: "",
  userId: null,
  isPremium: false,
  isDarkMode: false,
  preferences: {
    topics: [],
    tone: "neutral",
    dailyDigest: true,
    weeklyDeepDive: false,
    weeklyDeepDiveDay: "sunday",
    deliveryTime: "08:00",
    channels: ["push"],
    digestStyle: "standard" as const,
  },
  bookmarks: [],
  reactions: {},
  interestScores: {},
  fatigueLevel: 0,
};

beforeEach(() => {
  useAppStore.setState(INITIAL_STATE);
});

// ─── bookmark management ──────────────────────────────────────────────────────

describe("bookmark management", () => {
  it("toggleBookmark adds a story ID when not already bookmarked", () => {
    useAppStore.getState().toggleBookmark("story-1");
    expect(useAppStore.getState().bookmarks).toContain("story-1");
  });

  it("toggleBookmark removes a story ID when already bookmarked", () => {
    useAppStore.setState({ bookmarks: ["story-1", "story-2"] });
    useAppStore.getState().toggleBookmark("story-1");
    expect(useAppStore.getState().bookmarks).not.toContain("story-1");
    expect(useAppStore.getState().bookmarks).toContain("story-2");
  });

  it("toggleBookmark is idempotent — toggling twice returns to original state", () => {
    useAppStore.getState().toggleBookmark("story-1");
    useAppStore.getState().toggleBookmark("story-1");
    expect(useAppStore.getState().bookmarks).not.toContain("story-1");
  });

  it("setBookmarks replaces the entire bookmarks array", () => {
    useAppStore.setState({ bookmarks: ["old-1"] });
    useAppStore.getState().setBookmarks(["new-1", "new-2"]);
    expect(useAppStore.getState().bookmarks).toEqual(["new-1", "new-2"]);
  });
});

// ─── signOut ──────────────────────────────────────────────────────────────────

describe("signOut", () => {
  it("forgets the last subscription check, so premium is re-checked on next sign-in", () => {
    useAppStore.setState({ isPremium: true, subscriptionLastCheckedAt: Date.now() });
    useAppStore.getState().signOut();
    expect(useAppStore.getState().subscriptionLastCheckedAt).toBeNull();
  });

  it("resets all auth fields to their defaults", () => {
    useAppStore.setState({
      isAuthenticated: true,
      userName: "Alice",
      userEmail: "alice@example.com",
      userId: "user-123",
      isPremium: true,
    });

    useAppStore.getState().signOut();

    const { isAuthenticated, userName, userEmail, userId, isPremium } =
      useAppStore.getState();
    expect(isAuthenticated).toBe(false);
    expect(userName).toBe("");
    expect(userEmail).toBe("");
    expect(userId).toBeNull();
    expect(isPremium).toBe(false);
  });

  it("clears bookmarks, reactions, interest scores, and fatigue on signOut", () => {
    useAppStore.setState({
      bookmarks: ["story-1"],
      reactions: { "story-1": "fire" },
      interestScores: { ai: 0.9 },
      fatigueLevel: 0.6,
    });

    useAppStore.getState().signOut();

    const { bookmarks, reactions, interestScores, fatigueLevel } =
      useAppStore.getState();
    expect(bookmarks).toEqual([]);
    expect(reactions).toEqual({});
    expect(interestScores).toEqual({});
    expect(fatigueLevel).toBe(0);
  });

  it("resets preferences to defaults on signOut", () => {
    useAppStore.getState().setPreferences({ topics: ["ai", "finance"], tone: "casual" });
    useAppStore.getState().signOut();
    const { preferences } = useAppStore.getState();
    expect(preferences.topics).toEqual([]);
    expect(preferences.tone).toBe("neutral");
  });
});

// ─── fatigue tracking ─────────────────────────────────────────────────────────

describe("fatigue tracking", () => {
  it("incrementFatigue increases fatigueLevel by 0.1", () => {
    useAppStore.getState().incrementFatigue();
    expect(useAppStore.getState().fatigueLevel).toBeCloseTo(0.1);
  });

  it("incrementFatigue caps at 1 (does not exceed maximum)", () => {
    useAppStore.setState({ fatigueLevel: 0.95 });
    useAppStore.getState().incrementFatigue();
    expect(useAppStore.getState().fatigueLevel).toBe(1);
  });

  it("setFatigueLevel clamps negative values to 0", () => {
    useAppStore.getState().setFatigueLevel(-0.5);
    expect(useAppStore.getState().fatigueLevel).toBe(0);
  });

  it("setFatigueLevel clamps values above 1 to 1", () => {
    useAppStore.getState().setFatigueLevel(2);
    expect(useAppStore.getState().fatigueLevel).toBe(1);
  });

  it("resetFatigue sets fatigueLevel back to 0", () => {
    useAppStore.setState({ fatigueLevel: 0.7 });
    useAppStore.getState().resetFatigue();
    expect(useAppStore.getState().fatigueLevel).toBe(0);
  });
});

// ─── reactions ────────────────────────────────────────────────────────────────

describe("reactions", () => {
  it("setReaction stores a reaction for a given story", () => {
    useAppStore.getState().setReaction("story-1", "fire");
    expect(useAppStore.getState().reactions["story-1"]).toBe("fire");
  });

  it("setReaction overwrites an existing reaction for the same story", () => {
    useAppStore.setState({ reactions: { "story-1": "fire" } });
    useAppStore.getState().setReaction("story-1", "lightbulb");
    expect(useAppStore.getState().reactions["story-1"]).toBe("lightbulb");
  });

  it("setReaction does not affect other stories' reactions", () => {
    useAppStore.setState({ reactions: { "story-2": "wow" } });
    useAppStore.getState().setReaction("story-1", "fire");
    expect(useAppStore.getState().reactions["story-2"]).toBe("wow");
  });
});

// ─── preferences ─────────────────────────────────────────────────────────────

describe("preferences", () => {
  it("setPreferences merges partial updates without losing existing fields", () => {
    useAppStore.getState().setPreferences({ topics: ["ai"] });
    useAppStore.getState().setPreferences({ tone: "casual" });
    const prefs = useAppStore.getState().preferences;
    expect(prefs.topics).toEqual(["ai"]);
    expect(prefs.tone).toBe("casual");
    expect(prefs.dailyDigest).toBe(true);
  });
});

// ─── dark mode ───────────────────────────────────────────────────────────────

describe("dark mode", () => {
  it("toggleDarkMode switches from false to true", () => {
    useAppStore.getState().toggleDarkMode();
    expect(useAppStore.getState().isDarkMode).toBe(true);
  });

  it("toggleDarkMode switches back from true to false", () => {
    useAppStore.setState({ isDarkMode: true });
    useAppStore.getState().toggleDarkMode();
    expect(useAppStore.getState().isDarkMode).toBe(false);
  });
});
