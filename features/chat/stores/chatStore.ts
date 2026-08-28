import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: number;
  isStreaming?: boolean;
}

const MAX_MESSAGES = 50;
const STORAGE_KEY = "lumi_chat_history";

interface ChatState {
  messages: ChatMessage[];
  addMessage: (msg: ChatMessage) => void;
  updateLastMessage: (content: string, done?: boolean) => void;
  removeLastMessage: () => void;
  clearHistory: () => void;
}

export const useChatStore = create<ChatState>()(
  persist(
    (set) => ({
      messages: [],

      addMessage: (msg) =>
        set((state) => {
          const updated = [...state.messages, msg];
          // Keep only the last MAX_MESSAGES (drop oldest)
          return { messages: updated.slice(-MAX_MESSAGES) };
        }),

      updateLastMessage: (content, done = false) =>
        set((state) => {
          const messages = [...state.messages];
          const last = messages[messages.length - 1];
          if (last?.role === "assistant") {
            messages[messages.length - 1] = {
              ...last,
              content,
              isStreaming: done ? false : true,
            };
          }
          return { messages };
        }),

      removeLastMessage: () =>
        set((state) => ({ messages: state.messages.slice(0, -1) })),

      clearHistory: () => set({ messages: [] }),
    }),
    {
      name: STORAGE_KEY,
      storage: createJSONStorage(() => AsyncStorage),
      // Strip ephemeral/sensitive fields before writing to AsyncStorage
      partialize: (state) => ({
        messages: state.messages
          .filter((m) => !m.isStreaming)
          .map(({ isStreaming: _stripped, ...rest }) => ({
            ...rest,
            // Truncate very long messages to prevent AsyncStorage bloat
            content: rest.content.slice(0, 10_000),
          })),
      }),
    },
  ),
);
