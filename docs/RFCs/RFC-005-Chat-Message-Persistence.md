# RFC-005: Chat Message Persistence

**ID:** RFC-005  
**Title:** Chat Message Persistence  
**Priority:** Could Have  
**Complexity:** Medium  
**Features:** F039  
**Predecessors:** RFC-004  
**Successors:** RFC-006

---

## Summary

The dedicated chat screen (`app/(tabs)/chat.tsx`) resets its message history every time the user navigates away and returns. This RFC persists chat messages across tab navigation using a Zustand slice backed by `AsyncStorage`, so the conversation is maintained within an app session and optionally across app restarts.

---

## Architecture

```
User sends message → streamChat() → response appended to messages[]
  ↓
Zustand chatStore (in-memory, updated immediately)
  ↓
AsyncStorage persistence (debounced write, max 50 messages)
  ↓
On next app launch → AsyncStorage hydrated into chatStore
```

### Message Model

```typescript
export interface ChatMessage {
  id: string;               // UUID, generated client-side
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;        // Unix ms
  isStreaming?: boolean;    // Ephemeral — not persisted
}
```

---

## Implementation

### 1. Zustand Chat Store Slice

Add a new slice to the existing Zustand store, or create a separate `lib/chatStore.ts` if the main store is already large. Separate file is preferred to keep concerns isolated.

```typescript
// lib/chatStore.ts
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

const MAX_MESSAGES = 50;
const CHAT_STORAGE_KEY = 'lumi_chat_history';

interface ChatState {
  messages: ChatMessage[];
  addMessage: (msg: ChatMessage) => void;
  updateLastMessage: (content: string) => void;
  clearHistory: () => void;
}

export const useChatStore = create<ChatState>()(
  persist(
    (set) => ({
      messages: [],
      addMessage: (msg) =>
        set((state) => {
          const updated = [...state.messages, msg];
          return { messages: updated.slice(-MAX_MESSAGES) };
        }),
      updateLastMessage: (content) =>
        set((state) => {
          const messages = [...state.messages];
          const last = messages[messages.length - 1];
          if (last?.role === 'assistant') {
            messages[messages.length - 1] = { ...last, content, isStreaming: false };
          }
          return { messages };
        }),
      clearHistory: () => set({ messages: [] }),
    }),
    {
      name: CHAT_STORAGE_KEY,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        messages: state.messages
          .filter(m => !m.isStreaming)      // Never persist mid-stream messages
          .map(({ isStreaming: _, ...m }) => m), // Strip ephemeral fields
      }),
    },
  ),
);
```

### 2. Update `chat.tsx`

Replace the local `useState` messages array with `useChatStore`:

```typescript
// Before
const [messages, setMessages] = useState<ChatMessage[]>([]);

// After
const { messages, addMessage, updateLastMessage, clearHistory } = useChatStore();
```

Streaming update pattern (replaces inline setter):
```typescript
// On stream start: add placeholder assistant message with isStreaming: true
addMessage({ id: uuid(), role: 'assistant', content: '', timestamp: Date.now(), isStreaming: true });

// On each chunk: updateLastMessage with accumulated content
updateLastMessage(accumulatedContent);

// On stream complete: updateLastMessage is called one final time, isStreaming becomes false
```

### 3. Clear History Action

Add a "Clear conversation" option accessible via long-press on the Lumi avatar or via a header button:

```typescript
// In chat.tsx header
<Pressable onPress={() => Alert.alert('Clear conversation?', '', [
  { text: 'Cancel', style: 'cancel' },
  { text: 'Clear', style: 'destructive', onPress: clearHistory },
])}>
  <Trash2 size={20} color="#6b7280" />
</Pressable>
```

### 4. Message Pruning

The `partialize` function in the store already handles pruning: only the last 50 messages are persisted (older messages are dropped from the beginning). In-memory during a session, all messages remain until navigation or clear.

---

## AsyncStorage Dependency

`@react-native-async-storage/async-storage` must be added if not already present:

```bash
npx expo install @react-native-async-storage/async-storage
```

Check `package.json` first — it may already be a transitive dependency.

---

## File Changes

| Action | File | Notes |
|--------|------|-------|
| Create | `lib/chatStore.ts` | Persisted Zustand chat store |
| Modify | `app/(tabs)/chat.tsx` | Use chatStore instead of local state |
| Modify | `package.json` | Add AsyncStorage if not present |

---

## Acceptance Criteria

- [ ] Chat messages persist when user navigates to another tab and returns
- [ ] Chat messages persist across app restarts (cold start)
- [ ] Maximum 50 messages stored in AsyncStorage
- [ ] Messages pruned from the beginning (oldest dropped first)
- [ ] Streaming messages (with `isStreaming: true`) are never written to AsyncStorage
- [ ] "Clear conversation" action removes all messages from store and AsyncStorage
- [ ] Clear action requires confirmation dialog before executing
- [ ] The welcome message ("Hi, I'm Lumi ✦ Ask me anything...") is shown when history is empty

---

## Edge Cases

- **Corrupt AsyncStorage data:** `zustand/middleware` `persist` will silently use initial state if JSON parse fails. No error recovery needed.
- **AsyncStorage unavailable:** Falls back to in-memory only — messages still work for the session
- **Very long messages:** Truncate messages to 10,000 chars in `partialize` to prevent AsyncStorage bloat
- **Mid-stream crash:** Next session starts with the incomplete assistant message stripped (handled by `isStreaming` filter in `partialize`)

---

## Dependencies Added

```
@react-native-async-storage/async-storage  (if not already installed)
```
