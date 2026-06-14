import { SecureStoreAdapter } from "@/lib/secureStorageAdapter";
import * as SecureStore from "expo-secure-store";

// CHUNK_SIZE is 1900; build a value that must split into 3 chunks.
const LONG_VALUE = "x".repeat(1900 * 2 + 250);

describe("SecureStoreAdapter", () => {
  it("round-trips a short value", async () => {
    await SecureStoreAdapter.setItem("k_short", "hello");
    expect(await SecureStoreAdapter.getItem("k_short")).toBe("hello");
  });

  it("round-trips a value larger than the chunk cap", async () => {
    await SecureStoreAdapter.setItem("k_long", LONG_VALUE);
    expect(await SecureStoreAdapter.getItem("k_long")).toBe(LONG_VALUE);
  });

  it("splits long values into multiple chunks under the 2KB cap", async () => {
    await SecureStoreAdapter.setItem("k_chunks", LONG_VALUE);
    const count = parseInt((await SecureStore.getItemAsync("k_chunks_chunks"))!, 10);
    expect(count).toBe(3);
    // No single chunk may exceed the ~2KB SecureStore limit.
    for (let i = 0; i < count; i++) {
      const part = await SecureStore.getItemAsync(`k_chunks_chunk_${i}`);
      expect(part!.length).toBeLessThanOrEqual(1900);
    }
  });

  it("returns null for a missing key", async () => {
    expect(await SecureStoreAdapter.getItem("k_absent")).toBeNull();
  });

  it("removes all chunks on removeItem", async () => {
    await SecureStoreAdapter.setItem("k_rm", LONG_VALUE);
    await SecureStoreAdapter.removeItem("k_rm");
    expect(await SecureStoreAdapter.getItem("k_rm")).toBeNull();
    expect(await SecureStore.getItemAsync("k_rm_chunk_0")).toBeNull();
  });

  it("does not leave stale tail chunks when overwriting with a shorter value", async () => {
    await SecureStoreAdapter.setItem("k_shrink", LONG_VALUE); // 3 chunks
    await SecureStoreAdapter.setItem("k_shrink", "tiny"); // 1 chunk
    expect(await SecureStoreAdapter.getItem("k_shrink")).toBe("tiny");
    expect(await SecureStore.getItemAsync("k_shrink_chunk_1")).toBeNull();
    expect(await SecureStore.getItemAsync("k_shrink_chunk_2")).toBeNull();
  });

  it("treats a corrupt value (missing chunk) as absent", async () => {
    await SecureStoreAdapter.setItem("k_corrupt", LONG_VALUE);
    await SecureStore.deleteItemAsync("k_corrupt_chunk_1"); // simulate corruption
    expect(await SecureStoreAdapter.getItem("k_corrupt")).toBeNull();
  });
});
