import "react-native-url-polyfill/auto";
import * as SecureStore from "expo-secure-store";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";

const SUPABASE_URL = "https://artjvjteengcypxngkgw.supabase.co";
const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFydGp2anRlZW5nY3lweG5na2d3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ0MTE2MDgsImV4cCI6MjA4OTk4NzYwOH0.PYxhRj5LLwMxSJECNg5aaARg4Z3XGmFD4SQdER9YbfU";

// SecureStore has a ~2KB limit; split large values across chunked keys.
const CHUNK_SIZE = 1900;

// SecureStore.getItemAsync can hang indefinitely in Expo Go with New Architecture
// enabled (Keychain access timing issue). Resolve to null after 3 s so Supabase
// can proceed and fire INITIAL_SESSION rather than blocking forever.
function secureGet(key: string): Promise<string | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), 3000);
    SecureStore.getItemAsync(key).then(
      (v) => { clearTimeout(timer); resolve(v); },
      () => { clearTimeout(timer); resolve(null); }
    );
  });
}

const SecureStoreAdapter = {
  getItem: async (key: string): Promise<string | null> => {
    const chunkCount = await secureGet(`${key}_chunks`);
    if (chunkCount) {
      const n = parseInt(chunkCount, 10);
      const chunks: string[] = [];
      for (let i = 0; i < n; i++) {
        const chunk = await secureGet(`${key}_chunk_${i}`);
        if (chunk == null) return null;
        chunks.push(chunk);
      }
      return chunks.join("");
    }
    return secureGet(key);
  },

  setItem: async (key: string, value: string): Promise<void> => {
    if (value.length > CHUNK_SIZE) {
      const chunks = Math.ceil(value.length / CHUNK_SIZE);
      await SecureStore.setItemAsync(`${key}_chunks`, String(chunks));
      for (let i = 0; i < chunks; i++) {
        await SecureStore.setItemAsync(
          `${key}_chunk_${i}`,
          value.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE)
        );
      }
    } else {
      await SecureStore.setItemAsync(key, value);
    }
  },

  removeItem: async (key: string): Promise<void> => {
    const chunkCount = await SecureStore.getItemAsync(`${key}_chunks`);
    if (chunkCount) {
      const n = parseInt(chunkCount, 10);
      await SecureStore.deleteItemAsync(`${key}_chunks`);
      for (let i = 0; i < n; i++) {
        await SecureStore.deleteItemAsync(`${key}_chunk_${i}`);
      }
    } else {
      await SecureStore.deleteItemAsync(key);
    }
  },
};

export const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: SecureStoreAdapter,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
