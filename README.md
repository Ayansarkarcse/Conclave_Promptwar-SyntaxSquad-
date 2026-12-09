# CONCLAVE
### Three minds. One flawless event.

**CONCLAVE** is an AI event planner for college fests, workshops, birthday parties, weddings, corporate offsites and hackathons. You enter four things: **event type, date, budget and number of guests**. Three AI agents (**Mastermind**, **Workhorse** and **Devil's Advocate**) then work as a team to produce a **schedule, budget split and checklist** that has already been checked for mistakes.

> A single AI can draft a plan in seconds, but it can't catch its own mistakes.
> CONCLAVE adds a critic whose only job is to find problems, backed by coded checks that confirm every number is right.

---

## Contents
1. [The problem](#1-the-problem)
2. [Who it is for](#2-who-it-is-for-use-cases)
3. [How it works: the Agent Trio](#3-how-it-works--the-agent-trio)
4. [What the Devil's Advocate checks](#4-what-the-devils-advocate-checks)
5. [Feature tour](#5-feature-tour)
6. [Tech stack](#6-tech-stack)
7. [Architecture](#7-architecture)
8. [Run it locally](#8-run-it-locally)
9. [Deploy](#9-deploy)
10. [API reference](#10-api-reference)
11. [Two-minute demo script](#11-two-minute-demo-script)
12. [Roadmap](#12-roadmap)

---

## 1. The problem
Organising an event means deciding the schedule, splitting a limited budget and keeping track of dozens of small tasks. Doing this by hand is slow, and the expensive mistakes tend to show up **too late**:

- **Overspending:** decor eats the food budget, and nothing is held back for surprises.
- **Clashing timings:** two sessions on the same stage at 3 PM, no changeover time, the day running past the venue booking.
- **Forgotten items:** police permission, first aid, a sound check, the cake.

AI chatbots can produce a plan quickly, but nobody checks it. CONCLAVE builds the checking into the process.

## 2. Who it is for (use cases)

| User | Typical event | What CONCLAVE gives them |
|---|---|---|
| College fest committee | 2-day tech fest, 500+ students, ₹3L | Run-of-show for multiple stages, budget split across stage/AV/prizes/food, permissions and security tasks |
| Workshop / bootcamp organiser | 80 people, one day, ₹60K | Session timings with breaks, Wi-Fi and projector checks, certificates, registration desk tasks |
| Parent planning a birthday | 40 guests, ₹40K | Timeline from cake to games, a per-guest food budget that makes sense, a "don't forget" list |
| HR / corporate team | Offsite or annual day | Vendor deadlines, contingency reserve, a risk register to show management |
| Hackathon organiser | 24-hour event | Overnight schedule, food rounds, judging slots, Wi-Fi and power backup |
| Wedding / family function | Large guest counts | Catering per guest, a weather backup for outdoor venues, a vendor timeline |

## 3. How it works: the Agent Trio

```mermaid
flowchart LR
    U([Brief<br/>type · date · budget · guests]) --> M
    M[🧠 Mastermind<br/>splits the work into 5 workstreams<br/>+ acceptance criteria] -->|assigns| W
    W[🔨 Workhorse<br/>schedule · budget · vendors<br/>checklist · risks] -->|draft| D
    D[🔥 Devil's Advocate<br/>14 coded checks<br/>+ Gemini critique] -->|critical / warning issues<br/>sent back| W
    D -->|no issues left| S[✅ Mastermind sign-off<br/>summary + Plan Confidence Score]
    S --> P([Interactive plan dashboard])
```

**Step by step**

1. **Mastermind (the strategist)** reads the brief and makes a blueprint of 5 workstreams: *Run-of-show schedule, Budget allocation, Vendors & logistics, Preparation checklist, Risk & contingency*. Each one is assigned to the Workhorse with **measurable acceptance criteria** (for example "Total ≤ budget cap", "≥10-min changeovers", "No overdue tasks").
2. **Workhorse (the executor)** completes every workstream: a time-blocked run-of-show, budget lines with a reason for each, vendor book-by dates, and a phase-wise checklist (T-30 → T-14 → T-7 → T-1 → Day-of). Every task gets an owner and a due date counted back from the event date.
3. **Devil's Advocate (the critic)** runs its checks on the draft. Every **critical** or **warning** issue is **sent back** to the Workhorse with a fix instruction. The loop runs **up to 3 rounds**.
4. **An issue only counts as fixed when the check that raised it passes on the revised plan.** The agents can't simply claim they fixed something.
5. **Mastermind signs off** with an executive summary and a **Plan Confidence Score (0–100)**, calculated from the checks that ran on the final plan.

**Live AI or offline, the result is always a working plan.** With a `GEMINI_API_KEY`, the agents reason with Google Gemini (about 4 calls per plan). Without a key, or if Gemini is slow or rate-limited, a built-in **offline engine** with templates for 7 event types runs the *same* agent loop, so the demo never breaks. The header shows which engine is running.

Every step is **streamed live** to the browser over Server-Sent Events, so you can watch the agents work.

## 4. What the Devil's Advocate checks

Coded rules that give the same result every time:

| Check | What it catches |
|---|---|
| `BUDGET_OVERRUN` | Budget lines add up to more than the budget |
| `NO_CONTINGENCY` | Less than ~5–10% held back as a reserve |
| `CATERING_LOW` | Food spend per guest below a realistic minimum for this event type |
| `BUDGET_CONCENTRATION` | One category taking an unhealthy share of the money |
| `SCHEDULE_CLASH` | Overlapping segments in the run-of-show |
| `SCHEDULE_NO_BUFFER` | Back-to-back segments with no changeover time |
| `SCHEDULE_OVERFLOW` | Programme runs past the venue booking |
| `SCHEDULE_EARLY` | Programme starts before the venue opens |
| `SCHEDULE_DEAD_AIR` | Long empty gaps in the programme |
| `TASKS_OVERDUE` | Tasks whose due date has already passed |
| `MISSING_ESSENTIALS` | Forgotten must-haves for the event type (permissions/NOC, first aid, AV and sound check, Wi-Fi, cake, weather backup…) |
| `TASKS_UNOWNED` | Tasks with nobody responsible |
| `DATE_PAST` | Event date in the past (flagged for the user, not auto-fixed) |

**When Gemini is live**, the Devil's Advocate also writes its own critique for judgement calls a rule can't make, such as winter dew on an outdoor buffet, sending invites in holiday week, or games scheduled straight after dinner.

## 5. Feature tour

**Brief screen**
- One-click quick-start templates (College Tech Fest, Kid's Birthday, AI Workshop…)
- Event-type picker, date and start time, budget slider with ₹ / $ / € and a live per-guest cost, guest stepper
- Optional extras: venue (indoor/outdoor), duration, city, vibe, priorities, notes

**Mission Control (live run)**
- Three animated agent orbs with beams showing who is passing work to whom
- Live log with a typing effect, plus a list of workstreams with progress
- Devil's Advocate issue cards (Critical / Warning) that fly back to the Workhorse and turn green when fixed
- Review-round indicator (R1–R3), a climbing confidence gauge, Abort button, confetti on sign-off

**Plan dashboard**
| Tab | What's inside |
|---|---|
| Overview | Animated KPI cards (budget, allocated, reserve, per-guest cost, tasks, issues fixed, countdown), Mastermind's executive summary, acceptance criteria with pass/fail per workstream |
| Schedule | Gantt-style run-of-show inside the venue slot, live countdown to the event |
| Budget | Animated donut and category bars, plus a **What-if simulator**: drag budget or guests and the checks re-run instantly in the browser, then one-click Auto-fix and Apply |
| Checklist | Board by phase, owner filter, progress ring, ticks saved in the browser |
| Risk register | Every issue caught, with before → after evidence, a likelihood × impact risk matrix and mitigations |
| Audit trail | The full agent transcript, filterable by agent, for transparency |

**Command the Conclave (change the plan by chat)**
- Type a change in plain English: *"cut decor by 20%"*, *"move lunch to 2 pm"*, *"add a photo booth"*, *"guests now 400"*, *"make it outdoor"*, *"budget 3L and remove prizes"*.
- The **Mastermind** turns it into edits, the **Workhorse** applies them, and the **Devil's Advocate** re-runs every check and auto-fixes anything the change broke (up to 3 loops).
- You see what changed ("Decor & branding ₹6,000 → ₹4,800", "Freed ₹1,200 → contingency reserve") and how the confidence score moved.
- Every change creates a new version (v1, v2, v3…) with **Undo**, and all tabs update.

**Productivity**
- Export to **PDF** (print-optimised), **calendar `.ics`** (every task plus the run-of-show), **JSON**, or copy a text summary
- **⌘K command palette**, plan history drawer, toasts, responsive layout, respects *reduced motion*

## 6. Tech stack

| Layer | Technology | Why |
|---|---|---|
| UI | **React 19 + TypeScript** | Typed models shared with the server |
| Build | **Vite** | Fast dev server, small production bundle |
| Styling | **Tailwind CSS v4** | Glass panels, gradients and a dark theme |
| Motion | **Framer Motion** + canvas particles + `canvas-confetti` | Agent orbs, beams, flying issue cards, count-ups |
| Icons | lucide-react | |
| Server | **Node.js + Express 5** (run with `tsx`) | One process serves the API and the built front end |
| Streaming | **Server-Sent Events** | Live agent updates without WebSocket setup |
| AI | **Google Gemini** (`gemini-3.5-flash`) via the Interactions REST API, no SDK | JSON output, timeouts, one retry, then the offline engine |
| Shared logic | `shared/` TypeScript (checks, planner, knowledge base) | The **same checks** run on the server and in the browser (what-if simulator) |
| Deploy | Multi-stage **Dockerfile**, listens on `$PORT` | Ready for Cloud Run / Railway / any container host |

## 7. Architecture

```
hackathon1/
├── client/                 React app
│   └── src/
│       ├── screens/        BriefScreen · MissionControl · Results
│       ├── tabs/           Overview · Schedule · Budget · Checklist · Risks · Audit
│       ├── components/     Background (aurora + particles) · Orb · CommandBar · CommandPalette · HistoryDrawer · ui
│       └── lib/            SSE stream client · run state · local storage · exporters (PDF/ICS/JSON)
├── server/
│   ├── app.ts              Express app: /api/plan (SSE), /api/health, static files
│   ├── index.ts            Long-running listener (local / Docker / Railway)
│   ├── orchestrator.ts     The agent loop: Mastermind → Workhorse → Devil's Advocate → revise → sign-off
│   └── gemini.ts           Gemini Interactions API client (timeouts, retry, tolerant JSON parsing)
├── shared/
│   ├── types.ts            Brief, Plan, Issue, event types
│   ├── knowledge.ts        Per-event templates: budget splits, segments, essentials, risks
│   ├── planner.ts          Offline Workhorse + revision logic
│   ├── refine.ts           Command the Conclave: plain-English command → plan edits → re-check
│   └── validators.ts       The Devil's Advocate's checks + confidence score
├── api/index.mjs           Vercel function (generated bundle of server/app.ts)
├── scripts/build-api.mjs   esbuild bundler for the Vercel function
├── Dockerfile · railway.json · vercel.json · .env.example · package.json
```

**Data flow**

```mermaid
sequenceDiagram
    participant B as Browser
    participant S as Express /api/plan
    participant M as Mastermind
    participant W as Workhorse
    participant D as Devil's Advocate
    B->>S: POST brief
    S->>M: plan the work
    M-->>B: blueprint (SSE)
    loop up to 3 rounds
        S->>W: execute / revise steps
        W-->>B: step_done (SSE)
        S->>D: validate + critique
        D-->>B: issue_raised / sent_back (SSE)
    end
    S->>M: sign off
    M-->>B: final plan + confidence score (SSE)
```

## 8. Run it locally

```bash
cd hackathon1
cp .env.example .env          # add GEMINI_API_KEY (optional: offline engine runs without it)
npm install

npm run dev                   # web on http://localhost:5174, API on :8081 (proxied)
# or, production mode
npm run build && npm start    # http://localhost:8081
```

| Variable | Default | Notes |
|---|---|---|
| `GEMINI_API_KEY` | — | Enables live Gemini agents. Without it, the offline engine runs. |
| `GEMINI_MODEL` | `gemini-3.5-flash` | Any Gemini model available to your key |
| `PORT` | `8081` (`8080` in Docker) | Cloud Run / Railway set this automatically |

## 9. Deploy

The same Express app runs in two ways: as a long-running server (`server/index.ts`, used locally, in Docker and on Railway) and as a serverless function (`api/index.mjs`, bundled from `server/app.ts` by `npm run build:api`, used on Vercel).

**Railway** (uses `railway.json` and the `Dockerfile`)
1. Push this folder to GitHub, then Railway → *New Project* → *Deploy from GitHub repo* (or run `railway up` from this folder).
2. *Variables*: add `GEMINI_API_KEY` (and optionally `GEMINI_MODEL`). Railway sets `PORT` itself.
3. *Settings → Networking → Generate Domain*. The health check is `/api/health`.

**Vercel** (uses `vercel.json`)
1. Vercel → *Add New Project* → import the repo, or run `vercel` from this folder. Framework preset: **Other**. The build, output and function settings come from `vercel.json`.
2. *Settings → Environment Variables*: add `GEMINI_API_KEY` (and optionally `GEMINI_MODEL`), then redeploy.
3. The static React app is served from `client/dist`, and `/api/*` goes to one Node function that streams Server-Sent Events, with `maxDuration` set to 300 s because a live Gemini run takes 60–90 s.

**Google Cloud Run / any Docker host**
```bash
gcloud run deploy conclave --source . --allow-unauthenticated --set-env-vars GEMINI_API_KEY=YOUR_KEY
docker build -t conclave . && docker run -p 8080:8080 -e GEMINI_API_KEY=YOUR_KEY conclave
```

## 10. API reference

`POST /api/plan`
```json
{ "eventType": "college-fest", "eventName": "TechNova 2026", "date": "2026-12-30", "budget": 250000, "guests": 300,
  "currency": "INR", "venue": "outdoor", "durationHrs": 8, "startTime": "10:00",
  "city": "Kolkata", "vibe": "retro", "priorities": ["food", "stage"], "notes": "" }
```
The response is a `text/event-stream` with these events:
`meta · agent_status · log · blueprint · step_start · step_done · plan · round · issue_raised · sent_back · issue_resolved · score · final`

`GET /api/health` returns `{ "engine": "gemini" | "offline", "model": "…" }`

## 11. Two-minute demo script
1. Click the **College Tech Fest** template, then **Convene the agents**.
2. Watch **Mission Control**: Mastermind assigns 5 workstreams, Workhorse drafts, and the Devil's Advocate raises issues ("No contingency reserve", "Timing clash"). The cards fly back, get fixed, and the confidence gauge climbs.
3. On the dashboard, show **Overview** (issues caught and fixed), then **Schedule** (Gantt chart) and **Budget**.
4. In the **What-if simulator**, cut the budget by 30%. The checks fail live; click **Auto-fix** and they pass again.
5. In **Command the Conclave**, type *"guests now 400"*. The agents re-balance the budget and re-check everything, then show the changes as v2.
6. Tick a few **Checklist** items, open the **Risk register** (before → after), then export the **.ics** calendar.

## 12. Roadmap
- Real-time collaboration for organising committees
- Vendor marketplace quotes and expense tracking against the plan
- WhatsApp reminders for task owners
- Multi-day, multi-venue events

---
Built for **PromptWars × Syntax Squad**. Problem statement: *The Agent Trio (AI Event Planner)*.
