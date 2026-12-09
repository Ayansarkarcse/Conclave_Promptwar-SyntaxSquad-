import { app } from './app.ts';
import { geminiEnabled, geminiModel } from './gemini.ts';

// Long-running server (local, Docker, Railway). Vercel uses api/index.mjs instead.
const port = Number(process.env.PORT) || 8081;
app.listen(port, () => {
  console.log(`CONCLAVE listening on :${port} · engine=${geminiEnabled() ? `gemini (${geminiModel()})` : 'offline'}`);
});
