import type { Brief, StreamEvent } from '../../../shared/types';

/** POST the brief and parse the Server-Sent Events stream. */
export async function streamPlan(brief: Brief, onEvent: (e: StreamEvent) => void, signal: AbortSignal): Promise<void> {
  const res = await fetch('/api/plan', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
    body: JSON.stringify(brief),
    signal
  });
  if (!res.ok || !res.body) throw new Error(`Server responded ${res.status}`);
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    let idx: number;
    while ((idx = buf.indexOf('\n\n')) !== -1) {
      const chunk = buf.slice(0, idx);
      buf = buf.slice(idx + 2);
      const data = chunk
        .split('\n')
        .filter((l) => l.startsWith('data:'))
        .map((l) => l.slice(5).trim())
        .join('');
      if (!data) continue;
      try {
        onEvent(JSON.parse(data) as StreamEvent);
      } catch {
        /* ignore malformed chunk */
      }
    }
  }
}

export async function health(): Promise<{ engine: 'gemini' | 'offline'; model: string | null }> {
  try {
    const r = await fetch('/api/health');
    return await r.json();
  } catch {
    return { engine: 'offline', model: null };
  }
}
