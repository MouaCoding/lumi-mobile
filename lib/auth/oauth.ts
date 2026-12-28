import * as AuthSession from "expo-auth-session";
import * as Crypto from "expo-crypto";
import * as WebBrowser from "expo-web-browser";
import { createClient } from "@supabase/supabase-js";
import type { SocialProvider } from "@/lib/auth/providers";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/config";
import { supabase } from "@/lib/supabase";

/** Supabase needs these for PKCE, and phones don't have them built in. */
function ensureWebCrypto(): void {
  if (globalThis.crypto?.subtle) return;
  const { digest, getRandomValues } = Crypto;
  Object.defineProperty(globalThis, "crypto", {
    value: { getRandomValues, subtle: { digest } },
    configurable: true,
  });
}

/**
 * A client for the trip through the browser only. With PKCE the app gets back a
 * code that is useless without the secret kept here, so another app that also
 * claims lumi:// gains nothing by catching it. The main client can't use PKCE:
 * its password reset links would stop working five minutes after they were
 * asked for.
 */
function createBrowserClient() {
  ensureWebCrypto();
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      flowType: "pkce",
      storageKey: "lumi-oauth",
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

/** Signs in through the provider's own page. False when the user backed out. */
export async function signInWithBrowser(provider: SocialProvider): Promise<boolean> {
  const redirectTo = AuthSession.makeRedirectUri({ scheme: "lumi", path: "auth/callback" });
  const { auth } = createBrowserClient();

  const { data, error } = await auth.signInWithOAuth({
    provider,
    options: {
      redirectTo,
      skipBrowserRedirect: true,
      // Otherwise Google silently picks the account that was used last.
      queryParams: provider === "google" ? { prompt: "select_account" } : undefined,
    },
  });
  if (error) throw error;

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== "success") return false;

  const params = new URL(result.url).searchParams;
  if (params.get("error") === "access_denied") return false;
  const code = params.get("code");
  if (!code) throw new Error(params.get("error_description") ?? "The sign-in page didn't return a code");

  const exchange = await auth.exchangeCodeForSession(code);
  if (exchange.error) throw exchange.error;
  const { access_token, refresh_token } = exchange.data.session;
  const { error: sessionError } = await supabase.auth.setSession({ access_token, refresh_token });
  if (sessionError) throw sessionError;
  return true;
}
