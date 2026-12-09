import type { Brief, BudgetLine, Issue, Plan, Risk, ScheduleSlot, Step, Task } from './types.ts';
import { PROFILES, cateringMin, essentialsFor } from './knowledge.ts';
import { CATERING_RE, CONTINGENCY_RE, CONTINGENCY_TARGET, MIN_BUFFER, budgetTotal, cateringTotal, contingencyTotal } from './validators.ts';
import { PHASE_OFFSET, addDays, daysBetween, fmtMin, fmtMoney, todayISO, toMin } from './util.ts';

export const STEP_IDS = ['s-schedule', 's-budget', 's-vendors', 's-checklist', 's-risk'] as const;

export function blueprintFor(brief: Brief): Step[] {
  const p = PROFILES[brief.eventType];
  const hrs = brief.durationHrs;
  return [
    {
      id: 's-schedule',
      title: 'Run-of-show schedule',
      description: `Time-block a ${hrs}-hour ${p.label.toLowerCase()} starting ${brief.startTime}.`,
      assignee: 'workhorse',
      acceptance: ['No overlapping segments', `≥${MIN_BUFFER}-min changeovers`, `Fits inside ${hrs}h venue slot`]
    },
    {
      id: 's-budget',
      title: 'Budget allocation',
      description: `Split ${fmtMoney(brief.budget, brief.currency)} across categories for ${brief.guests} guests.`,
      assignee: 'workhorse',
      acceptance: ['Total ≤ budget cap', '5–10% contingency reserve', 'Catering meets per-guest floor']
    },
    {
      id: 's-vendors',
      title: 'Vendors & logistics',
      description: 'Identify vendors to book and lock their deadlines.',
      assignee: 'workhorse',
      acceptance: ['Every vendor has an owner', 'Book-by dates before the event']
    },
    {
      id: 's-checklist',
      title: 'Preparation checklist',
      description: 'Phase-wise tasks from T-30 to day-of, with owners & due dates.',
      assignee: 'workhorse',
      acceptance: ['No overdue tasks', 'Safety & essentials covered', 'Each task owned']
    },
    {
      id: 's-risk',
      title: 'Risk & contingency plan',
      description: 'Surface what could go wrong and how we absorb it.',
      assignee: 'workhorse',
      acceptance: ['Top risks have mitigations']
    }
  ];
}

const moneyStep = (budget: number): number => {
  if (budget >= 500000) return 5000;
  if (budget >= 100000) return 1000;
  if (budget >= 20000) return 500;
  if (budget >= 2000) return 50;
  return 10;
};

const dueFor = (brief: Brief, phase: Task['phase']): string => addDays(brief.date, PHASE_OFFSET[phase]);

let seq = 0;
const nid = (p: string) => `${p}${++seq}`;

/** The Workhorse's naive first draft (offline engine). Fast — and deliberately un-reviewed. */
export function draftSchedule(brief: Brief): ScheduleSlot[] {
  const p = PROFILES[brief.eventType];
  const start = toMin(brief.startTime);
  let cursor = start;
  return p.segments.map((s) => {
    const st = s.anchor !== undefined ? start + s.anchor : cursor;
    const slot: ScheduleSlot = { id: nid('sl'), start: st, end: st + s.mins, title: s.title, owner: s.owner, kind: s.kind ?? 'core', optional: s.optional };
    cursor = slot.end;
    return slot;
  });
}

export function draftBudget(brief: Brief): BudgetLine[] {
  const p = PROFILES[brief.eventType];
  const step = moneyStep(brief.budget);
  return p.budget.map((b) => ({
    id: nid('b'),
    category: b.category,
    amount: Math.ceil((brief.budget * b.pct) / 100 / step) * step,
    rationale: b.rationale,
    flexible: b.flexible
  }));
}

export function draftVendorTasks(brief: Brief): Task[] {
  const p = PROFILES[brief.eventType];
  const vendorCats = p.budget.filter((b) => !b.flexible).slice(0, 3);
  const tasks: Task[] = vendorCats.map((b) => ({
    id: nid('t'),
    title: `Book ${b.category.toLowerCase()} vendor & pay advance`,
    phase: 'T-14',
    owner: 'Procurement',
    due: dueFor(brief, 'T-14'),
    priority: 'high'
  }));
  tasks.push({ id: nid('t'), title: 'Collect 3 competing quotes per vendor category', phase: 'T-30', owner: 'TBD', due: dueFor(brief, 'T-30'), priority: 'medium' });
  return tasks;
}

