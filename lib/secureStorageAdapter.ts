import * as SecureStore from "expo-secure-store";

/**
 * SecureStore-backed storage adapter for the Supabase auth session.
 *
 * Why chunking: `expo-secure-store` caps a single value at ~2 KB on Android
 * (the underlying Keystore-backed SharedPreferences entry). Supabase persists
 * the whole session as one JSON string, and the refresh token alone can exceed
 * that cap — so we split the value into <CHUNK_SIZE byte slices and reassemble.
 *
 * Layout per logical key:
 *   {key}_chunks      → chunk count (string integer)
 *   {key}_chunk_0..N  → payload slices
 *
 * All three methods must stay in sync: changing CHUNK_SIZE or the naming scheme
 * will silently corrupt existing persisted sessions (forcing a re-login).
 */

const CHUNK_SIZE = 1900;

// Hard ceiling on any single SecureStore call. The native keychain/keystore
// call can hang (notably in some Expo Go / new-architecture setups). A hung
// session-restore read would freeze the app on the splash screen, so we race
// every call against this timeout and degrade to "no value" (→ re-login) rather
// than block startup forever.
const OP_TIMEOUT_MS = 2500;

function chunkKey(key: string, i: number) {
  return `${key}_chunk_${i}`;
}
function countKey(key: string) {
  return `${key}_chunks`;
}

/** Resolve to `fallback` if `p` doesn't settle within `OP_TIMEOUT_MS`. */
function withTimeout<T>(p: Promise<T>, fallback: T): Promise<T> {
  return new Promise<T>((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(fallback);
      }
    }, OP_TIMEOUT_MS);
    p.then(
      (v) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(v);
        }
      },
      () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(fallback);
        }
      },
    );
  });
}

const getItemSafe = (key: string) =>
  withTimeout(SecureStore.getItemAsync(key), null);
const setItemSafe = (key: string, value: string) =>
  withTimeout(SecureStore.setItemAsync(key, value).then(() => undefined), undefined);
const deleteItemSafe = (key: string) =>
  withTimeout(SecureStore.deleteItemAsync(key).then(() => undefined), undefined);

export const SecureStoreAdapter = {
  async getItem(key: string): Promise<string | null> {
    const countRaw = await getItemSafe(countKey(key));
    if (countRaw == null) return null;

    const count = parseInt(countRaw, 10);
    if (!Number.isFinite(count) || count <= 0) return null;

    let value = "";
    for (let i = 0; i < count; i++) {
      const part = await getItemSafe(chunkKey(key, i));
      // A missing chunk means the stored value is corrupt or the read timed out —
      // treat as absent so the caller re-authenticates rather than restoring a
      // truncated session (and so startup is never blocked).
      if (part == null) return null;
      value += part;
    }
    return value;
  },

  async setItem(key: string, value: string): Promise<void> {
    // Remove any previously stored (possibly longer) value first so stale tail
    // chunks can't survive and corrupt a future read.
    await this.removeItem(key);

    const chunks: string[] = [];
    for (let i = 0; i < value.length; i += CHUNK_SIZE) {
      chunks.push(value.slice(i, i + CHUNK_SIZE));
    }

    await setItemSafe(countKey(key), String(chunks.length));
    for (let i = 0; i < chunks.length; i++) {
      await setItemSafe(chunkKey(key, i), chunks[i]);
    }
  },

  async removeItem(key: string): Promise<void> {
    const countRaw = await getItemSafe(countKey(key));
    const count = countRaw ? parseInt(countRaw, 10) : 0;

    await deleteItemSafe(countKey(key));
    if (Number.isFinite(count)) {
      for (let i = 0; i < count; i++) {
        await deleteItemSafe(chunkKey(key, i));
      }
    }
  },
};
