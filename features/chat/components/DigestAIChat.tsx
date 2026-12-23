import React, { useState, useRef, useCallback } from 'react';
import {
  View,
  Text,
  Pressable,
  TextInput,
  ScrollView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Sparkles, Send, ChevronUp, ChevronDown } from 'lucide-react-native';
import { useStreamingChat } from '@/features/chat/hooks/useStreamingChat';
import { stripDigestConfig } from '@/features/digest/types/digestConfig';
import { useApplyDigestConfig } from '@/features/preferences/hooks/useApplyDigestConfig';
import { submitOnEnter } from '@/lib/submitOnEnter';
import { COLORS } from '@/constants/theme';
import { useThemeColors } from '@/hooks/useThemeColors';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

interface Props {
  isOpen: boolean;
  onToggle: () => void;
}

const INIT_MESSAGE: ChatMessage = {
  id: '0',
  role: 'assistant',
  content:
    "Hi! I'm Lumi ✦ Tell me what topics, tone, or schedule you'd like for your digest and I'll update your settings automatically.",
};

export function DigestAIChat({ isOpen, onToggle }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>([INIT_MESSAGE]);
  const [input, setInput] = useState('');
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const applyDigestConfig = useApplyDigestConfig();
  const { iconPrimary, iconMuted, placeholder } = useThemeColors();

  const addMessage = useCallback((m: ChatMessage) => setMessages((prev) => [...prev, m]), []);
  const updateLastMessage = useCallback((content: string) => {
    setMessages((prev) => {
      const last = prev[prev.length - 1];
      if (last?.role !== 'assistant') return prev;
      return prev.map((m, i) => (i === prev.length - 1 ? { ...m, content } : m));
    });
  }, []);
  const removeLastMessage = useCallback(() => setMessages((prev) => prev.slice(0, -1)), []);

  const { send, isStreaming, error } = useStreamingChat<ChatMessage>({
    messages,
    getRole: (m) => m.role,
    getContent: (m) => m.content,
    getId: (m) => m.id,
    welcomeId: INIT_MESSAGE.id,
    createUserMessage: (content) => ({ id: Date.now().toString(), role: 'user', content }),
    createAssistantPlaceholder: () => ({ id: `ai-${Date.now()}`, role: 'assistant', content: '' }),
    addMessage,
    updateLastMessage,
    removeLastMessage,
    onDelta: () => scrollRef.current?.scrollToEnd({ animated: false }),
    onStreamDone: (fullText) => {
      applyDigestConfig(fullText).then(setConfirmation);
      scrollRef.current?.scrollToEnd({ animated: true });
    },
  });

  const handleSend = useCallback(() => {
    const text = input.trim();
    if (!text || isStreaming) return;
    setInput('');
    setConfirmation(null);
    send(text);
  }, [input, isStreaming, send]);

  return (
    <View className="bg-card dark:bg-dark-card border border-border dark:border-dark-border rounded-2xl overflow-hidden">
      {/* Toggle row */}
      <Pressable
        className="flex-row items-center justify-between px-4 py-3 active:opacity-70"
        onPress={onToggle}
      >
        <View className="flex-row items-center gap-2">
          <Sparkles size={20} color={iconPrimary} />
          <Text className="text-foreground dark:text-dark-foreground font-semibold">Ask Lumi</Text>
          <Text className="text-muted-foreground dark:text-dark-muted-foreground text-xs">· configure your digest</Text>
        </View>
        {isOpen ? <ChevronUp size={18} color={iconMuted} /> : <ChevronDown size={18} color={iconMuted} />}
      </Pressable>

      {isOpen && (
        <KeyboardAvoidingView behavior={Platform.OS === 'web' ? undefined : 'padding'}>
          {/* Messages */}
          <ScrollView
            ref={scrollRef}
            className="max-h-72 border-t border-border dark:border-dark-border"
            contentContainerClassName="p-3 gap-2"
            showsVerticalScrollIndicator={false}
            onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: false })}
          >
            {messages.filter((m) => m.content !== '').map((msg) => (
              <View
                key={msg.id}
                className={`flex-row ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <View
                  className={`max-w-xs rounded-2xl px-3 py-2 ${
                    msg.role === 'user'
                      ? 'bg-primary'
                      : 'bg-muted dark:bg-dark-muted'
                  }`}
                >
                  <Text
                    className={`text-sm leading-relaxed ${
                      msg.role === 'user' ? 'text-primary-foreground' : 'text-foreground dark:text-dark-foreground'
                    }`}
                  >
                    {stripDigestConfig(msg.content) || 'All set.'}
                  </Text>
                </View>
              </View>
            ))}
            {isStreaming && !messages[messages.length - 1]?.content && (
              <View className="flex-row items-center gap-2">
                <ActivityIndicator size="small" color={COLORS.primary} />
                <Text className="text-muted-foreground dark:text-dark-muted-foreground text-xs italic">Lumi is thinking…</Text>
              </View>
            )}
            {confirmation && (
              <Text accessibilityLiveRegion="polite" className="text-accent text-xs font-semibold px-1">
                {confirmation}
              </Text>
            )}
            {error && (
              <View className="bg-red-50 dark:bg-red-950/40 rounded-xl px-3 py-2">
                <Text className="text-red-600 dark:text-red-400 text-xs">{error}</Text>
              </View>
            )}
          </ScrollView>

          {/* Input row */}
          <View className="flex-row items-center gap-2 border-t border-border dark:border-dark-border px-3 py-2">
            <TextInput
              className="flex-1 bg-background dark:bg-dark-muted rounded-xl px-3 py-2 text-foreground dark:text-dark-foreground text-sm"
              placeholder="e.g. Focus on AI and finance, casual tone…"
              placeholderTextColor={placeholder}
              value={input}
              onChangeText={setInput}
              accessibilityLabel="Message Lumi"
              {...submitOnEnter(handleSend)}
            />
            <Pressable
              className="w-9 h-9 rounded-full bg-primary items-center justify-center active:opacity-70 disabled:opacity-40"
              onPress={handleSend}
              disabled={isStreaming || !input.trim()}
              accessibilityRole="button"
              accessibilityLabel="Send"
            >
              <Send size={16} color={COLORS.primaryForeground} />
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      )}
    </View>
  );
}