export function draftChecklist(brief: Brief): Task[] {
  const p = PROFILES[brief.eventType];
  return p.tasks.map((t) => ({ id: nid('t'), ...t, due: dueFor(brief, t.phase) }));
}

export function draftRisks(brief: Brief): Risk[] {
  const p = PROFILES[brief.eventType];
  const risks: Risk[] = p.risks.map((r) => ({ id: nid('r'), ...r }));
  if (brief.venue !== 'indoor') risks.push({ id: nid('r'), risk: 'Rain or heat disrupts outdoor areas', likelihood: 'medium', impact: 'high', mitigation: 'Reserve covered backup zone; hydration stations' });
  if (brief.guests >= 300) risks.push({ id: nid('r'), risk: 'Crowd surge at entry & exits', likelihood: 'medium', impact: 'high', mitigation: 'Staggered entry slots, marked one-way exits' });
  return risks;
}

export function draftPlan(brief: Brief): Plan {
  return {
    schedule: draftSchedule(brief),
    budget: draftBudget(brief),
    checklist: [...draftChecklist(brief), ...draftVendorTasks(brief)],
    risks: draftRisks(brief)
  };
}

// ---------------------------------------------------------------------------
// Revision engine — the Workhorse's precise, issue-targeted fixes.
// ---------------------------------------------------------------------------

export interface FixNote {
  resolution: string;
  before?: string;
  after?: string;
}

const describeSchedule = (slots: ScheduleSlot[]): string => {
  if (!slots.length) return 'empty';
  const s = [...slots].sort((a, b) => a.start - b.start);
  let clashes = 0;
  for (let i = 1; i < s.length; i++) if (s[i].start < s[i - 1].end) clashes++;
  return `${s.length} segments · ${fmtMin(s[0].start)}–${fmtMin(Math.max(...s.map((x) => x.end)))} · ${clashes} clash${clashes === 1 ? '' : 'es'}`;
};

export function rebuildSchedule(brief: Brief, slots: ScheduleSlot[]): { slots: ScheduleSlot[]; cut: string[] } {
  const start = toMin(brief.startTime);
  const available = brief.durationHrs * 60;
  let items = [...slots].filter((s) => s.kind !== 'buffer').sort((a, b) => a.start - b.start || a.end - b.end);
  const cut: string[] = [];
  const need = (list: ScheduleSlot[], buf: number) => list.reduce((s, x) => s + (x.end - x.start), 0) + buf * Math.max(0, list.length - 1);

  // 1. Drop optional segments (latest first) while over the slot.
  while (need(items, MIN_BUFFER) > available) {
    const idx = [...items].reverse().findIndex((s) => s.optional);
    if (idx === -1) break;
    const real = items.length - 1 - idx;
    cut.push(items[real].title);
    items = items.filter((_, i) => i !== real);
  }
  const buffer = MIN_BUFFER;
  // 2. Compress flexible (core) segments proportionally.
  if (need(items, buffer) > available) {
    const fixedMins = items.filter((s) => s.kind === 'ceremony' || s.kind === 'meal').reduce((a, s) => a + (s.end - s.start), 0);
    const flexMins = items.filter((s) => !(s.kind === 'ceremony' || s.kind === 'meal')).reduce((a, s) => a + (s.end - s.start), 0);
    const room = available - buffer * Math.max(0, items.length - 1) - fixedMins;
    const factor = flexMins > 0 ? Math.max(0.3, room / flexMins) : 1;
    items = items.map((s) => {
      if (s.kind === 'ceremony' || s.kind === 'meal') return s;
      const d = Math.max(15, Math.floor(((s.end - s.start) * factor) / 5) * 5);
      return { ...s, end: s.start + d };
    });
  }
  // 3. Last resort: compress every segment (buffers stay intact).
  if (need(items, buffer) > available) {
    const total = items.reduce((a, s) => a + (s.end - s.start), 0);
    const factor = (available - buffer * (items.length - 1)) / total;
    items = items.map((s) => ({ ...s, end: s.start + Math.max(10, Math.floor(((s.end - s.start) * factor) / 5) * 5) }));
  }
  let cursor = start;
  const out = items.map((s) => {
    const d = s.end - s.start;
    const slot = { ...s, start: cursor, end: cursor + d };
    cursor = slot.end + buffer;
    return slot;
  });
  return { slots: out, cut };
}

