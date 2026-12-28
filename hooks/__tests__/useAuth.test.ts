/**
 * Integration test for the auth + account/profile hydration flow.
 *
 * useAuth wires Supabase's onAuthStateChange to the Zustand app store: on a
 * restored/!new session it loads the profile, onboarding flag, preferences,
 * bookmarks, and premium entitlement; on sign-out it clears everything. This
 * test drives the captured auth callback directly and asserts the resulting
 * store state — the closest we can get to the real flow without a device.
 *
 * Everything native (supabase client, push/notification services, Sentry) is
 * mocked so the test runs in plain jest with no SecureStore/Expo init.
 */
import React from "react";
import TestRenderer, { act } from "react-test-renderer";

// Controllable handle + canned DB responses, referenced from the hoisted
// jest.mock factory (allowed because the names are prefixed with "mock").
const mockCtl: { authCb: ((event: string, session: unknown) => void | Promise<void>) | null } = {
  authCb: null,
};
const mockCanned: Record<string, unknown> = {};
// What Supabase says about the authenticator app of the user who signs in.
const mockLevels = { currentLevel: "aal1", nextLevel: "aal1" };

jest.mock("@/lib/supabase", () => {
  const makeBuilder = (table: string) => {
    const resp = () => Promise.resolve(mockCanned[table] ?? { data: null, error: null });
    const b: Record<string, unknown> = {};
    for (const m of ["select", "eq", "in", "not", "order", "limit", "gte", "update", "delete"]) {
      b[m] = () => b;
    }
    b.insert = () => resp();
    b.upsert = () => resp();
    b.maybeSingle = () => resp();
    b.single = () => resp();
    // Make the builder awaitable for chains that don't end in maybeSingle()
    // (e.g. the bookmarks query: .select().eq() then await).
    b.then = (onF: (v: unknown) => unknown, onR?: (e: unknown) => unknown) => resp().then(onF, onR);
    return b;
  };
  return {
    supabase: {
      from: (table: string) => makeBuilder(table),
      functions: {
        invoke: (name: string) => Promise.resolve(mockCanned[`fn:${name}`] ?? { data: null }),
      },
      auth: {
        onAuthStateChange: (cb: (event: string, session: unknown) => void) => {
          mockCtl.authCb = cb;
          return { data: { subscription: { unsubscribe: jest.fn() } } };
        },
        mfa: {
          getAuthenticatorAssuranceLevel: () => Promise.resolve({ data: { ...mockLevels }, error: null }),
        },
      },
    },
  };
});

jest.mock("@/features/notifications/stores/notificationStore", () => ({
  useNotificationStore: () => ({ reset: jest.fn() }),
}));
jest.mock("@sentry/react-native", () => ({ setUser: jest.fn() }));

import { useAuth } from "../useAuth";
import { useAppStore } from "@/lib/store";
import { useChatStore } from "@/features/chat/stores/chatStore";
import * as Sentry from "@sentry/react-native";
import { queryClient } from "@/lib/query-client";

const INITIAL_STATE = {
  isAuthenticated: false,
  isAuthInitialized: false,
  isProfileSynced: false,
  isCodeNeeded: false,
  hasPassword: false,
  hasCompletedOnboarding: false,
  userName: "",
  userEmail: "",
  userId: null,
  isPremium: false,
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
  subscriptionLastCheckedAt: null,
  creditsUsed: 0,
  creditsLimit: 10,
  creditsResetAt: null,
};

const SESSION = {
  user: {
    id: "user-123",
    email: "ada@example.com",
    user_metadata: { full_name: "Ada Lovelace" },
    app_metadata: { provider: "email", providers: ["email"] },
  },
};

function Harness() {
  useAuth();
  return null;
}

let renderer: TestRenderer.ReactTestRenderer;

function mountAuth() {
  act(() => {
    renderer = TestRenderer.create(React.createElement(Harness));
  });
}

const flushMicrotasks = () =>
  act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });

