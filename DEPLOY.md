# Deploying CONCLAVE

Everything is already configured: `Dockerfile` + `railway.json` for Railway, and `vercel.json` + `api/index.mjs` for Vercel. You only need a GitHub account, a Gemini API key and about 10 minutes.

**What you need**
- Node.js 20 or newer (only for running it locally first)
- A Gemini API key from https://aistudio.google.com/apikey (optional; without one, the app uses its built-in offline engine)

---

## Step 1: Run it locally (2 min)
```bash
cd conclave
cp .env.example .env        # paste your key after GEMINI_API_KEY=
npm install
npm run build
npm start                   # open http://localhost:8081
```
Click a quick-start template, then **Convene the agents**, and check that a plan appears.

## Step 2: Push to GitHub
1. Create a **new empty repository** on GitHub (no README, no .gitignore), e.g. `conclave`.
2. From the project folder:
```bash
git init
git add .
git commit -m "CONCLAVE: AI event planner with a three-agent team"
git branch -M main
git remote add origin https://github.com/<your-username>/conclave.git
git push -u origin main
```
`.env` is in `.gitignore`, so your key is never pushed. Check that `git status` doesn't list `.env` before committing.

## Step 3a: Deploy on Railway (recommended for the live demo)
1. Go to https://railway.com → **New Project** → **Deploy from GitHub repo** → pick `conclave`.
2. Railway detects `railway.json` and builds the `Dockerfile` automatically.
3. Open the service → **Variables** → add:
   - `GEMINI_API_KEY` = your key
   - `GEMINI_MODEL` = `gemini-3.5-flash`
4. **Settings → Networking → Generate Domain**.
5. Wait for the deploy to turn green (the health check is `/api/health`), then open the domain.

## Step 3b: Deploy on Vercel
1. Go to https://vercel.com → **Add New… → Project** → import `conclave`.
2. **Framework Preset: Other.** Leave Build Command, Output Directory and Install Command alone; `vercel.json` sets them.
3. Expand **Environment Variables** and add:
   - `GEMINI_API_KEY` = your key
   - `GEMINI_MODEL` = `gemini-3.5-flash`
4. Click **Deploy**, then open the `*.vercel.app` URL.
5. If you add or change variables later: **Deployments → ⋯ → Redeploy**.

> On Vercel, `/api/*` runs as one Node function with `maxDuration: 300`, because a live Gemini run takes 60–90 seconds. If your plan refuses 300, lower it to `60` in `vercel.json`, but a slow live Gemini run may then get cut off.

## Step 4: Check the deployment
- `https://<your-domain>/api/health` should return `{"ok":true,"engine":"gemini",…}`, or `"offline"` if there's no key.
- Run one plan end to end. The badge in the header shows **Gemini live** or **Offline engine**.

## Troubleshooting
| Symptom | Fix |
|---|---|
| Header shows **Offline engine** | The key is missing or wrong. Check the variable name `GEMINI_API_KEY` and redeploy. |
| Gemini returns 429 (quota) | Free-tier limit reached. The app switches to the offline engine automatically; wait, or use a paid key. |
| Gemini returns 404 for the model | Set `GEMINI_MODEL` to a model your key can use (e.g. `gemini-3.5-flash`, `gemini-3-flash-preview`). |
| Vercel build fails at `tsc` | Make sure the whole repo was pushed, including `shared/` and `scripts/`. |
| Railway "Application failed to respond" | Don't hard-code `PORT`; Railway sets it. |

## Other hosts
- **Google Cloud Run:** `gcloud run deploy conclave --source . --allow-unauthenticated --set-env-vars GEMINI_API_KEY=YOUR_KEY`
- **Any Docker host:** `docker build -t conclave . && docker run -p 8080:8080 -e GEMINI_API_KEY=YOUR_KEY conclave`
