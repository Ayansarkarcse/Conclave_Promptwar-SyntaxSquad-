import type { Brief, Issue, Plan } from './types.ts';
import { cateringMin, essentialsFor } from './knowledge.ts';
import { daysBetween, fmtMin, fmtMoney, todayISO, toMin } from './util.ts';

export const CATERING_RE = /cater|food|meal|dinner|lunch|beverage/i;
export const CONTINGENCY_RE = /contingen|reserve|emergency fund|buffer fund/i;

export const MIN_BUFFER = 10;
export const CONTINGENCY_TARGET = 0.08;
export const CONTINGENCY_MIN = 0.05;

export const budgetTotal = (plan: Plan): number => plan.budget.reduce((s, l) => s + (Number(l.amount) || 0), 0);

export const cateringTotal = (plan: Plan): number =>
  plan.budget.filter((l) => CATERING_RE.test(l.category) && !/cake/i.test(l.category)).reduce((s, l) => s + l.amount, 0);

export const contingencyTotal = (plan: Plan): number =>
  plan.budget.filter((l) => CONTINGENCY_RE.test(l.category)).reduce((s, l) => s + l.amount, 0);

/**
 * Deterministic Devil's Advocate checks. Issue ids are stable per problem so
 * the orchestrator can tell when a revision actually fixed something.
 */
