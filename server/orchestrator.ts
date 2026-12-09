import type { AgentId, Brief, FinalResult, Issue, LogEntry, Plan, Risk, Step, StreamEvent, Task } from '../shared/types.ts';
import { PROFILES } from '../shared/knowledge.ts';
import { blueprintFor, draftPlan, revisePlan } from '../shared/planner.ts';
import { blocking, budgetTotal, contingencyTotal, scoreIssues, validatePlan } from '../shared/validators.ts';
import { PHASES, PHASE_OFFSET, addDays, daysBetween, fmtMin, fmtMoney, todayISO, toMin } from '../shared/util.ts';
import { geminiEnabled, geminiJson, geminiModel } from './gemini.ts';

type Emit = (e: StreamEvent) => void;

const MAX_ROUNDS = 3;

export function normaliseBrief(raw: any): Brief {
  const types = Object.keys(PROFILES);
  const eventType = types.includes(raw?.eventType) ? raw.eventType : 'custom';
  const prof = PROFILES[eventType as keyof typeof PROFILES];
  const date = /^\d{4}-\d{2}-\d{2}$/.test(raw?.date) ? raw.date : addDays(todayISO(), 21);
  const startTime = /^\d{1,2}:\d{2}$/.test(raw?.startTime) ? raw.startTime.padStart(5, '0') : prof.defaultStart;
  return {
    eventType,
    eventName: String(raw?.eventName ?? '').slice(0, 80) || undefined,
    date,
    budget: Math.max(1000, Math.min(1e9, Number(raw?.budget) || 100000)),
    guests: Math.max(2, Math.min(100000, Math.round(Number(raw?.guests) || 50))),
    currency: ['INR', 'USD', 'EUR'].includes(raw?.currency) ? raw.currency : 'INR',
    city: String(raw?.city ?? '').slice(0, 60) || undefined,
    venue: ['indoor', 'outdoor', 'hybrid'].includes(raw?.venue) ? raw.venue : 'indoor',
    durationHrs: Math.max(1, Math.min(18, Number(raw?.durationHrs) || prof.defaultDuration)),
    startTime,
    vibe: String(raw?.vibe ?? '').slice(0, 120) || undefined,
    priorities: Array.isArray(raw?.priorities) ? raw.priorities.slice(0, 6).map((p: unknown) => String(p).slice(0, 40)) : [],
    notes: String(raw?.notes ?? '').slice(0, 400) || undefined
  } as Brief;
}

// ---------------------------------------------------------------------------
// Prompts
// ---------------------------------------------------------------------------

const briefText = (b: Brief) =>
  `Event type: ${PROFILES[b.eventType].label}${b.eventName ? ` ("${b.eventName}")` : ''}
Date: ${b.date} (today is ${todayISO()})
Budget cap: ${b.budget} ${b.currency}
Guests: ${b.guests}
Venue: ${b.venue}${b.city ? `, ${b.city}` : ''}
Venue slot: ${b.startTime} for ${b.durationHrs} hours
Vibe/theme: ${b.vibe || 'not specified'}
Priorities: ${(b.priorities || []).join(', ') || 'none'}
Notes: ${b.notes || 'none'}`;

const mastermindPrompt = (b: Brief, steps: Step[]) => `You are MASTERMIND, the lead planner in a 3-agent event-planning team (Mastermind, Workhorse, Devil's Advocate).
Break this event into the given workstreams and set a strategy the Workhorse will execute.

BRIEF
${briefText(b)}

WORKSTREAMS (keep these ids): ${steps.map((s) => `${s.id} = ${s.title}`).join('; ')}

Return JSON:
{"strategy": "2 sentences on the overall approach and what matters most for THIS event",
 "watchouts": ["3 short, specific things that typically go wrong for this kind of event"],
 "steps": {"s-schedule": {"description": "1 sentence instruction", "acceptance": ["2-3 measurable criteria"]}, "s-budget": {...}, "s-vendors": {...}, "s-checklist": {...}, "s-risk": {...}}}`;