beforeEach(() => {
  jest.clearAllMocks();
  mockCtl.authCb = null;
  useAppStore.setState(INITIAL_STATE);
  queryClient.clear();
  Object.assign(mockLevels, { currentLevel: "aal1", nextLevel: "aal1" });
  Object.keys(mockCanned).forEach((k) => delete mockCanned[k]);
  Object.assign(mockCanned, {
    profiles: {
      data: { id: "user-123", display_name: "Ada Lovelace", onboarding_completed: true },
      error: null,
    },
    user_preferences: {
      data: {
        selected_topics: ["ai", "finance"],
        selected_tone: "casual",
        daily_digest: true,
        weekly_deep_dive: false,
        delivery_time: "09:30:00",
        delivery_channels: ["push", "in_app"],
        digest_style: "bites",
      },
      error: null,
    },
    bookmarks: { data: [{ story_id: "s1" }, { story_id: "s2" }], error: null },
    user_credits: {
      data: { credits_used: 3, credits_limit: 10, reset_at: "2026-07-01T00:00:00Z" },
      error: null,
    },
    "fn:check-subscription": { data: { tier: "premium" } },
  });
});

afterEach(() => {
  act(() => renderer?.unmount());
});

describe("useAuth — session hydration", () => {
  it("hydrates auth, profile, preferences, premium and bookmarks on INITIAL_SESSION", async () => {
    mountAuth();
    expect(mockCtl.authCb).toBeTruthy();

    await act(async () => {
      await mockCtl.authCb!("INITIAL_SESSION", SESSION);
    });
    await flushMicrotasks();

    const s = useAppStore.getState();
    expect(s.isAuthenticated).toBe(true);
    expect(s.userId).toBe("user-123");
    expect(s.userEmail).toBe("ada@example.com");
    expect(s.userName).toBe("Ada Lovelace");
    expect(s.hasCompletedOnboarding).toBe(true);
    expect(s.isAuthInitialized).toBe(true);
    expect(s.isProfileSynced).toBe(true);

    // Preferences are mapped from DB column names to UI shape.
    expect(s.preferences.topics).toEqual(["ai", "finance"]);
    expect(s.preferences.tone).toBe("casual");
    expect(s.preferences.deliveryTime).toBe("09:30"); // time string sliced to HH:MM
    expect(s.preferences.channels).toEqual(["push", "app"]); // in_app → app
    expect(s.preferences.digestStyle).toBe("bites");

    // Premium derived ONLY from check-subscription tier (not optimistic).
    expect(s.isPremium).toBe(true);
    expect(s.subscriptionLastCheckedAt).toBeTruthy();

    expect(s.bookmarks).toEqual(["s1", "s2"]);

    // Sentry gets the UUID only (PII is stripped in init's beforeSend).
    expect(Sentry.setUser).toHaveBeenCalledWith({ id: "user-123" });

    // Non-blocking credit sync also lands.
    expect(s.creditsUsed).toBe(3);
    expect(s.creditsResetAt).toBe("2026-07-01T00:00:00Z");
  });

  it("does NOT flip premium when check-subscription returns free", async () => {
    mockCanned["fn:check-subscription"] = { data: { tier: "free" } };
    mountAuth();

    await act(async () => {
      await mockCtl.authCb!("INITIAL_SESSION", SESSION);
    });
    await flushMicrotasks();

    expect(useAppStore.getState().isAuthenticated).toBe(true);
    expect(useAppStore.getState().isPremium).toBe(false);
  });

  it("marks initialized without authenticating when there is no session", async () => {
    mountAuth();

    await act(async () => {
      await mockCtl.authCb!("INITIAL_SESSION", null);
    });

    const s = useAppStore.getState();
    expect(s.isAuthInitialized).toBe(true);
    expect(s.isProfileSynced).toBe(true);
    expect(s.isAuthenticated).toBe(false);
    expect(Sentry.setUser).not.toHaveBeenCalled();
  });
});

