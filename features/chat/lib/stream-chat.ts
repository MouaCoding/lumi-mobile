import { Platform } from 'react-native';
import { fetch as expoFetch } from 'expo/fetch';
import { supabase } from '@/lib/supabase';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '@/lib/config';

type Msg = { role: 'user' | 'assistant'; content: string };

// React Native's built-in fetch has no `response.body`, so replies arrived all
// at once on phones. expo/fetch streams there; browsers already do.
const streamingFetch = (Platform.OS === 'web' ? globalThis.fetch : expoFetch) as typeof expoFetch;

/** Incremental parser for the chat function's server-sent events. */
export function createSSEParser(onDelta: (chunk: string) => void) {
  let buffer = '';
  let done = false;

  const handleLine = (raw: string) => {
    const line = raw.trim();
    if (!line.startsWith('data:')) return; // blank lines, comments, event names
    const payload = line.slice(5).trim();
    if (payload === '[DONE]') {
      done = true;
      return;
    }
    try {
      const content = JSON.parse(payload).choices?.[0]?.delta?.content as string | undefined;
      if (content) onDelta(content);
    } catch {
      // Only whole lines get here, so waiting for more data can't repair it.
      // Skip it; retrying it would block every line that follows.
    }
  };

  return {
    /** Feeds text in; returns true once the stream has signalled its end. */
    push(chunk: string): boolean {
      buffer += chunk;
      let newline: number;
      while (!done && (newline = buffer.indexOf('\n')) !== -1) {
        const line = buffer.slice(0, newline);
        buffer = buffer.slice(newline + 1);
        handleLine(line);
      }
      return done;
    },
    /** Handles a final line that had no trailing newline. */
    end(): boolean {
      if (!done && buffer) handleLine(buffer);
      buffer = '';
      return done;
    },
  };
}

export function parseSSELines(text: string, onDelta: (chunk: string) => void): boolean {
  const parser = createSSEParser(onDelta);
  parser.push(text);
  return parser.end();
}

export async function streamChat({
  messages,
  onDelta,
  onDone,
  functionName = 'chat',
}: {
  messages: Msg[];
  onDelta: (deltaText: string) => void;
  onDone: () => void;
  functionName?: string;
}) {
  const { data: { session } } = await supabase.auth.getSession();
  const token = session?.access_token ?? SUPABASE_ANON_KEY;

  const resp = await streamingFetch(`${SUPABASE_URL}/functions/v1/${functionName}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ messages }),
  });

  if (!resp.ok) {
    const errorData = await resp.json().catch(() => ({ error: 'Unknown error' }));
    const message = errorData.error || `HTTP ${resp.status}`;
    const err = new Error(message) as Error & { type?: string; creditsUsed?: number; creditsLimit?: number };
    if (errorData.type === 'credits_exhausted') {
      err.type = 'credits_exhausted';
      err.creditsUsed = errorData.creditsUsed;
      err.creditsLimit = errorData.creditsLimit;
    }
    throw err;
  }

  let received = false;
  const parser = createSSEParser((chunk) => {
    received = true;
    onDelta(chunk);
  });

  if (resp.body) {
    const reader = resp.body.getReader();
    const decoder = new TextDecoder();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (parser.push(decoder.decode(value, { stream: true }))) {
        reader.cancel().catch(() => {});
        break;
      }
    }
  } else {
    parser.push(await resp.text());
  }
  parser.end();

  // Otherwise the chat shows an empty bubble with no explanation.
  if (!received) throw new Error("Lumi didn't send a reply. Please try again.");

  onDone();
}