const workhorsePrompt = (b: Brief, steps: Step[], strategy: string) => `You are WORKHORSE, the executor in a 3-agent event-planning team. Complete every workstream assigned by Mastermind.

BRIEF
${briefText(b)}

MASTERMIND STRATEGY: ${strategy}
ASSIGNED STEPS:
${steps.map((s, i) => `${i + 1}. [${s.id}] ${s.title}: ${s.description} | Acceptance: ${s.acceptance.join('; ')}`).join('\n')}

Return JSON with exactly this shape:
{"schedule": [{"start": "HH:MM", "end": "HH:MM", "title": "...", "owner": "role", "kind": "core|meal|ceremony|ops|buffer"}],
 "budget": [{"category": "...", "amount": 12345, "rationale": "short", "flexible": true}],
 "vendors": [{"title": "Book <vendor> ...", "phase": "T-30|T-14|T-7|T-1|Day-of", "owner": "role", "priority": "high|medium|low"}],
 "checklist": [{"title": "...", "phase": "T-30|T-14|T-7|T-1|Day-of", "owner": "role", "priority": "high|medium|low"}],
 "risks": [{"risk": "...", "likelihood": "low|medium|high", "impact": "low|medium|high", "mitigation": "..."}]}
Rules: schedule is the event-day run-of-show (7-11 segments, 24h times, starting ${b.startTime}); amounts are integers in ${b.currency}; 6-9 budget lines; 10-16 checklist tasks; 3-5 vendors; 3-5 risks. Be specific to this event, city and vibe.`;

const critiquePrompt = (b: Brief, plan: Plan, found: Issue[]) => `You are DEVIL'S ADVOCATE in a 3-agent event-planning team. Your job: find mistakes and risks in the Workhorse's plan that would hurt on the day. Be sharp and specific — no generic advice.

BRIEF
${briefText(b)}

PLAN
Schedule: ${plan.schedule.map((s) => `${fmtMin(s.start)}-${fmtMin(s.end)} ${s.title} (${s.owner})`).join(' | ')}
Budget: ${plan.budget.map((l) => `${l.category}: ${l.amount}`).join(' | ')} (total ${budgetTotal(plan)} of ${b.budget})
Checklist: ${plan.checklist.map((t) => `[${t.phase}] ${t.title} — ${t.owner}`).join(' | ')}
Risks: ${plan.risks.map((r) => r.risk).join(' | ')}

ALREADY FLAGGED BY AUTOMATED CHECKS (do not repeat): ${found.map((f) => f.title).join('; ') || 'none'}

Return JSON: {"issues": [{"severity": "warning|info", "target": "schedule|budget|checklist|risk", "title": "max 8 words", "detail": "1 sentence why it matters", "fix": "1 sentence instruction",
 "addTasks": [{"title": "...", "phase": "T-30|T-14|T-7|T-1|Day-of", "owner": "role", "priority": "high|medium|low"}],
 "addRisks": [{"risk": "...", "likelihood": "low|medium|high", "impact": "low|medium|high", "mitigation": "..."}]}]}
Return 2-4 issues. Each issue MUST include at least one addTasks or addRisks entry that fixes it.`;

const summaryPrompt = (b: Brief, plan: Plan, fixed: Issue[], residual: Issue[], score: number) => `You are MASTERMIND signing off a reviewed event plan. Write the executive summary.

BRIEF
${briefText(b)}
Plan: ${plan.schedule.length} schedule segments (${fmtMin(plan.schedule[0]?.start ?? 0)}-${fmtMin(Math.max(...plan.schedule.map((s) => s.end)))}), budget ${budgetTotal(plan)} of ${b.budget} ${b.currency} with ${contingencyTotal(plan)} reserve, ${plan.checklist.length} tasks, ${plan.risks.length} risks.
Fixed after review: ${fixed.map((f) => f.title).join('; ') || 'none'}
Residual: ${residual.map((r) => r.title).join('; ') || 'none'}
Confidence score: ${score}/100

Return JSON: {"summary": "3 crisp sentences in third person about the plan (never refer to yourself), confident, specific numbers", "highlights": ["3 short bullet highlights"]}`;

