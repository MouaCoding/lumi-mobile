import { supabase } from '@/lib/supabase';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '@/lib/config';

type Msg = { role: 'user' | 'assistant'; content: string };

export function parseSSELines(text: string, onDelta: (chunk: string) => void): boolean {
  let done = false;
  for (const raw of text.split('\n')) {
    let line = raw.trim();
    if (line.endsWith('\r')) line = line.slice(0, -1);
    if (line.startsWith(':') || line === '') continue;
    if (!line.startsWith('data: ')) continue;
    const jsonStr = line.slice(6).trim();
    if (jsonStr === '[DONE]') { done = true; break; }
    try {
      const parsed = JSON.parse(jsonStr);
      const content = parsed.choices?.[0]?.delta?.content as string | undefined;
      if (content) onDelta(content);
    } catch { /* skip malformed */ }
  }
  return done;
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

  const resp = await fetch(`${SUPABASE_URL}/functions/v1/${functionName}`, {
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

  // Fallback: body streaming not available (older RN / some Android)
  if (!resp.body) {
    const text = await resp.text();
    parseSSELines(text, onDelta);
    onDone();
    return;
  }

  const reader = resp.body.getReader();
  const decoder = new TextDecoder();
  let textBuffer = '';
  let streamDone = false;

  while (!streamDone) {
    const { done, value } = await reader.read();
    if (done) break;
    textBuffer += decoder.decode(value, { stream: true });

    let newlineIndex: number;
    while ((newlineIndex = textBuffer.indexOf('\n')) !== -1) {
      let line = textBuffer.slice(0, newlineIndex);
      textBuffer = textBuffer.slice(newlineIndex + 1);
      if (line.endsWith('\r')) line = line.slice(0, -1);
      if (line.startsWith(':') || line.trim() === '') continue;
      if (!line.startsWith('data: ')) continue;

      const jsonStr = line.slice(6).trim();
      if (jsonStr === '[DONE]') { streamDone = true; break; }

      try {
        const parsed = JSON.parse(jsonStr);
        const content = parsed.choices?.[0]?.delta?.content as string | undefined;
        if (content) onDelta(content);
      } catch {
        textBuffer = line + '\n' + textBuffer;
        break;
      }
    }
  }

  if (textBuffer.trim()) parseSSELines(textBuffer, onDelta);

  onDone();
}
