import "react-native-url-polyfill/auto";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";
import Constants from "expo-constants";
import { Platform } from "react-native";
import type { Database } from "@/types/supabase";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "@/lib/config";
import { SecureStoreAdapter } from "@/lib/secureStorageAdapter";

// The auth session (access + refresh tokens) must live in the OS keychain /
// keystore via expo-secure-store — never in AsyncStorage, which is unencrypted
// and recoverable from a device backup or a rooted/jailbroken device.
//
// The one exception is Expo Go: its sandboxed keychain call can hang on the new
// architecture, which would drop the persisted session and freeze the app on the
// splash screen at cold start. We fall back to AsyncStorage there (dev only).
// Release/standalone builds always use SecureStore. Detection is belt-and-
// suspenders (executionEnvironment + appOwnership) so Expo Go never slips
// through to the keychain path. The adapter is also timeout-guarded so even a
// misdetection can't hang startup.
const isExpoGo =
  Constants.executionEnvironment === "storeClient" ||
  Constants.appOwnership === "expo";

// Web has no keychain — expo-secure-store is native-only. Use AsyncStorage
// (localStorage on web) there, same as Expo Go. Native release/standalone builds
// use the encrypted SecureStore adapter.
const useAsyncStorage = isExpoGo || Platform.OS === "web";

export const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: useAsyncStorage ? AsyncStorage : SecureStoreAdapter,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