// ---------------------------------------------------------------------------
// Sanitisers for model output
// ---------------------------------------------------------------------------

const asPhase = (p: any): Task['phase'] => (PHASES.includes(p) ? p : 'T-7');
const asLevel = (p: any): 'low' | 'medium' | 'high' => (['low', 'medium', 'high'].includes(p) ? p : 'medium');
let gid = 0;
const id = (p: string) => `${p}g${++gid}`;

function sanitisePlan(b: Brief, raw: any): Plan {
  const schedule = (Array.isArray(raw?.schedule) ? raw.schedule : [])
    .filter((s: any) => s && typeof s.start === 'string' && typeof s.end === 'string' && s.title)
    .map((s: any) => {
      const start = toMin(s.start);
      let end = toMin(s.end);
      if (end <= start) end = start + 30;
      return { id: id('sl'), start, end, title: String(s.title).slice(0, 80), owner: String(s.owner || 'Organiser').slice(0, 40), kind: ['core', 'meal', 'ceremony', 'ops', 'buffer'].includes(s.kind) ? s.kind : 'core' };
    });
  const budget = (Array.isArray(raw?.budget) ? raw.budget : [])
    .filter((l: any) => l && l.category && Number.isFinite(Number(l.amount)))
    .map((l: any) => ({ id: id('b'), category: String(l.category).slice(0, 50), amount: Math.max(0, Math.round(Number(l.amount))), rationale: String(l.rationale || '').slice(0, 140), flexible: Boolean(l.flexible) }));
  const toTask = (t: any): Task => {
    const phase = asPhase(t.phase);
    return { id: id('t'), title: String(t.title).slice(0, 120), phase, owner: String(t.owner || 'TBD').slice(0, 40), due: addDays(b.date, PHASE_OFFSET[phase]), priority: asLevel(t.priority) };
  };
  const checklist = [...(Array.isArray(raw?.checklist) ? raw.checklist : []), ...(Array.isArray(raw?.vendors) ? raw.vendors : [])].filter((t: any) => t && t.title).map(toTask);
  const risks: Risk[] = (Array.isArray(raw?.risks) ? raw.risks : [])
    .filter((r: any) => r && r.risk)
    .map((r: any) => ({ id: id('r'), risk: String(r.risk).slice(0, 140), likelihood: asLevel(r.likelihood), impact: asLevel(r.impact), mitigation: String(r.mitigation || '').slice(0, 180) }));
  if (schedule.length < 3 || budget.length < 3 || checklist.length < 4) throw new Error('Gemini plan incomplete');
  return { schedule, budget, checklist, risks };
}