export function rebalanceBudget(brief: Brief, lines: BudgetLine[], opts: { contingency: boolean; catering: boolean }): BudgetLine[] {
  const step = moneyStep(brief.budget);
  let out = lines.map((l) => ({ ...l }));
  const isCat = (l: BudgetLine) => CATERING_RE.test(l.category) && !/cake/i.test(l.category);
  const isCont = (l: BudgetLine) => CONTINGENCY_RE.test(l.category);

  let contAmt = out.filter(isCont).reduce((s, l) => s + l.amount, 0);
  if (opts.contingency || contAmt < brief.budget * 0.05) contAmt = Math.max(contAmt, Math.round(brief.budget * CONTINGENCY_TARGET));
  out = out.filter((l) => !isCont(l));

  const minCat = cateringMin(brief.eventType, brief.currency) * brief.guests;
  let catLines = out.filter(isCat);
  let catAmt = catLines.reduce((s, l) => s + l.amount, 0);
  if (opts.catering && catAmt < minCat) {
    const target = Math.ceil((minCat * 1.04) / step) * step;
    if (!catLines.length) {
      out.push({ id: nid('b'), category: 'Catering', amount: 0, rationale: 'Meals & refreshments' });
      catLines = out.filter(isCat);
    }
    const ratio = catAmt > 0 ? target / catAmt : 0;
    out = out.map((l) => (isCat(l) ? { ...l, amount: catAmt > 0 ? Math.round(l.amount * ratio) : target, rationale: `${l.rationale.replace(/ ·.*$/, '')} · ≥${fmtMoney(cateringMin(brief.eventType, brief.currency), brief.currency)}/guest` } : l));
    catAmt = target;
  }

  // Fit everything else in what's left; flexible lines absorb cuts first.
  const others = out.filter((l) => !isCat(l));
  let room = brief.budget - contAmt - catAmt;
  if (room < 0) {
    // Budget can't cover the per-guest floor — cap catering, keep a minimum reserve.
    contAmt = Math.round(brief.budget * 0.05);
    catAmt = Math.round(brief.budget * 0.62);
    out = out.map((l) => (isCat(l) ? { ...l, amount: Math.round(catAmt / Math.max(1, catLines.length)) } : l));
    room = brief.budget - contAmt - catAmt;
  }
  const flex = others.filter((l) => l.flexible);
  const fixed = others.filter((l) => !l.flexible);
  const flexSum = flex.reduce((s, l) => s + l.amount, 0);
  const fixedSum = fixed.reduce((s, l) => s + l.amount, 0);
  let fFlex = 1;
  let fFixed = 1;
  if (flexSum + fixedSum > room) {
    const overBy = flexSum + fixedSum - room;
    if (overBy <= flexSum * 0.6) fFlex = (flexSum - overBy) / Math.max(1, flexSum);
    else {
      fFlex = 0.4;
      fFixed = (room - flexSum * 0.4) / Math.max(1, fixedSum);
    }
  }
  out = out.map((l) => {
    if (isCat(l)) return l;
    const f = l.flexible ? fFlex : fFixed;
    return { ...l, amount: Math.max(0, Math.floor((l.amount * f) / step) * step) };
  });
  const used = out.reduce((s, l) => s + l.amount, 0);
  const reserve = Math.max(contAmt, brief.budget - used);
  out.push({ id: nid('b'), category: 'Contingency reserve', amount: Math.max(0, Math.min(reserve, brief.budget - used)), rationale: 'Held back for surprises: overtime, price hikes, damages' });
  return out;
}

