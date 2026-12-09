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
5. [Prompt engineering](#5-prompt-engineering)
6. [Feature tour](#6-feature-tour)
7. [Tech stack](#7-tech-stack)
8. [Architecture](#8-architecture)
9. [Run it locally](#9-run-it-locally)
10. [Deploy](#10-deploy)
11. [API reference](#11-api-reference)
12. [Two-minute demo script](#12-two-minute-demo-script)
13. [Roadmap](#13-roadmap)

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
    D[🔥 Devil's Advocate<br/>13 coded checks<br/>+ Gemini critique] -->|critical / warning issues<br/>sent back| W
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

## 5. Prompt engineering

CONCLAVE makes **about four Gemini calls per plan**, one for each moment where the team needs judgement. Each agent has its **own prompt with a single job**, and the code around every call enforces structure, so a model mistake can't reach the plan.

```mermaid
flowchart LR
    B[briefText: one shared<br/>brief block] --> P1[Mastermind<br/>blueprint prompt]
    B --> P2[Workhorse<br/>execution prompt]
    B --> P3[Devil's Advocate<br/>critique prompt]
    B --> P4[Mastermind<br/>sign-off prompt]
    P1 & P2 & P3 & P4 --> G[(Gemini<br/>Interactions API)]
    G --> J[JSON-only contract<br/>fence strip + tolerant parse]
    J --> SAN[Sanitisers<br/>clamp enums · bounds · ids]
    SAN --> V[13 coded checks<br/>verify everything]
```

### 5.1 One shared brief block
Every prompt starts from the same `briefText()` block, so all four agents reason over identical facts. It includes **today's date**, so the model can reason about lead times and overdue tasks:
```text
Event type: College Fest ("TechNova 2026")
Date: 2026-12-30 (today is 2026-12-09)
Budget cap: 250000 INR
Guests: 300
Venue: outdoor, Kolkata
Venue slot: 10:00 for 8 hours
Vibe/theme: retro · Priorities: food, stage · Notes: none
```

### 5.2 Mastermind: blueprint prompt (`server/orchestrator.ts`)
```text
You are MASTERMIND, the lead planner in a 3-agent event-planning team
(Mastermind, Workhorse, Devil's Advocate).
Break this event into the given workstreams and set a strategy the Workhorse will execute.

BRIEF …
WORKSTREAMS (keep these ids): s-schedule = Run-of-show schedule; s-budget = …

Return JSON:
{"strategy": "2 sentences on the overall approach and what matters most for THIS event",
 "watchouts": ["3 short, specific things that typically go wrong for this kind of event"],
 "steps": {"s-schedule": {"description": "1 sentence instruction",
                          "acceptance": ["2-3 measurable criteria"]}, …}}
```
**Why it's written this way.** The *workstream ids are fixed by code* and the model only fills in strategy and acceptance criteria. That keeps the orchestration predictable while the reasoning stays specific to the event. "Measurable criteria" means each criterion can later be shown as pass/fail on the dashboard.

### 5.3 Workhorse: execution prompt
```text
You are WORKHORSE, the executor in a 3-agent event-planning team.
Complete every workstream assigned by Mastermind.

BRIEF …
MASTERMIND STRATEGY: <strategy from 5.2>
ASSIGNED STEPS:
1. [s-schedule] Run-of-show schedule: <description> | Acceptance: <criteria>
…
Return JSON with exactly this shape:
{"schedule": [{"start": "HH:MM", "end": "HH:MM", "title": "...", "owner": "role",
               "kind": "core|meal|ceremony|ops|buffer"}],
 "budget":   [{"category": "...", "amount": 12345, "rationale": "short", "flexible": true}],
 "vendors":  [{"title": "Book <vendor> ...", "phase": "T-30|T-14|T-7|T-1|Day-of", ...}],
 "checklist":[{"title": "...", "phase": "...", "owner": "role", "priority": "high|medium|low"}],
 "risks":    [{"risk": "...", "likelihood": "...", "impact": "...", "mitigation": "..."}]}
Rules: 7-11 segments, 24h times, starting 10:00; amounts are integers in INR;
6-9 budget lines; 10-16 checklist tasks; 3-5 vendors; 3-5 risks.
Be specific to this event, city and vibe.
```
**Why.** The Mastermind's output is fed straight into this prompt, so the hand-off between agents is real. Allowed values are spelled out (`T-30|T-14|…`) and counts are bounded, so the response always fits the UI and the checks. Writing amounts as integers avoids "₹1.2L"-style strings.

### 5.4 Devil's Advocate: critique prompt
```text
You are DEVIL'S ADVOCATE in a 3-agent event-planning team. Your job: find mistakes and
risks in the Workhorse's plan that would hurt on the day. Be sharp and specific —
no generic advice.

BRIEF …
PLAN
Schedule: 10:00-10:30 Registration (Volunteers) | 10:40-12:00 Inauguration … 
Budget: Catering: 78000 | Sound, light & AV: 43000 | … (total 250000 of 250000)
Checklist: [T-30] Police NOC — Lead | …
Risks: …

ALREADY FLAGGED BY AUTOMATED CHECKS (do not repeat): No contingency reserve; 1 timing clash…

Return JSON: {"issues": [{"severity": "warning|info", "target": "schedule|budget|checklist|risk",
  "title": "max 8 words", "detail": "1 sentence why it matters", "fix": "1 sentence instruction",
  "addTasks": [...], "addRisks": [...]}]}
Return 2-4 issues. Each issue MUST include at least one addTasks or addRisks entry that fixes it.
```
**Why.** This is the core of the design:
- **Division of labour.** The coded checks run first and their findings are passed in as *"do not repeat"*, so the model spends its effort on judgement calls (weather, culture, crowd flow) instead of arithmetic.
- **Severity is capped.** The model can only raise `warning` or `info`. `critical` is reserved for coded checks, so a wrong guess from the model can never block a plan.
- **Every critique must come with a fix.** Each issue must carry `addTasks`/`addRisks`, so the Workhorse can apply it directly.
- **Compact plan format.** The plan is summarised one line per item instead of raw JSON, which keeps the prompt short and fast.

### 5.5 Mastermind: sign-off prompt
```text
You are MASTERMIND signing off a reviewed event plan. Write the executive summary.
BRIEF …
Plan: 8 schedule segments (10:00-18:00), budget 250000 of 250000 INR with 22000 reserve, 24 tasks, 5 risks.
Fixed after review: … · Residual: … · Confidence score: 93/100
Return JSON: {"summary": "3 crisp sentences in third person about the plan (never refer to yourself),
 confident, specific numbers", "highlights": ["3 short bullet highlights"]}
```
**Why.** The **confidence score is calculated by code** and passed in; the model narrates it but never invents it. "Specific numbers" and "third person" keep the summary factual and ready to present.

### 5.6 What the code does around every call
| Technique | Where | What it prevents |
|---|---|---|
| Suffix: *"Respond with ONLY a single valid JSON object. No markdown, no commentary."* | `server/gemini.ts` | Chatty answers that can't be parsed |
| Strip ``` fences + tolerant JSON parse | `server/gemini.ts` | Markdown-wrapped output breaking the run |
| Per-call timeouts (30–60 s) + one retry | `server/gemini.ts` | A stalled request freezing the run |
| Sanitisers (`asPhase`, `asLevel`, bounds, fresh ids) | `server/orchestrator.ts` | Values outside the allowed lists, or missing ids |
| Every model output goes through the 13 coded checks | `shared/validators.ts` | Model mistakes (overspend, clashes) slipping through |
| Fallback to the offline engine on any failure | `server/orchestrator.ts` | A failed demo |
| "Chatter" log lines streamed while a call is running | `server/orchestrator.ts` | A frozen-looking screen during 10–20 s calls |

**Command the Conclave** (changing the plan by chat) uses a rule-based parser rather than a model call, so changing the plan never uses up API quota. Every change still goes back through the same Devil's Advocate checks.

## 6. Feature tour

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

## 7. Tech stack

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

## 8. Architecture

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

## 9. Run it locally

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

## 10. Deploy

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

## 11. API reference

`POST /api/plan`
```json
{ "eventType": "college-fest", "eventName": "TechNova 2026", "date": "2026-12-30", "budget": 250000, "guests": 300,
  "currency": "INR", "venue": "outdoor", "durationHrs": 8, "startTime": "10:00",
  "city": "Kolkata", "vibe": "retro", "priorities": ["food", "stage"], "notes": "" }
```
The response is a `text/event-stream` with these events:
`meta · agent_status · log · blueprint · step_start · step_done · plan · round · issue_raised · sent_back · issue_resolved · score · final`

`GET /api/health` returns `{ "engine": "gemini" | "offline", "model": "…" }`

## 12. Two-minute demo script
1. Click the **College Tech Fest** template, then **Convene the agents**.
2. Watch **Mission Control**: Mastermind assigns 5 workstreams, Workhorse drafts, and the Devil's Advocate raises issues ("No contingency reserve", "Timing clash"). The cards fly back, get fixed, and the confidence gauge climbs.
3. On the dashboard, show **Overview** (issues caught and fixed), then **Schedule** (Gantt chart) and **Budget**.
4. In the **What-if simulator**, cut the budget by 30%. The checks fail live; click **Auto-fix** and they pass again.
5. In **Command the Conclave**, type *"guests now 400"*. The agents re-balance the budget and re-check everything, then show the changes as v2.
6. Tick a few **Checklist** items, open the **Risk register** (before → after), then export the **.ics** calendar.

## 13. Roadmap
- Real-time collaboration for organising committees
- Vendor marketplace quotes and expense tracking against the plan
- WhatsApp reminders for task owners
- Multi-day, multi-venue events

---
Built for **PromptWars × Syntax Squad**. Problem statement: *The Agent Trio (AI Event Planner)*.