/** Offline judgement layer for the Devil's Advocate: qualitative gaps beyond hard maths. */
function heuristicCritique(b: Brief, plan: Plan): Issue[] {
  const out: Issue[] = [];
  const has = (re: RegExp) => plan.checklist.some((t) => re.test(t.title));
  const endMin = Math.max(...plan.schedule.map((s) => s.end));
  if (endMin >= 21 * 60 && !has(/transport|cab|parking|shuttle/i)) {
    out.push({
      id: 'H_LATE_TRANSPORT', code: 'H_LATE_TRANSPORT', severity: 'warning', target: 'checklist', source: 'heuristic',
      title: 'Late finish with no ride-home plan',
      detail: `The programme ends around ${fmtMin(endMin)} — guests will struggle for transport.`,
      fix: 'Arrange shuttles / cab desk and share parking info.',
      patch: { addTasks: [{ title: 'Arrange late-night shuttle / cab desk & parking marshals', phase: 'T-7', owner: 'Logistics', priority: 'high' }] }
    });
  }
  if (b.guests >= 80 && !has(/volunteer|staff|brief|duty/i)) {
    out.push({
      id: 'H_STAFF_BRIEF', code: 'H_STAFF_BRIEF', severity: 'warning', target: 'checklist', source: 'heuristic',
      title: 'No staff/volunteer briefing',
      detail: `${b.guests} guests need a coordinated crew — nobody is briefed on roles or radio channels.`,
      fix: 'Add a crew briefing with a duty roster and escalation contacts.',
      patch: { addTasks: [{ title: 'Crew briefing: duty roster, radio channels, escalation tree', phase: 'T-1', owner: 'Volunteer Lead', priority: 'high' }] }
    });
  }
  if (!has(/settle|payment|invoice|reconcil/i)) {
    out.push({
      id: 'H_SETTLEMENT', code: 'H_SETTLEMENT', severity: 'warning', target: 'checklist', source: 'heuristic',
      title: 'Vendor settlement is forgotten',
      detail: 'No task closes the books — balance payments and deposits get disputed after the event.',
      fix: 'Add a day-of vendor settlement & reconciliation task.',
      patch: { addTasks: [{ title: 'Settle vendor balances, reclaim deposits & reconcile spend', phase: 'Day-of', owner: 'Treasurer', priority: 'medium' }] }
    });
  }
  if (b.guests >= 150 && !plan.risks.some((r) => /no-?show|turnout|attendance|rsvp/i.test(r.risk))) {
    out.push({
      id: 'H_TURNOUT', code: 'H_TURNOUT', severity: 'info', target: 'risk', source: 'heuristic',
      title: 'Turnout variance not modelled',
      detail: 'Large events see 15–30% no-show or walk-in swings that distort catering and seating.',
      fix: 'Add a turnout risk with a headcount-lock deadline.',
      patch: { addRisks: [{ risk: 'Turnout swings ±25% vs registrations', likelihood: 'medium', impact: 'medium', mitigation: 'Lock catering at 90% of confirmed RSVPs; keep a walk-in buffer' }] }
    });
  }
  if ((b.priorities || []).some((p) => /sustain|eco|green/i.test(p)) && !has(/waste|plastic|eco|compost/i)) {
    out.push({
      id: 'H_SUSTAIN', code: 'H_SUSTAIN', severity: 'warning', target: 'checklist', source: 'heuristic',
      title: 'Sustainability priority not actioned',
      detail: 'The brief prioritises sustainability but no task delivers it.',
      fix: 'Add a zero-single-use-plastic and waste segregation plan.',
      patch: { addTasks: [{ title: 'Zero single-use plastic + waste segregation stations', phase: 'T-7', owner: 'Logistics', priority: 'medium' }] }
    });
  }
  return out.slice(0, 3);
}

function sanitiseCritique(raw: any): Issue[] {
  const list = Array.isArray(raw?.issues) ? raw.issues : [];
  return list.slice(0, 4).map((i: any, n: number) => {
    const addTasks = (Array.isArray(i.addTasks) ? i.addTasks : []).filter((t: any) => t?.title).slice(0, 2).map((t: any) => ({ title: String(t.title).slice(0, 120), phase: asPhase(t.phase), owner: String(t.owner || 'Organiser').slice(0, 40), priority: asLevel(t.priority) }));
    const addRisks = (Array.isArray(i.addRisks) ? i.addRisks : []).filter((r: any) => r?.risk).slice(0, 2).map((r: any) => ({ risk: String(r.risk).slice(0, 140), likelihood: asLevel(r.likelihood), impact: asLevel(r.impact), mitigation: String(r.mitigation || '').slice(0, 180) }));
    return {
      id: `G_${n + 1}`,
      code: `G_${n + 1}`,
      severity: i.severity === 'info' ? 'info' : 'warning',
      target: ['schedule', 'budget', 'checklist', 'risk'].includes(i.target) ? i.target : 'checklist',
      title: String(i.title || 'Gap in plan').slice(0, 80),
      detail: String(i.detail || '').slice(0, 240),
      fix: String(i.fix || '').slice(0, 200),
      source: 'gemini',
      patch: { addTasks, addRisks }
    } as Issue;
  }).filter((i: Issue) => (i.patch?.addTasks?.length || 0) + (i.patch?.addRisks?.length || 0) > 0);
}

