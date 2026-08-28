import { useCallback, useState } from "react";
import { streamChat } from "@/features/chat/lib/stream-chat";

/**
 * Shared streaming-chat orchestration: builds outbound history (excluding an
 * optional synthetic welcome message), appends a user message + assistant
 * placeholder, streams deltas into the placeholder, and surfaces
 * loading/error state.
 *
 * Generic over the message shape so it works with both a Zustand-persisted
 * store (app/(tabs)/chat.tsx) and local component state
 * (features/chat/components/DigestAIChat.tsx) — previously each screen
 * hand-rolled this same accumulate/update/scroll/error sequence
 * (docs/ENGINEERING_AUDIT.md §3).
 */
export interface UseStreamingChatOptions<TMessage> {
  /** Current message list, in display order. */
  messages: TMessage[];
  getRole: (m: TMessage) => "user" | "assistant";
  getContent: (m: TMessage) => string;
  getId: (m: TMessage) => string;
  createUserMessage: (content: string) => TMessage;
  createAssistantPlaceholder: () => TMessage;
  addMessage: (m: TMessage) => void;
  /** Replaces the last message's content; `done=true` clears any streaming flag. */
  updateLastMessage: (content: string, done: boolean) => void;
  /** Removes the last message — used to discard the assistant placeholder on
   * failure so a failed send never leaves a phantom empty bubble. */
  removeLastMessage: () => void;
  /** Id of a synthetic greeting message to exclude from the outbound history. */
  welcomeId?: string;
  /** Edge function to invoke — defaults to "chat". */
  functionName?: string;
  /** Fired after each delta is applied (e.g. to auto-scroll). */
  onDelta?: () => void;
  /** Fired once streaming completes successfully, with the full response text. */
  onStreamDone?: (fullText: string) => void;
}

export function useStreamingChat<TMessage>(opts: UseStreamingChatOptions<TMessage>) {
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || isStreaming) return;

      setError(null);
      setIsStreaming(true);

      const userMsg = opts.createUserMessage(trimmed);
      opts.addMessage(userMsg);

      const history = [...opts.messages, userMsg]
        .filter((m) => opts.getId(m) !== opts.welcomeId)
        .map((m) => ({ role: opts.getRole(m), content: opts.getContent(m) }));

      opts.addMessage(opts.createAssistantPlaceholder());

      let accumulated = "";
      try {
        await streamChat({
          messages: history,
          onDelta: (chunk) => {
            accumulated += chunk;
            opts.updateLastMessage(accumulated, false);
            opts.onDelta?.();
          },
          onDone: () => {
            opts.updateLastMessage(accumulated, true);
            setIsStreaming(false);
            opts.onStreamDone?.(accumulated);
          },
          functionName: opts.functionName ?? "chat",
        });
      } catch (e) {
        setIsStreaming(false);
        // Discard the assistant placeholder rather than leaving a phantom empty
        // bubble (docs/ENGINEERING_AUDIT.md §12) — any partial content received
        // before the failure is discarded too, matching the pre-existing
        // behavior of blanking it, just without the leftover empty row.
        opts.removeLastMessage();
        setError((e instanceof Error ? e.message : null) ?? "Failed to reach Lumi. Please try again.");
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [opts, isStreaming],
  );

  return { send, isStreaming, error, setError };
}
