import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { normaliseBrief, runConclave } from './orchestrator.ts';
import { geminiEnabled, geminiModel } from './gemini.ts';
import type { StreamEvent } from '../shared/types.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '64kb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, engine: geminiEnabled() ? 'gemini' : 'offline', model: geminiEnabled() ? geminiModel() : null });
});

// POST /api/plan → Server-Sent Events stream of the agents at work.
app.post('/api/plan', async (req, res) => {
  const brief = normaliseBrief(req.body);
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no'
  });
  res.flushHeaders?.();
  let closed = false;
  res.on('close', () => {
    closed = true;
  });
  const emit = (e: StreamEvent) => {
    if (closed) return;
    res.write(`event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`);
  };
  const beat = setInterval(() => !closed && res.write(': keep-alive\n\n'), 15000);
  try {
    await runConclave(brief, emit, () => closed);
  } catch (err) {
    if (!closed) emit({ type: 'error', message: (err as Error).message || 'Planning failed' });
  } finally {
    clearInterval(beat);
    if (!closed) res.end();
  }
});

const dist = path.resolve(__dirname, '../client/dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist, { maxAge: '1h', index: false }));
  app.get(/^(?!\/api).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

export default app;
