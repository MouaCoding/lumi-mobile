import Constants from "expo-constants";

/**
 * Single source of truth for backend connection config.
 *
 * The Supabase anon key is, by design, a public client credential — it ships in
 * the app bundle regardless. Centralizing it here (rather than duplicating the
 * literal across modules) removes drift risk and lets it be overridden per build
 * via `EXPO_PUBLIC_SUPABASE_*` → app.config.ts `extra` without a code edit.
 *
 * Real protection comes from RLS + edge-function JWT validation, never from the
 * anon key being secret.
 */

const extra = (Constants.expoConfig?.extra ?? {}) as Record<string, string | undefined>;

// Fallbacks keep dev/Expo Go working when env vars are not injected; production
// builds inject the values through EAS env → app.config.ts extra.
const FALLBACK_SUPABASE_URL = "https://artjvjteengcypxngkgw.supabase.co";
const FALLBACK_SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFydGp2anRlZW5nY3lweG5na2d3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ0MTE2MDgsImV4cCI6MjA4OTk4NzYwOH0.PYxhRj5LLwMxSJECNg5aaARg4Z3XGmFD4SQdER9YbfU";

export const SUPABASE_URL = extra.supabaseUrl ?? FALLBACK_SUPABASE_URL;
export const SUPABASE_ANON_KEY = extra.supabaseAnonKey ?? FALLBACK_SUPABASE_ANON_KEY;
