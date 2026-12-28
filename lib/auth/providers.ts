import { SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/config";

/** In the order the buttons appear. Apple asks to come before the others. */
const PROVIDERS = ["apple", "google", "facebook"] as const;
export type SocialProvider = (typeof PROVIDERS)[number];

/**
 * The providers switched on in Supabase (Authentication, Sign In / Providers).
 * Asking means a button shows up as soon as its provider works, without a new
 * build, and never leads to an error page.
 */
export async function fetchSocialProviders(): Promise<SocialProvider[]> {
  const response = await fetch(`${SUPABASE_URL}/auth/v1/settings`, {
    headers: { apikey: SUPABASE_ANON_KEY },
  });
  if (!response.ok) throw new Error(`Sign-in settings returned ${response.status}`);
  const { external } = (await response.json()) as { external?: Record<string, boolean> };
  return PROVIDERS.filter((provider) => external?.[provider]);
}
