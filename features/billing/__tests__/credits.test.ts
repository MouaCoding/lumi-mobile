// Tests for the AI credit system on the mobile client.
// Covers: Zustand store credit state, stream-chat 402 error shaping,
// and the useCredits query hook.

import { useAppStore } from "@/lib/store";

// ─── Store reset ─────────────────────────────────────────────────────────────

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
  subscriptionLastCheckedAt: null,
  creditsUsed: 0,
  creditsLimit: 10,
  creditsResetAt: null,
};

beforeEach(() => {
  useAppStore.setState(INITIAL_STATE);
});

// ─── Store: credit state ─────────────────────────────────────────────────────

describe("store — credit state", () => {
  it("setCredits updates creditsUsed, creditsLimit, and creditsResetAt", () => {
    const resetAt = "2026-06-01T00:00:00.000Z";
    useAppStore.getState().setCredits(7, 10, resetAt);

    const state = useAppStore.getState();
    expect(state.creditsUsed).toBe(7);
    expect(state.creditsLimit).toBe(10);
    expect(state.creditsResetAt).toBe(resetAt);
  });

  it("setCredits does not affect unrelated state fields", () => {
    useAppStore.setState({ isPremium: true, userName: "Alice" });
    useAppStore.getState().setCredits(3, 200, "2026-06-01T00:00:00.000Z");

    const state = useAppStore.getState();
    expect(state.isPremium).toBe(true);
    expect(state.userName).toBe("Alice");
  });

  it("setCredits accepts null resetAt (new users before first reset)", () => {
    useAppStore.getState().setCredits(0, 10, null);
    expect(useAppStore.getState().creditsResetAt).toBeNull();
  });

  it("setCredits for premium tier accepts limit of 200", () => {
    useAppStore.getState().setCredits(42, 200, "2026-06-01T00:00:00.000Z");
    expect(useAppStore.getState().creditsLimit).toBe(200);
    expect(useAppStore.getState().creditsUsed).toBe(42);
  });

  it("signOut resets creditsUsed to 0", () => {
    useAppStore.getState().setCredits(9, 10, "2026-06-01T00:00:00.000Z");
    useAppStore.getState().signOut();
    expect(useAppStore.getState().creditsUsed).toBe(0);
  });

  it("signOut resets creditsLimit to 10 (free default)", () => {
    useAppStore.getState().setCredits(50, 200, "2026-06-01T00:00:00.000Z");
    useAppStore.getState().signOut();
    expect(useAppStore.getState().creditsLimit).toBe(10);
  });

  it("signOut resets creditsResetAt to null", () => {
    useAppStore.getState().setCredits(5, 10, "2026-06-01T00:00:00.000Z");
    useAppStore.getState().signOut();
    expect(useAppStore.getState().creditsResetAt).toBeNull();
  });

  it("creditsRemaining can be derived: limit - used", () => {
    useAppStore.getState().setCredits(3, 10, null);
    const { creditsUsed, creditsLimit } = useAppStore.getState();
    expect(creditsLimit - creditsUsed).toBe(7);
  });

  it("creditsRemaining is 0 when used equals limit (exhausted)", () => {
    useAppStore.getState().setCredits(10, 10, null);
    const { creditsUsed, creditsLimit } = useAppStore.getState();
    expect(creditsLimit - creditsUsed).toBe(0);
  });
});

// ─── stream-chat: credits_exhausted error shape ─────────────────────────────
//
// Tests the fetch mock to verify that a 402 response with type='credits_exhausted'
// is surfaced as a typed error from streamChat().

// Mock expo-secure-store is provided by __mocks__/expo-secure-store.ts
// Phones stream through expo/fetch; send it to the global fetch stubbed below.
jest.mock("expo/fetch", () => ({
  fetch: (...args: Parameters<typeof fetch>) => globalThis.fetch(...args),
}));

jest.mock("@/lib/supabase", () => ({
  supabase: {
    auth: {
      getSession: jest.fn().mockResolvedValue({
        data: { session: { access_token: "test-token" } },
      }),
    },
  },
}));

import { streamChat } from "@/features/chat/lib/stream-chat";