export function revisePlan(brief: Brief, plan: Plan, issues: Issue[], today: string = todayISO()): { plan: Plan; notes: Record<string, FixNote> } {
  const notes: Record<string, FixNote> = {};
  const has = (code: string) => issues.some((i) => i.code === code);
  let next: Plan = { schedule: [...plan.schedule], budget: [...plan.budget], checklist: [...plan.checklist], risks: [...plan.risks] };

  // ---- Schedule ----
  if (has('SCHEDULE_CLASH') || has('SCHEDULE_NO_BUFFER') || has('SCHEDULE_OVERFLOW') || has('SCHEDULE_EARLY')) {
    const before = describeSchedule(next.schedule);
    const { slots, cut } = rebuildSchedule(brief, next.schedule);
    next.schedule = slots;
    const after = describeSchedule(slots);
    const cutTxt = cut.length ? ` Moved optional "${cut.join('", "')}" off the main programme.` : '';
    for (const code of ['SCHEDULE_CLASH', 'SCHEDULE_NO_BUFFER', 'SCHEDULE_OVERFLOW', 'SCHEDULE_EARLY']) {
      if (has(code)) notes[code] = { resolution: `Re-sequenced the run-of-show with ${MIN_BUFFER}-min changeovers inside the venue slot.${cutTxt}`, before, after };
    }
  }

  // ---- Budget ----
  if (has('BUDGET_OVERRUN') || has('NO_CONTINGENCY') || has('CATERING_LOW')) {
    const c = brief.currency;
    const bTotal = budgetTotal(next);
    const bCont = contingencyTotal(next);
    const bCat = cateringTotal(next);
    next.budget = rebalanceBudget(brief, next.budget, { contingency: has('NO_CONTINGENCY'), catering: has('CATERING_LOW') });
    const aTotal = budgetTotal(next);
    const aCont = contingencyTotal(next);
    const aCat = cateringTotal(next);
    if (has('BUDGET_OVERRUN')) notes.BUDGET_OVERRUN = { resolution: 'Trimmed flexible categories first, then fixed ones, until the plan fits the cap.', before: `Total ${fmtMoney(bTotal, c)}`, after: `Total ${fmtMoney(aTotal, c)} of ${fmtMoney(brief.budget, c)}` };
    if (has('NO_CONTINGENCY')) notes.NO_CONTINGENCY = { resolution: 'Carved out a dedicated contingency reserve line.', before: `Reserve ${fmtMoney(bCont, c)}`, after: `Reserve ${fmtMoney(aCont, c)} (${((aCont / brief.budget) * 100).toFixed(1)}%)` };
    if (has('CATERING_LOW')) notes.CATERING_LOW = { resolution: 'Raised catering to the per-guest floor, funded from discretionary lines.', before: `${fmtMoney(bCat / brief.guests, c)}/guest`, after: `${fmtMoney(aCat / brief.guests, c)}/guest` };
  }

  // ---- Checklist ----
  if (has('TASKS_OVERDUE')) {
    const lead = Math.max(0, daysBetween(today, brief.date));
    const overdue = next.checklist.filter((t) => !t.done && daysBetween(today, t.due) < 0);
    const ids = new Set(overdue.map((t) => t.id));
    const span = Math.max(0, lead - 1);
    let k = 0;
    next.checklist = next.checklist.map((t) => {
      if (!ids.has(t.id)) return t;
      const offset = overdue.length > 1 ? Math.floor((k++ * span) / (overdue.length - 1 || 1) / 2) : 0;
      return { ...t, due: addDays(today, Math.min(offset, span)), priority: 'high' as const };
    });
    notes.TASKS_OVERDUE = { resolution: `Compressed ${overdue.length} task(s) into the remaining ${lead}-day runway and escalated them to high priority.`, before: `${overdue.length} overdue`, after: '0 overdue' };
  }
  if (has('MISSING_ESSENTIALS')) {
    const missing = essentialsFor(brief.eventType, brief.venue, brief.guests).filter((e) => !next.checklist.some((t) => e.pattern.test(t.title)));
    const added: Task[] = missing.map((e) => {
      let due = dueFor(brief, e.task.phase);
      if (daysBetween(today, due) < 0) due = daysBetween(today, brief.date) >= 0 ? today : due;
      return { id: nid('t'), ...e.task, due, addedBy: 'devil' };
    });
    next.checklist = [...next.checklist, ...added];
    notes.MISSING_ESSENTIALS = { resolution: `Added ${added.length} owner-assigned task(s): ${added.map((a) => a.title).join('; ')}.`, before: `${missing.length} gaps`, after: 'All essentials covered' };
  }
  if (has('TASKS_UNOWNED')) {
    let n = 0;
    next.checklist = next.checklist.map((t) => (!t.owner || /^tbd$/i.test(t.owner.trim()) ? (n++, { ...t, owner: /quote|vendor|book/i.test(t.title) ? 'Procurement' : 'Organiser' }) : t));
    notes.TASKS_UNOWNED = { resolution: `Assigned ${n} orphan task(s) to accountable roles.`, before: `${n} unowned`, after: '0 unowned' };
  }

  next.checklist.sort((a, b) => a.due.localeCompare(b.due));
  return { plan: next, notes };
}

/** What-if: scale an existing plan to a new budget / headcount (client-side). */
export function scalePlan(brief: Brief, plan: Plan, budget: number, guests: number): Plan {
  const ratio = budget / Math.max(1, brief.budget);
  const gRatio = guests / Math.max(1, brief.guests);
  return {
    ...plan,
    budget: plan.budget.map((l) => {
      const isCat = CATERING_RE.test(l.category) && !/cake/i.test(l.category);
      return { ...l, amount: Math.round(isCat ? (l.amount * gRatio) : l.amount * ratio) };
    })
  };
}
