import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { BiteDone } from "@/features/digest/lib/lumiBite";

interface LumiBiteState {
  done: BiteDone | null;
  /** False until `done` has been read from the device. */
  isLoaded: boolean;
}

/** Remembers on this device which bite was opened or closed last. */
export const useLumiBiteStore = create<LumiBiteState>()(
  persist((): LumiBiteState => ({ done: null, isLoaded: false }), {
    name: "lumi_bite",
    storage: createJSONStorage(() => AsyncStorage),
    partialize: ({ done }) => ({ done }),
    onRehydrateStorage: () => () => useLumiBiteStore.setState({ isLoaded: true }),
  }),
);