export function validatePlan(brief: Brief, plan: Plan, today: string = todayISO()): Issue[] {
  const issues: Issue[] = [];
  const c = brief.currency;
  const total = budgetTotal(plan);

  // ---------- Timeline ----------
  const lead = daysBetween(today, brief.date);
  if (lead < 0) {
    issues.push({
      id: 'DATE_PAST',
      code: 'DATE_PAST',
      severity: 'critical',
      target: 'timeline',
      title: 'Event date is in the past',
      detail: `The brief says ${brief.date}, which is ${Math.abs(lead)} day(s) ago.`,
      fix: 'Pick a future date and re-run the plan.',
      source: 'validator',
      requiresHuman: true
    });
  }

  // ---------- Budget ----------
  if (total > brief.budget) {
    issues.push({
      id: 'BUDGET_OVERRUN',
      code: 'BUDGET_OVERRUN',
      severity: 'critical',
      target: 'budget',
      title: 'Budget overspent',
      detail: `Line items add up to ${fmtMoney(total, c)} against a cap of ${fmtMoney(brief.budget, c)} — over by ${fmtMoney(total - brief.budget, c)}.`,
      fix: 'Trim flexible categories proportionally until the total fits the cap.',
      source: 'validator'
    });
  }

  const cont = contingencyTotal(plan);
  if (cont < brief.budget * CONTINGENCY_MIN) {
    issues.push({
      id: 'NO_CONTINGENCY',
      code: 'NO_CONTINGENCY',
      severity: cont === 0 ? 'critical' : 'warning',
      target: 'budget',
      title: cont === 0 ? 'No contingency reserve' : 'Contingency reserve too thin',
      detail: `Reserve is ${fmtMoney(cont, c)} (${((cont / Math.max(1, brief.budget)) * 100).toFixed(1)}%). Events routinely see 5–10% surprise costs.`,
      fix: `Hold back ~${Math.round(CONTINGENCY_TARGET * 100)}% (${fmtMoney(brief.budget * CONTINGENCY_TARGET, c)}) as a contingency reserve.`,
      source: 'validator'
    });
  }

  const minPer = cateringMin(brief.eventType, c);
  const cater = cateringTotal(plan);
  if (brief.guests > 0 && cater / brief.guests < minPer) {
    issues.push({
      id: 'CATERING_LOW',
      code: 'CATERING_LOW',
      severity: 'warning',
      target: 'budget',
      title: 'Catering under-funded per guest',
      detail: `Catering is ${fmtMoney(cater / brief.guests, c)} per guest for ${brief.guests} guests — below the realistic floor of ${fmtMoney(minPer, c)}.`,
      fix: `Raise catering to at least ${fmtMoney(minPer * brief.guests, c)} by trimming discretionary categories.`,
      source: 'validator'
    });
  }

  if (total > 0) {
    const top = [...plan.budget].sort((a, b) => b.amount - a.amount)[0];
    if (top && top.amount / brief.budget > 0.55) {
      issues.push({
        id: 'BUDGET_CONCENTRATION',
        code: 'BUDGET_CONCENTRATION',
        severity: 'info',
        target: 'budget',
        title: `${top.category} dominates the budget`,
        detail: `${Math.round((top.amount / brief.budget) * 100)}% of spend sits in a single category — a single vendor slip hurts.`,
        fix: 'Negotiate a staged payment or split vendors.',
        source: 'validator'
      });
    }
  }

  // ---------- Schedule ----------
  const slots = [...plan.schedule].sort((a, b) => a.start - b.start);
  const dayStart = toMin(brief.startTime);
  const dayEnd = dayStart + brief.durationHrs * 60;
  const clashes: string[] = [];
  let tight = 0;
  const gaps: string[] = [];
  for (let i = 1; i < slots.length; i++) {
    const prev = slots[i - 1];
    const cur = slots[i];
    if (cur.start < prev.end) clashes.push(`"${prev.title}" (${fmtMin(prev.start)}–${fmtMin(prev.end)}) ↔ "${cur.title}" (${fmtMin(cur.start)}–${fmtMin(cur.end)})`);
    else if (cur.start - prev.end < MIN_BUFFER && prev.kind !== 'buffer' && cur.kind !== 'buffer') tight++;
    else if (cur.start - prev.end > 45) gaps.push(`${fmtMin(prev.end)}–${fmtMin(cur.start)}`);
  }
  if (clashes.length) {
    issues.push({
      id: 'SCHEDULE_CLASH',
      code: 'SCHEDULE_CLASH',
      severity: 'critical',
      target: 'schedule',
      title: `${clashes.length} timing clash${clashes.length > 1 ? 'es' : ''} in run-of-show`,
      detail: clashes.slice(0, 3).join('; '),
      fix: 'Re-sequence segments so nothing overlaps on the main stage.',
      source: 'validator'
    });
  }
  const transitions = Math.max(1, slots.length - 1);
  if (tight / transitions > 0.5) {
    issues.push({
      id: 'SCHEDULE_NO_BUFFER',
      code: 'SCHEDULE_NO_BUFFER',
      severity: 'warning',
      target: 'schedule',
      title: 'Back-to-back segments with no changeover time',
      detail: `${tight} of ${transitions} transitions have under ${MIN_BUFFER} minutes of buffer. Real events run late.`,
      fix: `Insert ≥${MIN_BUFFER}-minute changeover buffers between segments.`,
      source: 'validator'
    });
  }
  const lastEnd = slots.length ? Math.max(...slots.map((s) => s.end)) : dayStart;
  if (lastEnd > dayEnd) {
    issues.push({
      id: 'SCHEDULE_OVERFLOW',
      code: 'SCHEDULE_OVERFLOW',
      severity: 'critical',
      target: 'schedule',
      title: 'Run-of-show overruns the venue slot',
      detail: `Last segment ends ${fmtMin(lastEnd)} but the venue is booked ${fmtMin(dayStart)}–${fmtMin(dayEnd)} (${lastEnd - dayEnd} min over).`,
      fix: 'Compress flexible segments or cut optional ones to fit the booking.',
      source: 'validator'
    });
  }
  if (slots.length && slots[0].start < dayStart) {
    issues.push({
      id: 'SCHEDULE_EARLY',
      code: 'SCHEDULE_EARLY',
      severity: 'warning',
      target: 'schedule',
      title: 'Schedule starts before the venue opens',
      detail: `First segment at ${fmtMin(slots[0].start)}, venue opens ${fmtMin(dayStart)}.`,
      fix: 'Shift the opening segment to the booked start.',
      source: 'validator'
    });
  }
  if (gaps.length) {
    issues.push({
      id: 'SCHEDULE_DEAD_AIR',
      code: 'SCHEDULE_DEAD_AIR',
      severity: 'info',
      target: 'schedule',
      title: 'Dead air in the programme',
      detail: `Unprogrammed gaps: ${gaps.join(', ')}.`,
      fix: 'Fill with ambient music, networking or a sponsor slot.',
      source: 'validator'
    });
  }

  // ---------- Checklist ----------
  if (lead >= 0) {
    const overdue = plan.checklist.filter((t) => !t.done && daysBetween(today, t.due) < 0);
    if (overdue.length) {
      issues.push({
        id: 'TASKS_OVERDUE',
        code: 'TASKS_OVERDUE',
        severity: 'warning',
        target: 'checklist',
        title: `${overdue.length} task${overdue.length > 1 ? 's are' : ' is'} already overdue`,
        detail: `Event is ${lead} day(s) away, so deadlines like "${overdue[0].title}" (${overdue[0].due}) have passed.`,
        fix: 'Compress the timeline: re-date overdue tasks into the remaining runway and escalate priority.',
        source: 'validator'
      });
    }
  }
  const missing = essentialsFor(brief.eventType, brief.venue, brief.guests).filter((e) => !plan.checklist.some((t) => e.pattern.test(t.title)));
  if (missing.length) {
    issues.push({
      id: 'MISSING_ESSENTIALS',
      code: 'MISSING_ESSENTIALS',
      severity: 'warning',
      target: 'checklist',
      title: `${missing.length} essential item${missing.length > 1 ? 's' : ''} forgotten`,
      detail: `No task covers: ${missing.map((m) => m.key.replace(/-/g, ' ')).join(', ')}.`,
      fix: 'Add owner-assigned tasks for each missing essential.',
      source: 'validator'
    });
  }
  const unowned = plan.checklist.filter((t) => !t.owner || /^tbd$/i.test(t.owner.trim()));
  if (unowned.length) {
    issues.push({
      id: 'TASKS_UNOWNED',
      code: 'TASKS_UNOWNED',
      severity: 'warning',
      target: 'checklist',
      title: 'Tasks without an owner',
      detail: `${unowned.length} task(s) have no accountable owner.`,
      fix: 'Assign every task to a named role.',
      source: 'validator'
    });
  }

  return issues;
}

export const blocking = (issues: Issue[]): Issue[] => issues.filter((i) => !i.requiresHuman && (i.severity === 'critical' || i.severity === 'warning'));

export function scoreIssues(issues: Issue[]): number {
  let s = 98;
  for (const i of issues) {
    if (i.severity === 'critical') s -= i.requiresHuman ? 30 : 22;
    else if (i.severity === 'warning') s -= 9;
    else s -= 3;
  }
  return Math.max(8, Math.min(99, s));
}
