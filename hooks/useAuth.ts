import { useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useAppStore } from "@/lib/store";
import type { Session } from "@supabase/supabase-js";
import {
  registerForPushNotifications,
  configureNotificationHandler,
} from "@/features/notifications/services/pushService";
import { removeDeviceToken } from "@/features/notifications/services/notificationService";
import { useNotificationStore } from "@/features/notifications/stores/notificationStore";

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
    setUserName,
    setUserEmail,
    setUserId,
    setOnboardingComplete,
    setPreferences,
    setBookmarks,
    setPremium,
    signOut: storeSignOut,
  } = useAppStore();
  const { reset: resetNotifications } = useNotificationStore();

  const syncUserData = async (session: Session) => {
    const user = session.user;
    const displayName =
      user.user_metadata?.full_name ??
      user.user_metadata?.name ??
      user.email?.split("@")[0] ??
      "";

    await ensureProfile(user.id, displayName);

    setAuthenticated(true);
    setUserId(user.id);
    setUserEmail(user.email ?? "");
    setUserName(displayName);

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
      });
    }

    const { data: bookmarkData } = await supabase
      .from("bookmarks")
      .select("story_id")
      .eq("user_id", user.id);
    if (bookmarkData) {
      setBookmarks(bookmarkData.map((b) => b.story_id));
    }

    try {
      const { data: subData } = await supabase.functions.invoke(
        "check-subscription"
      );
      setPremium(subData?.tier === "premium");
    } catch {
      const { data: entitlement } = await supabase
        .from("entitlements")
        .select("tier")
        .eq("user_id", user.id)
        .maybeSingle();
      if (entitlement) setPremium(entitlement.tier === "premium");
    }

    // Register push token (non-blocking — failures don't affect auth flow)
    registerForPushNotifications().catch((err) => {
      console.warn("Push registration failed:", err);
    });
  };

  useEffect(() => {
    // Final safety net: unblock the splash screen if INITIAL_SESSION never fires
    // (e.g. SecureStore or token-refresh network call hangs past the 3 s read
    // timeout and still hasn't resolved after 8 s total).
    const safety = setTimeout(() => setAuthInitialized(true), 8000);

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === "INITIAL_SESSION") {
        // Fires once on startup with the persisted session (or null if none).
        // This is the authoritative signal for cold-start session restoration.
        try {
          if (session) {
            await syncUserData(session);
          }
        } catch (err) {
          console.error("[useAuth] INITIAL_SESSION sync failed:", err);
        } finally {
          clearTimeout(safety);
          setAuthInitialized(true);
        }
      } else if (event === "SIGNED_IN" && session) {
        try {
          await syncUserData(session);
        } catch (err) {
          console.error("[useAuth] SIGNED_IN sync failed:", err);
        }
      } else if (event === "TOKEN_REFRESHED" && session) {
        setAuthenticated(true);
      } else if (event === "SIGNED_OUT") {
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
