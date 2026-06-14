import { useEffect, useRef } from "react";
import {
  registerForPushNotifications,
} from "@/features/notifications/services/pushService";
import { removeDeviceToken } from "@/features/notifications/services/notificationService";
import { useNotificationStore } from "@/features/notifications/stores/notificationStore";
import { supabase } from "@/lib/supabase";
import { useAppStore } from "@/lib/store";
import type { Session } from "@supabase/supabase-js";
import * as Sentry from "@sentry/react-native";

const SUBSCRIPTION_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

async function ensureProfile(userId: string, displayName: string) {
  const { data } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", userId)
    .maybeSingle();

  if (!data) {
    await supabase.from("profiles").insert({
      id: userId,
      display_name: displayName,
    });
  }
}

export function useAuth() {
  const {
    setAuthenticated,
    setAuthInitialized,
    setProfileSynced,
    setUserName,
    setUserEmail,
    setUserId,
    setOnboardingComplete,
    setPreferences,
    setBookmarks,
    setPremium,
    setSubscriptionLastCheckedAt,
    signOut: storeSignOut,
  } = useAppStore();
  const { reset: resetNotifications } = useNotificationStore();

  // Serialize syncUserData calls so simultaneous INITIAL_SESSION + SIGNED_IN
  // events (race on cold start) don't trigger two Stripe API calls.
  const syncLockRef = useRef<Promise<void>>(Promise.resolve());

  const syncUserData = async (session: Session) => {
    // Early return: skip full sync if already initialised for the same user.
    const state = useAppStore.getState();
    if (state.userId === session.user.id && state.isAuthInitialized) return;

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
    setUserId(user.id);
    // Tag Sentry events with the user's UUID only. beforeSend in Sentry.init
    // strips any email/username/IP as a backstop, so no PII reaches Sentry.
    Sentry.setUser({ id: user.id });
    setUserEmail(user.email ?? "");
    setUserName(displayName);
    setProfileSynced(false);

    try {
      await ensureProfile(user.id, displayName);

      const { data: profile } = await supabase
        .from("profiles")
        .select("display_name, onboarding_completed")
        .eq("id", user.id)
        .maybeSingle();

      if (profile) {
        if (profile.display_name) setUserName(profile.display_name);
        setOnboardingComplete(profile.onboarding_completed ?? false);
      }

      const { data: prefs } = await supabase
        .from("user_preferences")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();

      if (prefs) {
        const channelMap: Record<string, string> = {
          in_app: "app",
          push: "push",
          email: "email",
        };
        const uiChannels = (prefs.delivery_channels ?? ["push"]).map(
          (c) => channelMap[c] ?? c
        );
        setPreferences({
          topics: prefs.selected_topics ?? [],
          tone: prefs.selected_tone ?? "neutral",
          dailyDigest: prefs.daily_digest,
          weeklyDeepDive: prefs.weekly_deep_dive,
          deliveryTime: prefs.delivery_time?.slice(0, 5) ?? "08:00",
          channels: uiChannels,
          // digest_style column added in RFC-013; types/supabase.ts is the
          // read-only generated copy, so read it via a cast.
          digestStyle:
            (prefs as { digest_style?: string }).digest_style === "bites"
              ? "bites"
              : "standard",
        });
      }

      const { data: bookmarkData } = await supabase
        .from("bookmarks")
        .select("story_id")
        .eq("user_id", user.id);
      if (bookmarkData) {
        setBookmarks(bookmarkData.map((b) => b.story_id));
      }

      const now = Date.now();
      const { subscriptionLastCheckedAt } = useAppStore.getState();
      const shouldRefreshSubscription =
        !subscriptionLastCheckedAt ||
        now - subscriptionLastCheckedAt > SUBSCRIPTION_CACHE_TTL_MS;

      if (shouldRefreshSubscription) {
        try {
          const { data: subData } = await supabase.functions.invoke(
            "check-subscription"
          );
          setPremium(subData?.tier === "premium");
          setSubscriptionLastCheckedAt(now);
        } catch {
          const { data: entitlement } = await supabase
            .from("entitlements")
            .select("tier")
            .eq("user_id", user.id)
            .maybeSingle();
          if (entitlement) setPremium(entitlement.tier === "premium");
        }
      }
    } finally {
      // Always unblock AuthGate — even if a DB call throws, we have enough
      // state (isAuthenticated, hasCompletedOnboarding default) to route safely.
      setProfileSynced(true);
    }

    // Non-blocking work that must not delay the auth gate.
    Promise.resolve(
      supabase
        .from("user_credits")
        .select("credits_used, credits_limit, reset_at")
        .eq("user_id", user.id)
        .maybeSingle(),
    )
      .then(({ data: credits }) => {
        if (credits) {
          useAppStore.getState().setCredits(
            credits.credits_used,
            credits.credits_limit,
            credits.reset_at,
          );
        }
      })
      .catch(() => {});

    registerForPushNotifications().catch((err) => {
      console.warn("Push registration failed:", err);
    });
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
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === "INITIAL_SESSION") {
        // Fires once on startup with the persisted session (or null if none).
        // This is the authoritative signal for cold-start session restoration.
        try {
          if (session) {
            await enqueuedSyncUserData(session);
          }
        } catch (err) {
          console.error("[useAuth] INITIAL_SESSION sync failed:", err);
        } finally {
          clearTimeout(safety);
          setAuthInitialized(true);
          // If there was no session, profileSynced is irrelevant (user is not
          // authenticated). If there was a session, syncUserData's own finally
          // already set it. Either way, ensure it's true so AuthGate isn't
          // permanently blocked on a no-session cold start.
          setProfileSynced(true);
        }
      } else if (event === "SIGNED_IN" && session) {
        try {
          await enqueuedSyncUserData(session);
        } catch (err) {
          console.error("[useAuth] SIGNED_IN sync failed:", err);
          // Ensure AuthGate is unblocked even if sync fails.
          setProfileSynced(true);
        }
      } else if (event === "TOKEN_REFRESHED" && session) {
        setAuthenticated(true);
      } else if (event === "SIGNED_OUT") {
        Sentry.setUser(null);
        resetNotifications();
        removeDeviceToken().catch(() => {}); // best-effort token cleanup
        storeSignOut();
      }
    });

    return () => {
      clearTimeout(safety);
      subscription.unsubscribe();
    };
  }, []);
}