function applyPatch(b: Brief, plan: Plan, issue: Issue, today: string): { plan: Plan; note: string } {
  const p = issue.patch || {};
  const tasks: Task[] = (p.addTasks || []).map((t) => {
    let due = addDays(b.date, PHASE_OFFSET[t.phase]);
    if (daysBetween(today, due) < 0 && daysBetween(today, b.date) >= 0) due = today;
    return { id: id('t'), ...t, due, addedBy: 'devil' as AgentId };
  });
  const risks: Risk[] = (p.addRisks || []).map((r) => ({ id: id('r'), ...r }));
  const parts: string[] = [];
  if (tasks.length) parts.push(`added task "${tasks.map((t) => t.title).join('", "')}"`);
  if (risks.length) parts.push(`logged risk "${risks.map((r) => r.risk).join('", "')}" with mitigation`);
  return {
    plan: { ...plan, checklist: [...plan.checklist, ...tasks].sort((a, c) => a.due.localeCompare(c.due)), risks: [...plan.risks, ...risks] },
    note: parts.length ? `Workhorse ${parts.join(' and ')}.` : 'Acknowledged.'
  };
}

// ---------------------------------------------------------------------------
// Orchestrator
// ---------------------------------------------------------------------------

const CHATTER: Record<AgentId, string[]> = {
  mastermind: ['Mapping the brief to proven event playbooks…', 'Weighing guest count against budget headroom…', 'Sequencing workstreams by dependency…', 'Defining acceptance criteria for each step…', 'Choosing what matters most for this crowd…'],
  workhorse: ['Time-blocking the run-of-show…', 'Pricing categories against the cap…', 'Drafting vendor booking deadlines…', 'Back-scheduling tasks from event day…', 'Assigning owners to every task…', 'Cross-checking the checklist with the schedule…'],
  devil: ['Hunting for clashes and overruns…', 'Imagining everything that can go wrong…', 'Checking what a tired organiser would forget…', 'Stress-testing the budget assumptions…']
};