describe("useAuth — regressions", () => {
  const signIn = async () => {
    mountAuth();
    await act(async () => {
      await mockCtl.authCb!("INITIAL_SESSION", SESSION);
    });
    await flushMicrotasks();
    await flushMicrotasks();
  };

  it("returns from the auth callback without waiting on queries (deadlock)", () => {
    mountAuth();
    expect(mockCtl.authCb!("SIGNED_IN", SESSION)).toBeUndefined();
    expect(useAppStore.getState().userId).toBeNull(); // work starts afterwards
  });

  it("keeps an onboarded user out of onboarding when the profile can't load", async () => {
    await signIn();
    act(() => renderer.unmount());
    useAppStore.setState(INITIAL_STATE);
    mockCanned.profiles = { data: null, error: { message: "offline" } };
    const log = jest.spyOn(console, "error").mockImplementation(() => {});

    await signIn();
    log.mockRestore();

    expect(useAppStore.getState().isProfileSynced).toBe(true);
    expect(useAppStore.getState().hasCompletedOnboarding).toBe(true);
  });

  it("uses the stored entitlement when check-subscription fails", async () => {
    mockCanned["fn:check-subscription"] = { data: null, error: { message: "500" } };
    mockCanned.entitlements = { data: { tier: "premium" }, error: null };
    await signIn();
    expect(useAppStore.getState().isPremium).toBe(true);
  });

  it("restores the onboarding step and the weekly delivery day", async () => {
    mockCanned.profiles = {
      data: { display_name: "Ada", onboarding_completed: false, onboarding_step: 2 },
      error: null,
    };
    (mockCanned.user_preferences as { data: Record<string, unknown> }).data.weekly_delivery_day = "friday";
    await signIn();
    const s = useAppStore.getState();
    expect(s.hasCompletedOnboarding).toBe(false);
    expect(s.onboardingStep).toBe(2);
    expect(s.preferences.weeklyDeepDiveDay).toBe("friday");
  });
});

describe("useAuth — two-step verification", () => {
  const send = async (event: string, session: unknown = SESSION) => {
    await act(async () => {
      await mockCtl.authCb!(event, session);
    });
    await flushMicrotasks();
    await flushMicrotasks();
  };

  it("keeps the user out until the code is in, also when the session renews itself", async () => {
    mockLevels.nextLevel = "aal2";
    mountAuth();
    for (const event of ["INITIAL_SESSION", "SIGNED_IN", "TOKEN_REFRESHED"]) {
      await send(event);
      expect(useAppStore.getState()).toMatchObject({
        isAuthenticated: false,
        isCodeNeeded: true,
        isAuthInitialized: true,
        userId: null,
      });
    }

    mockLevels.currentLevel = "aal2";
    await send("MFA_CHALLENGE_VERIFIED");
    expect(useAppStore.getState()).toMatchObject({
      isAuthenticated: true,
      isCodeNeeded: false,
      hasCompletedOnboarding: true,
      userId: "user-123",
    });
  });

  it("knows who has a password to protect", async () => {
    mountAuth();
    await send("SIGNED_IN");
    expect(useAppStore.getState().hasPassword).toBe(true);

    await send("SIGNED_OUT", null);
    const google = { ...SESSION.user, app_metadata: { provider: "google", providers: ["google"] } };
    await send("SIGNED_IN", { user: google });
    expect(useAppStore.getState().hasPassword).toBe(false);
  });
});

describe("useAuth — sign out", () => {
  it("doesn't show the next person who signs in what the last one had loaded", async () => {
    mountAuth();
    queryClient.setQueryData(["stories", "infinite", ["ai"], "daily"], ["the last person's news"]);
    await act(async () => {
      await mockCtl.authCb!("SIGNED_OUT", null);
      await mockCtl.authCb!("SIGNED_IN", SESSION);
    });
    await flushMicrotasks();
    expect(queryClient.getQueryData(["stories", "infinite", ["ai"], "daily"])).toBeUndefined();
  });

  it("removes the chat history, so the next person to sign in can't read it", async () => {
    useChatStore.getState().addMessage({ id: "1", role: "user", content: "private", timestamp: 1 });
    mountAuth();
    await act(async () => {
      await mockCtl.authCb!("SIGNED_OUT", null);
    });
    expect(useChatStore.getState().messages).toEqual([]);
  });

  it("clears auth state and the Sentry user on SIGNED_OUT", async () => {
    useAppStore.setState({
      isAuthenticated: true,
      userId: "user-123",
      userName: "Ada Lovelace",
      isPremium: true,
      bookmarks: ["s1"],
    });
    mountAuth();

    await act(async () => {
      await mockCtl.authCb!("SIGNED_OUT", null);
    });

    const s = useAppStore.getState();
    expect(s.isAuthenticated).toBe(false);
    expect(s.userId).toBeNull();
    expect(s.isPremium).toBe(false);
    expect(s.bookmarks).toEqual([]);
    expect(Sentry.setUser).toHaveBeenCalledWith(null);
  });
});