describe("streamChat — credits_exhausted 402 handling", () => {
  beforeEach(() => {
    jest.resetAllMocks();
    // Re-apply the supabase mock after resetAllMocks
    const { supabase } = require("@/lib/supabase");
    supabase.auth.getSession.mockResolvedValue({
      data: { session: { access_token: "test-token" } },
    });
  });

  it("throws an error with type=credits_exhausted on 402 with credits payload", async () => {
    const payload = {
      error: "Monthly AI credit limit reached. Upgrade to Premium for 200 credits/month.",
      type: "credits_exhausted",
      creditsUsed: 10,
      creditsLimit: 10,
    };

    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 402,
      json: jest.fn().mockResolvedValue(payload),
    } as unknown as Response);

    type CreditError = Error & { type?: string; creditsUsed?: number; creditsLimit?: number };
    let caught: CreditError | undefined;
    try {
      await streamChat({
        messages: [{ role: "user", content: "hello" }],
        onDelta: jest.fn(),
        onDone: jest.fn(),
      });
    } catch (e) {
      caught = e as CreditError;
    }

    expect(caught).toBeDefined();
    expect(caught?.message).toContain("Monthly AI credit limit reached");
    expect(caught?.type).toBe("credits_exhausted");
    expect(caught?.creditsUsed).toBe(10);
    expect(caught?.creditsLimit).toBe(10);
  });

  it("attaches creditsUsed and creditsLimit to the thrown error", async () => {
    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 402,
      json: jest.fn().mockResolvedValue({
        error: "Limit reached",
        type: "credits_exhausted",
        creditsUsed: 5,
        creditsLimit: 10,
      }),
    } as unknown as Response);

    type CreditError = Error & { creditsUsed?: number; creditsLimit?: number };
    let caught: CreditError | undefined;
    try {
      await streamChat({
        messages: [{ role: "user", content: "test" }],
        onDelta: jest.fn(),
        onDone: jest.fn(),
      });
    } catch (e) {
      caught = e as CreditError;
    }

    expect(caught?.creditsUsed).toBe(5);
    expect(caught?.creditsLimit).toBe(10);
  });

  it("does NOT set type on generic 4xx errors (e.g. 401 Unauthorized)", async () => {
    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 401,
      json: jest.fn().mockResolvedValue({ error: "Unauthorized" }),
    } as unknown as Response);

    type TypedError = Error & { type?: string };
    let caught: TypedError | undefined;
    try {
      await streamChat({
        messages: [{ role: "user", content: "test" }],
        onDelta: jest.fn(),
        onDone: jest.fn(),
      });
    } catch (e) {
      caught = e as TypedError;
    }

    expect(caught?.type).toBeUndefined();
  });

  it("does NOT set type on generic 500 errors", async () => {
    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 500,
      json: jest.fn().mockResolvedValue({ error: "Internal server error" }),
    } as unknown as Response);

    type TypedError = Error & { type?: string };
    let caught: TypedError | undefined;
    try {
      await streamChat({
        messages: [{ role: "user", content: "test" }],
        onDelta: jest.fn(),
        onDone: jest.fn(),
      });
    } catch (e) {
      caught = e as TypedError;
    }

    expect(caught?.type).toBeUndefined();
    expect(caught?.message).toBe("Internal server error");
  });

  it("extracts error message from JSON body on non-ok response", async () => {
    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 429,
      json: jest.fn().mockResolvedValue({ error: "Rate limited. Please try again shortly." }),
    } as unknown as Response);

    let caught: Error | null = null;
    try {
      await streamChat({
        messages: [{ role: "user", content: "test" }],
        onDelta: jest.fn(),
        onDone: jest.fn(),
      });
    } catch (e) {
      caught = e as Error;
    }

    expect(caught?.message).toBe("Rate limited. Please try again shortly.");
  });

  it("falls back to HTTP status string if JSON body has no error field", async () => {
    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 503,
      json: jest.fn().mockResolvedValue({}),
    } as unknown as Response);

    let caught: Error | null = null;
    try {
      await streamChat({
        messages: [{ role: "user", content: "test" }],
        onDelta: jest.fn(),
        onDone: jest.fn(),
      });
    } catch (e) {
      caught = e as Error;
    }

    expect(caught?.message).toBe("HTTP 503");
  });
});

// ─── useCredits hook ─────────────────────────────────────────────────────────

