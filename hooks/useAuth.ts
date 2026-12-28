import { useEffect, useRef } from "react";
import { useNotificationStore } from "@/features/notifications/stores/notificationStore";
import { needsCode } from "@/lib/auth/mfa";
import { queryClient } from "@/lib/query-client";
import { supabase } from "@/lib/supabase";
import { useAppStore } from "@/lib/store";
import { rememberOnboarded, wasOnboarded } from "@/lib/onboardingCache";
import { ensureProfileForUser, loadUserPreferences } from "@/features/preferences/lib/userPreferences";
import { useChatStore } from "@/features/chat/stores/chatStore";
import type { AuthChangeEvent, Session } from "@supabase/supabase-js";
import * as Sentry from "@sentry/react-native";

const SUBSCRIPTION_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

// A renewed token counts too: after an offline start it's the first sign of who
// the user is. For someone already signed in, none of these does anything.
const STARTS_SESSION = new Set<AuthChangeEvent>([
  "INITIAL_SESSION",
  "SIGNED_IN",
  "MFA_CHALLENGE_VERIFIED",
  "TOKEN_REFRESHED",
]);

/** False once the user has signed out or switched, so late responses are dropped. */
const isCurrentUser = (userId: string) => useAppStore.getState().userId === userId;

export function useAuth() {
  const {
    setAuthenticated,
    setAuthInitialized,
    setProfileSynced,
    setCodeNeeded,
    setHasPassword,
    setUserName,
    setUserEmail,
    setUserId,
    setOnboardingComplete,
    setOnboardingStep,
    setPreferences,
    setPreferencesLoaded,
    setBookmarks,
    setReactions,
    setPremium,
    setSubscriptionLastCheckedAt,
    signOut: storeSignOut,
  } = useAppStore();
  const { reset: resetNotifications } = useNotificationStore();

  // Serialize syncUserData calls so simultaneous INITIAL_SESSION + SIGNED_IN
  // events (race on cold start) don't trigger two check-subscription calls.
  const syncLockRef = useRef<Promise<void>>(Promise.resolve());

  const syncUserData = async (session: Session) => {
    // Early return: skip full sync if already initialised for the same user.
    const state = useAppStore.getState();
    if (state.userId === session.user.id && state.isAuthInitialized) return;

    // The password was right, but the code from the authenticator app is still
    // to come. AuthGate asks for it, and nothing loads before that.
    if (await needsCode()) {
      setCodeNeeded(true);
      return;
    }

    // What the last person had loaded isn't for this one. The sign-in screen's
    // own data is in use, so it stays.
    queryClient.removeQueries({ type: "inactive" });

    const user = session.user;
    const displayName =
      user.user_metadata?.full_name ??
      user.user_metadata?.name ??
      user.email?.split("@")[0] ??
      "";

    // Set basic auth state immediately so the user is never stranded on the
    // welcome screen. isProfileSynced stays false until the DB round-trips
    // complete, which prevents AuthGate from routing based on the default
    // hasCompletedOnboarding=false before the real value arrives.
    setAuthenticated(true);
    setCodeNeeded(false);
    setHasPassword(user.app_metadata?.providers?.includes("email") ?? false);
    setUserId(user.id);
    // Tag Sentry events with the user's UUID only. beforeSend in Sentry.init
    // strips any email/username/IP as a backstop, so no PII reaches Sentry.
    Sentry.setUser({ id: user.id });
    setUserEmail(user.email ?? "");
    setUserName(displayName);
    setProfileSynced(false);

    try {
      await ensureProfileForUser(user.id, displayName);

      // Only what routing needs is awaited here; everything else loads after
      // the user is already on their screen.
      const [profileRes, prefs] = await Promise.all([
        supabase
          .from("profiles")
          .select("display_name, onboarding_completed, onboarding_step")
          .eq("id", user.id)
          .maybeSingle(),
        // undefined = couldn't load; null = none saved yet.
        loadUserPreferences(user.id).catch((err) => {
          console.warn("[useAuth] preferences didn't load:", err);
          return undefined;
        }),
      ]);
      if (profileRes.error) throw profileRes.error;
      if (!isCurrentUser(user.id)) return;

      const profile = profileRes.data;
      if (profile) {
        if (profile.display_name) setUserName(profile.display_name);
        setOnboardingStep(profile.onboarding_step ?? 0);
        setOnboardingComplete(profile.onboarding_completed ?? false);
        if (profile.onboarding_completed) rememberOnboarded(user.id);
      }

      if (prefs) setPreferences(prefs);
      setPreferencesLoaded(prefs !== undefined);
    } catch (err) {
      console.error("[useAuth] profile sync failed:", err);
      // A failed load is not "hasn't onboarded": use what this device remembers.
      const onboarded = await wasOnboarded(user.id);
      if (isCurrentUser(user.id)) setOnboardingComplete(onboarded);
    } finally {
      // Always unblock AuthGate — even if a DB call throws.
      setProfileSynced(true);
    }

    loadSecondaryData(user.id).catch((err) =>
      console.warn("[useAuth] secondary sync failed:", err),
    );
  };

  /** Data no screen has to wait for. Each part fails on its own. */
  const loadSecondaryData = async (userId: string) => {
    const loadBookmarks = async () => {
      const { data: bookmarkData } = await supabase
        .from("bookmarks")
        .select("story_id")
        .eq("user_id", userId);
      if (bookmarkData && isCurrentUser(userId)) {
        setBookmarks(bookmarkData.map((b) => b.story_id));
      }
    };

    // Hydrate reactions so they survive app restart (docs/ENGINEERING_AUDIT.md F-6)
    // — previously only ever written locally, never read back from the server.
    const loadReactions = async () => {
      const { data: reactionData } = await supabase
        .from("reactions")
        .select("story_id, reaction_type")
        .eq("user_id", userId);
      if (reactionData && isCurrentUser(userId)) {
        setReactions(
          Object.fromEntries(reactionData.map((r) => [r.story_id, r.reaction_type])),
        );
      }
    };

    const loadSubscription = async () => {
      const now = Date.now();
      const { subscriptionLastCheckedAt } = useAppStore.getState();
      const shouldRefreshSubscription =
        !subscriptionLastCheckedAt ||
        now - subscriptionLastCheckedAt > SUBSCRIPTION_CACHE_TTL_MS;

      if (shouldRefreshSubscription) {
        try {
          const { data: subData, error } = await supabase.functions.invoke(
            "check-subscription"
          );
          // invoke() reports failures in `error` instead of throwing. Without
          // this, an outage looks like "free" and downgrades premium users.
          if (error) throw error;
          if (!isCurrentUser(userId)) return;
          setPremium(subData?.tier === "premium");
          setSubscriptionLastCheckedAt(now);
        } catch {
          const { data: entitlement } = await supabase
            .from("entitlements")
            .select("tier")
            .eq("user_id", userId)
            .maybeSingle();
          if (entitlement && isCurrentUser(userId)) setPremium(entitlement.tier === "premium");
        }
      }
    };

    const loadCredits = async () => {
      const { data: credits } = await supabase
        .from("user_credits")
        .select("credits_used, credits_limit, reset_at")
        .eq("user_id", userId)
        .maybeSingle();
      if (credits && isCurrentUser(userId)) {
        useAppStore.getState().setCredits(
          credits.credits_used,
          credits.credits_limit,
          credits.reset_at,
        );
      }
    };

    await Promise.allSettled([
      loadBookmarks(),
      loadReactions(),
      loadSubscription(),
      loadCredits(),
    ]);
  };

  useEffect(() => {
    // Final safety net: unblock the splash screen if INITIAL_SESSION never fires
    // (e.g. SecureStore or token-refresh network call hangs past the 3 s read
    // timeout and still hasn't resolved after 8 s total).
    const safety = setTimeout(() => {
      setAuthInitialized(true);
      setProfileSynced(true);
    }, 8000);

    function enqueuedSyncUserData(session: Session) {
      syncLockRef.current = syncLockRef.current
        .catch(() => {}) // don't let a prior failure break the chain
        .then(() => syncUserData(session));
      return syncLockRef.current;
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      // Keep this callback synchronous. Supabase waits for it while holding its
      // auth lock, and every query needs that lock, so awaiting one in here can
      // deadlock. Hence the timer: the sync starts after the callback returns.
      if (session && STARTS_SESSION.has(event)) {
        setTimeout(() => {
          enqueuedSyncUserData(session)
            .catch((err) => console.error(`[useAuth] ${event} sync failed:`, err))
            .finally(() => {
              clearTimeout(safety);
              setAuthInitialized(true);
              setProfileSynced(true);
            });
        }, 0);
      } else if (event === "INITIAL_SESSION") {
        // Cold start with nobody signed in.
        clearTimeout(safety);
        setAuthInitialized(true);
        setProfileSynced(true);
      } else if (event === "SIGNED_OUT") {
        Sentry.setUser(null);
        resetNotifications();
        useChatStore.getState().clearHistory(); // stored on the device, not per account
        storeSignOut();
      }
    });

    return () => {
      clearTimeout(safety);
      subscription.unsubscribe();
    };
  }, []);
}
