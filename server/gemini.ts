/**
 * Minimal Gemini client over the Interactions REST API (no SDK).
 * Returns parsed JSON or throws — callers fall back to the offline engine.
 */
const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/interactions';

export const geminiModel = (): string => process.env.GEMINI_MODEL || 'gemini-3.5-flash';
export const geminiEnabled = (): boolean => Boolean(process.env.GEMINI_API_KEY);

function extractText(data: any): string {
  if (!data) return '';
  const steps: any[] = Array.isArray(data.steps) ? data.steps : [];
  const parts: string[] = [];
  for (const s of steps) {
    if (s?.type === 'model_output' && Array.isArray(s.content)) {
      for (const c of s.content) if (c?.type === 'text' && typeof c.text === 'string') parts.push(c.text);
    }
  }
  if (parts.length) return parts.join('\n');
  // Fallbacks for other response shapes.
  if (Array.isArray(data.outputs)) return data.outputs.map((o: any) => o?.text ?? '').join('\n');
  const cand = data.candidates?.[0]?.content?.parts;
  if (Array.isArray(cand)) return cand.map((p: any) => p?.text ?? '').join('\n');
  return typeof data.text === 'string' ? data.text : '';
}

export function parseJsonLoose<T = any>(text: string): T {
  let t = text.trim();
  const fence = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) t = fence[1].trim();
  try {
    return JSON.parse(t) as T;
  } catch {
    const first = Math.min(...['{', '['].map((ch) => (t.indexOf(ch) === -1 ? Infinity : t.indexOf(ch))));
    const last = Math.max(t.lastIndexOf('}'), t.lastIndexOf(']'));
    if (Number.isFinite(first) && last > first) {
      const slice = t.slice(first, last + 1).replace(/,\s*([}\]])/g, '$1');
      return JSON.parse(slice) as T;
    }
    throw new Error('Gemini returned non-JSON output');
  }
}

async function callOnce(prompt: string, timeoutMs: number): Promise<string> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY as string, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: geminiModel(), input: prompt }),
      signal: ctrl.signal
    });
    if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
    const data = await res.json();
    const text = extractText(data);
    if (!text) throw new Error('Gemini returned empty output');
    return text;
  } finally {
    clearTimeout(timer);
  }
}

export async function geminiJson<T = any>(prompt: string, timeoutMs = 45000): Promise<T> {
  if (!geminiEnabled()) throw new Error('GEMINI_API_KEY not set');
  const full = `${prompt}\n\nRespond with ONLY a single valid JSON object. No markdown, no commentary.`;
  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const text = await callOnce(full, timeoutMs);
      return parseJsonLoose<T>(text);
    } catch (err) {
      lastErr = err;
      if ((err as Error)?.name === 'AbortError') break; // don't double a timeout
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
}