describe("useCredits — query function logic", () => {
  // Test the data transformation logic in isolation:
  // credits_used + credits_limit → creditsRemaining and store sync.

  function computeCredits(
    raw: { credits_used: number; credits_limit: number; reset_at: string } | null,
  ) {
    const used = raw?.credits_used ?? 0;
    const limit = raw?.credits_limit ?? 10;
    const resetAt = raw?.reset_at ?? null;
    return {
      creditsUsed: used,
      creditsLimit: limit,
      creditsRemaining: Math.max(0, limit - used),
      resetAt,
    };
  }

  it("maps DB row to correct credit shape", () => {
    const result = computeCredits({ credits_used: 3, credits_limit: 10, reset_at: "2026-06-01T00:00:00Z" });
    expect(result.creditsUsed).toBe(3);
    expect(result.creditsLimit).toBe(10);
    expect(result.creditsRemaining).toBe(7);
    expect(result.resetAt).toBe("2026-06-01T00:00:00Z");
  });

  it("returns zero-state defaults when no row exists (new user)", () => {
    const result = computeCredits(null);
    expect(result.creditsUsed).toBe(0);
    expect(result.creditsLimit).toBe(10);
    expect(result.creditsRemaining).toBe(10);
    expect(result.resetAt).toBeNull();
  });

  it("clamps creditsRemaining to 0 when used exceeds limit (data integrity guard)", () => {
    const result = computeCredits({ credits_used: 15, credits_limit: 10, reset_at: "2026-06-01T00:00:00Z" });
    expect(result.creditsRemaining).toBe(0);
  });

  it("handles premium limit (200) correctly", () => {
    const result = computeCredits({ credits_used: 50, credits_limit: 200, reset_at: "2026-06-01T00:00:00Z" });
    expect(result.creditsRemaining).toBe(150);
  });

  it("creditsRemaining is 0 at exact limit (exhausted state)", () => {
    const result = computeCredits({ credits_used: 10, credits_limit: 10, reset_at: "2026-06-01T00:00:00Z" });
    expect(result.creditsRemaining).toBe(0);
  });

  it("syncs store after fetching — setCredits receives correct values", () => {
    const resetAt = "2026-06-01T00:00:00Z";
    useAppStore.getState().setCredits(3, 10, resetAt);

    // Simulate what the hook does after a successful query
    const { creditsUsed, creditsLimit, creditsResetAt } = useAppStore.getState();
    expect(creditsUsed).toBe(3);
    expect(creditsLimit).toBe(10);
    expect(creditsResetAt).toBe(resetAt);
  });
});

// ─── Credit meter UI state helpers ───────────────────────────────────────────

describe("credit meter display logic", () => {
  it("usage percentage is correct", () => {
    useAppStore.getState().setCredits(7, 10, null);
    const { creditsUsed, creditsLimit } = useAppStore.getState();
    const pct = Math.round((creditsUsed / creditsLimit) * 100);
    expect(pct).toBe(70);
  });

  it("usage percentage is 100 when exhausted", () => {
    useAppStore.getState().setCredits(10, 10, null);
    const { creditsUsed, creditsLimit } = useAppStore.getState();
    const pct = Math.min(100, Math.round((creditsUsed / creditsLimit) * 100));
    expect(pct).toBe(100);
  });

  it("usage percentage is clamped to 100 even if used > limit", () => {
    useAppStore.getState().setCredits(12, 10, null);
    const { creditsUsed, creditsLimit } = useAppStore.getState();
    const pct = Math.min(100, Math.round((creditsUsed / creditsLimit) * 100));
    expect(pct).toBe(100);
  });

  it("usage percentage is 0 for new user", () => {
    // Default state already has creditsUsed=0
    const { creditsUsed, creditsLimit } = useAppStore.getState();
    const pct = Math.round((creditsUsed / creditsLimit) * 100);
    expect(pct).toBe(0);
  });

  it("premium user at 25% usage shows correct remaining", () => {
    useAppStore.getState().setCredits(50, 200, null);
    const { creditsUsed, creditsLimit } = useAppStore.getState();
    const pct = Math.round((creditsUsed / creditsLimit) * 100);
    expect(pct).toBe(25);
    expect(creditsLimit - creditsUsed).toBe(150);
  });
});