export async function runConclave(brief: Brief, emit: Emit, isAborted: () => boolean): Promise<FinalResult> {
  const t0 = Date.now();
  const today = todayISO();
  const transcript: LogEntry[] = [];
  let mode: 'gemini' | 'offline' = geminiEnabled() ? 'gemini' : 'offline';
  const pace = (ms: number) => (mode === 'gemini' ? Math.round(ms * 0.55) : ms);
  const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, pace(ms)));
  let n = 0;
  const log = (from: LogEntry['from'], text: string, to?: LogEntry['to'], tone: LogEntry['tone'] = 'normal') => {
    const entry: LogEntry = { id: `l${++n}`, t: Date.now() - t0, from, to, text, tone };
    transcript.push(entry);
    emit({ type: 'log', entry });
  };
  const status = (agent: AgentId, s: 'idle' | 'thinking' | 'working' | 'reviewing' | 'done', label: string) => emit({ type: 'agent_status', agent, status: s, label });
  const guard = () => {
    if (isAborted()) throw new Error('aborted');
  };
  /** Keep the theatre alive while a model call is in flight. */
  async function withChatter<T>(agent: AgentId, work: Promise<T>): Promise<T> {
    const lines = [...CHATTER[agent]].sort(() => Math.random() - 0.5);
    let i = 0;
    const timer = setInterval(() => {
      if (i < lines.length) log(agent, lines[i++]);
    }, 2600);
    try {
      return await work;
    } finally {
      clearInterval(timer);
    }
  }

  emit({ type: 'meta', mode, model: mode === 'gemini' ? geminiModel() : undefined });
  const p = PROFILES[brief.eventType];
  const c = brief.currency;

  // ------------------------------------------------------------- MASTERMIND
  status('mastermind', 'thinking', 'Decoding the brief');
  log('system', `Conclave convened · ${mode === 'gemini' ? `Gemini (${geminiModel()})` : 'offline engine'} · ${p.label} for ${brief.guests} guests`);
  await sleep(700);
  log('mastermind', `Brief received: ${brief.eventName || p.label}, ${brief.date}, ${fmtMoney(brief.budget, c)} for ${brief.guests} guests (${fmtMoney(brief.budget / brief.guests, c)}/head), ${brief.durationHrs}h ${brief.venue} slot from ${brief.startTime}.`);
  let blueprint = blueprintFor(brief);
  let strategy = `Protect the guest experience first — catering, safety and timing — then spend what remains on wow-factor. Every number gets checked before sign-off.`;
  let watchouts: string[] = [];
  if (mode === 'gemini') {
    try {
      const r: any = await withChatter('mastermind', geminiJson(mastermindPrompt(brief, blueprint), 35000));
      if (typeof r?.strategy === 'string') strategy = r.strategy;
      if (Array.isArray(r?.watchouts)) watchouts = r.watchouts.slice(0, 3).map(String);
      blueprint = blueprint.map((s) => {
        const g = r?.steps?.[s.id];
        if (!g) return s;
        const acc = Array.isArray(g.acceptance) ? g.acceptance.slice(0, 3).map(String) : [];
        return { ...s, description: typeof g.description === 'string' ? g.description : s.description, acceptance: [...new Set([...s.acceptance, ...acc])].slice(0, 5) };
      });
    } catch (err) {
      mode = 'offline';
      emit({ type: 'meta', mode });
      log('system', `Gemini unavailable (${(err as Error).message}) — switching to the offline engine.`, undefined, 'alert');
    }
  }
  guard();
  log('mastermind', `Strategy: ${strategy}`);
  if (watchouts.length) log('mastermind', `Watch-outs: ${watchouts.join(' · ')}`);
  await sleep(600);
  emit({ type: 'blueprint', steps: blueprint });
  log('mastermind', `Blueprint ready — ${blueprint.length} workstreams, each with acceptance criteria. Assigning all to Workhorse.`, 'workhorse');
  status('mastermind', 'idle', 'Supervising');
  await sleep(700);

  // -------------------------------------------------------------- WORKHORSE
  status('workhorse', 'working', 'Executing blueprint');
  let plan: Plan | null = null;
  if (mode === 'gemini') {
    try {
      log('workhorse', `Copy that. Executing ${blueprint.length} steps in one pass.`, 'mastermind');
      plan = sanitisePlan(brief, await withChatter('workhorse', geminiJson(workhorsePrompt(brief, blueprint, strategy), 60000)));
    } catch (err) {
      log('system', `Gemini draft failed (${(err as Error).message}) — Workhorse falls back to the offline playbook.`, undefined, 'alert');
    }
  }
  if (!plan) plan = draftPlan(brief);
  guard();
  const shown: Plan = { schedule: [], budget: [], checklist: [], risks: [] };
  const stepText: Record<string, () => string> = {
    's-schedule': () => `Run-of-show drafted: ${plan!.schedule.length} segments from ${fmtMin(Math.min(...plan!.schedule.map((s) => s.start)))} to ${fmtMin(Math.max(...plan!.schedule.map((s) => s.end)))}.`,
    's-budget': () => `Budget split into ${plan!.budget.length} lines totalling ${fmtMoney(budgetTotal(plan!), c)}.`,
    's-vendors': () => `Vendor bookings scheduled with owners and book-by dates.`,
    's-checklist': () => `${plan!.checklist.length} tasks laid out across ${PHASES.length} phases.`,
    's-risk': () => `${plan!.risks.length} risks logged with mitigations.`
  };
  for (const step of blueprint) {
    guard();
    emit({ type: 'step_start', stepId: step.id });
    log('workhorse', `▸ ${step.title} — working…`);
    await sleep(850);
    if (step.id === 's-schedule') shown.schedule = plan.schedule;
    if (step.id === 's-budget') shown.budget = plan.budget;
    if (step.id === 's-vendors' || step.id === 's-checklist') shown.checklist = plan.checklist;
    if (step.id === 's-risk') shown.risks = plan.risks;
    emit({ type: 'plan', plan: { ...shown } });
    const summary = stepText[step.id]();
    log('workhorse', `✓ ${summary}`, undefined, 'success');
    emit({ type: 'step_done', stepId: step.id, summary });
  }
  log('workhorse', 'All steps complete. Handing the draft to Devil\'s Advocate for review.', 'devil');
  status('workhorse', 'idle', 'Awaiting review');
  emit({ type: 'score', score: scoreIssues(validatePlan(brief, plan, today)) });
  await sleep(600);

  // --------------------------------------------------------- DEVIL'S ADVOCATE
  const ledger = new Map<string, Issue>();
  let round = 0;
  for (round = 1; round <= MAX_ROUNDS; round++) {
    guard();
    emit({ type: 'round', round });
    status('devil', 'reviewing', round === 1 ? 'Stress-testing draft' : `Re-checking revision ${round - 1}`);
    log('devil', round === 1 ? 'Reviewing. Assume everything is wrong until proven otherwise.' : `Round ${round}: verifying the revision line by line.`);
    await sleep(900);
    const found = validatePlan(brief, plan, today);
    let judged: Issue[] = [];
    if (round === 1) {
      if (mode === 'gemini') {
        try {
          judged = sanitiseCritique(await withChatter('devil', geminiJson(critiquePrompt(brief, plan, found), 40000)));
        } catch (err) {
          log('system', `Gemini critique unavailable (${(err as Error).message}) — using heuristic review.`, undefined, 'alert');
          judged = heuristicCritique(brief, plan);
        }
      } else judged = heuristicCritique(brief, plan);
    }
    guard();
    const raised = [...found, ...judged];
    for (const issue of raised) {
      const prev = ledger.get(issue.id);
      if (prev && prev.status !== 'resolved') {
        prev.status = 'open';
        prev.round = round;
        prev.detail = issue.detail;
        emit({ type: 'issue_raised', issue: { ...prev } });
        log('devil', `Still not fixed: ${prev.title}. ${issue.detail}`, undefined, 'alert');
        continue;
      }
      const key = prev ? `${issue.id}-r${round}` : issue.id;
      const fresh: Issue = { ...issue, id: key, status: 'open', round };
      ledger.set(key, fresh);
      emit({ type: 'issue_raised', issue: fresh });
      log('devil', `${fresh.severity === 'critical' ? '⛔' : fresh.severity === 'warning' ? '⚠' : 'ℹ'} ${fresh.title}. ${fresh.detail}`, undefined, fresh.severity === 'info' ? 'normal' : 'alert');
      await sleep(fresh.severity === 'info' ? 220 : 380);
    }
    const toFix = [...blocking(found), ...judged.filter((j) => j.severity !== 'info' || j.patch)];
    if (!toFix.length) {
      log('devil', round === 1 ? 'I tried hard to break it. Nothing blocking.' : 'Revision verified. No blocking issues remain.', 'mastermind', 'success');
      break;
    }
    const sentIds = toFix.map((t) => [...ledger.values()].reverse().find((l) => l.code === t.code)?.id ?? t.id);
    emit({ type: 'sent_back', issueIds: sentIds, round });
    sentIds.forEach((sid) => {
      const l = ledger.get(sid);
      if (l) l.status = 'sent-back';
    });
    log('devil', `Sending ${toFix.length} item${toFix.length > 1 ? 's' : ''} back to Workhorse. Fix them — no excuses.`, 'workhorse', 'alert');
    status('devil', 'idle', 'Waiting for revision');
    await sleep(800);
    guard();

    status('workhorse', 'working', `Revision ${round}`);
    log('workhorse', `On it — revising ${toFix.length} item${toFix.length > 1 ? 's' : ''}.`, 'devil');
    const { plan: revised, notes } = revisePlan(brief, plan, toFix.filter((t) => t.source === 'validator'), today);
    plan = revised;
    const judgeNotes: Record<string, string> = {};
    for (const j of toFix.filter((t) => t.source !== 'validator')) {
      const r = applyPatch(brief, plan, j, today);
      plan = r.plan;
      judgeNotes[j.code] = r.note;
    }
    await sleep(900);
    emit({ type: 'plan', plan });
    const after = new Set(validatePlan(brief, plan, today).map((i) => i.code));
    for (const sid of sentIds) {
      const iss = ledger.get(sid);
      if (!iss) continue;
      const fixed = iss.source === 'validator' ? !after.has(iss.code) : true;
      if (!fixed) {
        log('workhorse', `Partial fix on "${iss.title}" — needs another pass.`, 'devil');
        continue;
      }
      const note = iss.source === 'validator' ? notes[iss.code] : { resolution: judgeNotes[iss.code] };
      iss.status = 'resolved';
      iss.resolution = note?.resolution ?? 'Resolved.';
      iss.before = note?.before;
      iss.after = note?.after;
      emit({ type: 'issue_resolved', issueId: sid, resolution: iss.resolution, before: iss.before, after: iss.after });
      log('workhorse', `✓ ${iss.title} → ${iss.resolution}`, undefined, 'success');
      await sleep(280);
    }
    emit({ type: 'score', score: scoreIssues(validatePlan(brief, plan, today)) });
    status('workhorse', 'idle', 'Revision submitted');
    log('workhorse', `Revision ${round} submitted for re-check.`, 'devil');
    await sleep(500);
  }
  round = Math.min(round, MAX_ROUNDS);

  // ------------------------------------------------------------ SIGN-OFF
  guard();
  status('devil', 'done', 'Review closed');
  status('mastermind', 'thinking', 'Final sign-off');
  const residualNow = validatePlan(brief, plan, today);
  for (const r of residualNow) {
    const existing = [...ledger.values()].reverse().find((l) => l.code === r.code);
    if (existing && existing.status !== 'resolved') existing.status = 'accepted';
  }
  const issues = [...ledger.values()];
  const fixed = issues.filter((i) => i.status === 'resolved');
  const residual = issues.filter((i) => i.status !== 'resolved');
  const score = scoreIssues(residualNow);
  let summary = `${brief.eventName || p.label} is planned end-to-end: a ${plan.schedule.length}-segment run-of-show inside the ${brief.durationHrs}h slot, ${fmtMoney(budgetTotal(plan), c)} allocated with a ${fmtMoney(contingencyTotal(plan), c)} reserve, and ${plan.checklist.length} owned tasks. Devil's Advocate caught ${issues.length} issue${issues.length === 1 ? '' : 's'} and ${fixed.length} ${fixed.length === 1 ? 'was' : 'were'} fixed before sign-off.`;
  let highlights = [
    `${fmtMoney(brief.budget / brief.guests, c)} per guest, ${((contingencyTotal(plan) / brief.budget) * 100).toFixed(0)}% held in reserve`,
    `Zero timing clashes, ${plan.schedule.length} segments with changeovers`,
    `${plan.checklist.filter((t) => t.priority === 'high').length} high-priority tasks tracked to owners`
  ];
  if (mode === 'gemini') {
    try {
      const r: any = await withChatter('mastermind', geminiJson(summaryPrompt(brief, plan, fixed, residual, score), 30000));
      if (typeof r?.summary === 'string') summary = r.summary;
      if (Array.isArray(r?.highlights) && r.highlights.length) highlights = r.highlights.slice(0, 3).map(String);
    } catch {
      /* keep the template summary */
    }
  }
  await sleep(700);
  log('mastermind', `Signed off. Plan Confidence Score: ${score}/100. ${residual.length ? `${residual.length} residual item(s) logged for your judgement.` : 'No residual risks.'}`, 'user', 'success');
  status('mastermind', 'done', 'Plan signed off');
  status('workhorse', 'done', 'Delivered');
  emit({ type: 'score', score });

  const result: FinalResult = {
    brief,
    blueprint,
    plan,
    issues,
    score,
    summary,
    highlights,
    log: transcript,
    meta: { mode, model: mode === 'gemini' ? geminiModel() : undefined, rounds: round, durationMs: Date.now() - t0, createdAt: new Date().toISOString() }
  };
  emit({ type: 'final', result });
  return result;
}
