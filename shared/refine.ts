import type { Brief, FinalResult, Issue, Phase, Plan, ScheduleSlot, Task, Venue } from './types.ts';
import { revisePlan } from './planner.ts';
import { CATERING_RE, CONTINGENCY_RE, MIN_BUFFER, blocking, budgetTotal, scoreIssues, validatePlan } from './validators.ts';
import { PHASES, PHASE_OFFSET, addDays, daysBetween, fmtMin, fmtMoney, todayISO } from './util.ts';

/** A structured change the Mastermind derives from a natural-language command. */
export type Edit =
  | { op: 'budget_scale'; target: string; pct: number }
  | { op: 'budget_set'; target: string; amount: number }
  | { op: 'total_budget'; amount: number }
  | { op: 'guests'; value: number }
  | { op: 'add_item'; title: string; amount?: number; slotMins?: number }
  | { op: 'add_task'; title: string; phase?: Phase; owner?: string }
  | { op: 'remove'; target: string }
  | { op: 'move_slot'; target: string; to: number }
  | { op: 'shift_slot'; target: string; by: number }
  | { op: 'venue'; value: Venue }
  | { op: 'start_time'; value: number }
  | { op: 'duration'; hrs: number }
  | { op: 'date'; value: string };

export interface RefineOutcome {
  result: FinalResult;
  understood: string[];
  changes: string[];
  fixes: { title: string; resolution: string; before?: string; after?: string }[];
  residual: string[];
  scoreBefore: number;
}

// ---------------------------------------------------------------------------
// Offline command parser
// ---------------------------------------------------------------------------

const SYN: Record<string, string[]> = {
  food: ['cater', 'food', 'meal', 'lunch', 'dinner', 'refresh', 'snack'],
  catering: ['cater', 'food', 'meal'],
  music: ['dj', 'music', 'sound', 'band', 'entertain'],
  dj: ['dj', 'music', 'entertain'],
  av: ['sound', 'av', 'light'],
  sound: ['sound', 'av', 'audio'],
  lights: ['light', 'av'],
  decor: ['decor', 'decoration', 'flor', 'branding'],
  decoration: ['decor'],
  flowers: ['flor', 'decor', 'flower'],
  photo: ['photo', 'video', 'camera'],
  photography: ['photo', 'video'],
  security: ['security', 'bouncer', 'safety'],
  venue: ['venue', 'hall', 'infrastructure'],
  marketing: ['marketing', 'promo', 'social', 'merch'],
  prizes: ['prize', 'award', 'trophy'],
  reserve: ['contingen', 'reserve'],
  contingency: ['contingen', 'reserve'],
  cake: ['cake'],
  transport: ['transport', 'logistic', 'shuttle'],
  speakers: ['speaker', 'talent', 'artist', 'guest'],
  artists: ['artist', 'entertain', 'performer']
};
const STOP = new Set(['the', 'a', 'an', 'our', 'my', 'to', 'by', 'of', 'for', 'and', 'budget', 'line', 'cost', 'costs', 'spend', 'segment', 'slot', 'session', 'please', 'it', 'all']);

const tokens = (s: string): string[] =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9\s&]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 1 && !STOP.has(t));

function matchScore(query: string, text: string): number {
  const hay = text.toLowerCase();
  let score = 0;
  for (const t of tokens(query)) {
    const alts = [t, ...(SYN[t] || []), t.length > 4 ? t.slice(0, 4) : t];
    if (alts.some((a) => hay.includes(a))) score += 1;
  }
  return score;
}

export function bestMatch<T>(query: string, list: T[], text: (x: T) => string): T | undefined {
  let best: T | undefined;
  let bestScore = 0;
  for (const x of list) {
    const s = matchScore(query, text(x));
    if (s > bestScore) {
      best = x;
      bestScore = s;
    }
  }
  return best;
}

export function parseMoney(raw: string): number | null {
  const m = raw.toLowerCase().replace(/,/g, '').match(/([\d.]+)\s*(k|thousand|l|lakh|lakhs|lac|cr|crore|m|mn|million)?\b/);
  if (!m) return null;
  let n = parseFloat(m[1]);
  if (!Number.isFinite(n)) return null;
  const u = m[2] || '';
  if (u === 'k' || u === 'thousand') n *= 1e3;
  else if (/^(l|lakh|lakhs|lac)$/.test(u)) n *= 1e5;
  else if (/^(cr|crore)$/.test(u)) n *= 1e7;
  else if (/^(m|mn|million)$/.test(u)) n *= 1e6;
  return Math.round(n);
}

export function parseClock(h: string, m?: string, ap?: string): number | null {
  let hh = parseInt(h, 10);
  const mm = m ? parseInt(m, 10) : 0;
  if (!Number.isFinite(hh) || hh > 24 || mm > 59) return null;
  const a = (ap || '').toLowerCase().replace(/\./g, '');
  if (a === 'pm' && hh < 12) hh += 12;
  if (a === 'am' && hh === 12) hh = 0;
  if (!a && hh >= 1 && hh <= 7) hh += 12; // "move dinner to 8" → evening
  return hh * 60 + mm;
}

const MONEY = '(?:₹|rs\\.?|inr|\\$|usd|€|eur)?\\s*([\\d.,]+\\s*(?:k|thousand|l|lakh|lakhs|lac|cr|crore|m|mn|million)?)';
const CLOCK = '(\\d{1,2})(?:[:.](\\d{2}))?\\s*(am|pm|a\\.m\\.|p\\.m\\.)?';
const SCHEDULE_WORDS = /(session|talk|keynote|performance|show|game|dance|band|ceremony|speech|quiz|award|workshop|panel|screening|toast|cake cutting|open mic|networking)/i;

/** Turn a sentence into structured edits — deterministic, no model needed. */
export function parseCommand(command: string): Edit[] {
  const parts = command
    .split(/\s*(?:;|\n|,\s*(?:and\s+)?then\s+|\s+and\s+then\s+|\s+also\s+|,\s+and\s+|\s+and\s+(?=(?:cut|reduce|increase|raise|move|shift|push|add|remove|drop|make|set|change|guests?|budget|start|extend|delay)\b))\s*/i)
    .map((p) => p.trim())
    .filter(Boolean);
  const edits: Edit[] = [];
  for (const raw of parts) {
    const s = raw.replace(/\s+/g, ' ').trim();
    let m: RegExpMatchArray | null;

    // guests
    if ((m = s.match(/(?:guests?|headcount|attendees|people|pax)\s*(?:count)?\s*(?:now|to|=|:|is|are|becomes?|of)?\s*(\d[\d,]*)/i)) || (m = s.match(/(\d[\d,]*)\s*(?:guests?|people|attendees|pax)\b/i))) {
      edits.push({ op: 'guests', value: parseInt(m[1].replace(/,/g, ''), 10) });
      continue;
    }
    // percentage change on a category or the whole budget
    if ((m = s.match(/(cut|reduce|lower|decrease|trim|slash|increase|raise|boost|bump|up)\s+(?:the\s+)?(.+?)\s+(?:budget\s+)?by\s+(\d+(?:\.\d+)?)\s*%/i))) {
      const sign = /cut|reduce|lower|decrease|trim|slash/i.test(m[1]) ? -1 : 1;
      const target = m[2].trim();
      if (/^(?:total|overall|whole|entire)?\s*budget$/i.test(target) || /^(?:total|overall)$/i.test(target)) edits.push({ op: 'total_budget', amount: NaN, ...{ pct: sign * parseFloat(m[3]) } } as Edit);
      else edits.push({ op: 'budget_scale', target, pct: sign * parseFloat(m[3]) });
      continue;
    }
    // total budget set
    if ((m = s.match(new RegExp(`(?:total\\s+|overall\\s+)?budget\\s*(?:is|to|=|:|now|becomes?|of)?\\s*(?:now\\s+)?${MONEY}`, 'i'))) && !/\b(for|on)\b/i.test(s.split(/budget/i)[0])) {
      const amt = parseMoney(m[1]);
      if (amt && amt >= 1000) {
        edits.push({ op: 'total_budget', amount: amt });
        continue;
      }
    }
    // category set: "set decor to 20k", "make catering 1.2L", "spend 15k on decor"
    if ((m = s.match(new RegExp(`(?:set|make|change|allocate|give)\\s+(?:the\\s+)?(.+?)\\s+(?:budget\\s+)?(?:to|=|at|as)\\s+${MONEY}`, 'i')))) {
      const amt = parseMoney(m[2]);
      if (amt !== null && !/start|time|dinner at|lunch at/i.test(m[1])) {
        edits.push({ op: 'budget_set', target: m[1].trim(), amount: amt });
        continue;
      }
    }
    if ((m = s.match(new RegExp(`(?:spend|allocate|put)\\s+${MONEY}\\s+(?:on|for|to)\\s+(.+)`, 'i')))) {
      const amt = parseMoney(m[1]);
      if (amt !== null) {
        edits.push({ op: 'budget_set', target: m[2].trim(), amount: amt });
        continue;
      }
    }
    // venue
    if ((m = s.match(/\b(outdoor|outdoors|indoor|indoors|hybrid|open[- ]air)\b/i)) && /make|move|switch|change|go|shift|venue|take|it|hold/i.test(s)) {
      const v = m[1].toLowerCase();
      edits.push({ op: 'venue', value: v.startsWith('out') || v.startsWith('open') ? 'outdoor' : v.startsWith('in') ? 'indoor' : 'hybrid' });
      continue;
    }
    // start time of the whole event
    if ((m = s.match(new RegExp(`(?:start|begin|kick ?off|open)(?:s|ing)?\\s+(?:the\\s+)?(?:event|day|programme|program|everything)?\\s*(?:at|from|by)\\s+${CLOCK}`, 'i')))) {
      const t = parseClock(m[1], m[2], m[3]);
      if (t !== null) {
        edits.push({ op: 'start_time', value: /am|a\.m/i.test(m[3] || '') || t >= 6 * 60 ? t : t });
        continue;
      }
    }
    // duration
    if ((m = s.match(/(?:extend|make|change|set)\s+(?:the\s+)?(?:event|day|venue slot|slot|duration)?\s*(?:to|by)?\s*(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hours?)\b/i))) {
      const n = parseFloat(m[1]);
      edits.push({ op: 'duration', hrs: /\bby\b/i.test(s) ? NaN : n, ...(/\bby\b/i.test(s) ? { by: n } : {}) } as Edit);
      continue;
    }
    // date
    if ((m = s.match(/(?:date|day|move\s+(?:the\s+)?event|postpone|prepone|reschedule\s+(?:the\s+)?event)\s*(?:to|on)?\s*(\d{4}-\d{2}-\d{2})/i))) {
      edits.push({ op: 'date', value: m[1] });
      continue;
    }
    // shift a slot by N minutes
    if ((m = s.match(/(?:push|delay|shift|move|bring|pull)\s+(?:the\s+)?(.+?)\s+(?:back\s+|forward\s+|later\s+|earlier\s+)?by\s+(\d+)\s*(min|mins|minutes|h|hr|hrs|hours?)\s*(earlier|later|forward|back)?/i))) {
      const n = parseInt(m[2], 10) * (/^h/i.test(m[3]) ? 60 : 1);
      const earlier = /earlier|forward|bring|pull/i.test(s) && !/later|delay|push/i.test(s);
      edits.push({ op: 'shift_slot', target: m[1], by: earlier ? -n : n });
      continue;
    }
    // move a slot to a time
    if ((m = s.match(new RegExp(`(?:move|shift|reschedule|put|have|set|start)\\s+(?:the\\s+)?(.+?)\\s+(?:to|at|for)\\s+${CLOCK}`, 'i')))) {
      const t = parseClock(m[2], m[3], m[4]);
      if (t !== null) {
        edits.push({ op: 'move_slot', target: m[1], to: t });
        continue;
      }
    }
    // remove
    if ((m = s.match(/(?:remove|drop|cancel|delete|skip|scrap|cut out|get rid of|no)\s+(?:the\s+)?(.+)/i))) {
      edits.push({ op: 'remove', target: m[1].replace(/\b(segment|line|item|task)\b/gi, '').trim() });
      continue;
    }
    // add an item / task
    if ((m = s.match(new RegExp(`(?:add|include|book|get|hire|arrange|need)\\s+(?:a|an|the|some)?\\s*(.+?)(?:\\s+(?:for|worth|at|costing|of)\\s+${MONEY})?$`, 'i')))) {
      const title = m[1].replace(/\s+(?:to|in)\s+the\s+(?:plan|schedule|budget|list|checklist)$/i, '').trim();
      const amt = m[2] ? parseMoney(m[2]) : null;
      if (/^(task|reminder|todo|to-do)\b/i.test(title) || /\b(remind|follow up|call|email|confirm|send)\b/i.test(title)) edits.push({ op: 'add_task', title: title.replace(/^(task|reminder|todo|to-do)\s*(?:to|:)?\s*/i, '') });
      else edits.push({ op: 'add_item', title, amount: amt ?? undefined, slotMins: SCHEDULE_WORDS.test(title) ? 30 : undefined });
      continue;
    }
  }
  return edits;
}

// ---------------------------------------------------------------------------
// Sanitise model-proposed edits
// ---------------------------------------------------------------------------

export function sanitiseEdits(raw: any): Edit[] {
  const list: any[] = Array.isArray(raw?.edits) ? raw.edits : [];
  const out: Edit[] = [];
  const num = (v: any) => (Number.isFinite(Number(v)) ? Number(v) : NaN);
  const str = (v: any) => String(v ?? '').slice(0, 80);
  const hhmm = (v: any): number => {
    const m = String(v ?? '').match(/^(\d{1,2}):(\d{2})/);
    return m ? parseInt(m[1], 10) * 60 + parseInt(m[2], 10) : NaN;
  };
  for (const e of list.slice(0, 6)) {
    switch (e?.op) {
      case 'budget_scale':
        if (e.target && Number.isFinite(num(e.pct))) out.push({ op: 'budget_scale', target: str(e.target), pct: num(e.pct) });
        break;
      case 'budget_set':
        if (e.target && num(e.amount) >= 0) out.push({ op: 'budget_set', target: str(e.target), amount: Math.round(num(e.amount)) });
        break;
      case 'total_budget':
        if (num(e.amount) >= 1000) out.push({ op: 'total_budget', amount: Math.round(num(e.amount)) });
        break;
      case 'guests':
        if (num(e.value) >= 2) out.push({ op: 'guests', value: Math.round(num(e.value)) });
        break;
      case 'add_item':
        if (e.title) out.push({ op: 'add_item', title: str(e.title), amount: num(e.amount) > 0 ? Math.round(num(e.amount)) : undefined, slotMins: num(e.slotMins) > 0 ? Math.min(240, Math.round(num(e.slotMins))) : undefined });
        break;
      case 'add_task':
        if (e.title) out.push({ op: 'add_task', title: str(e.title), phase: PHASES.includes(e.phase) ? e.phase : undefined, owner: e.owner ? str(e.owner) : undefined });
        break;
      case 'remove':
        if (e.target) out.push({ op: 'remove', target: str(e.target) });
        break;
      case 'move_slot':
        if (e.target && Number.isFinite(hhmm(e.to))) out.push({ op: 'move_slot', target: str(e.target), to: hhmm(e.to) });
        break;
      case 'shift_slot':
        if (e.target && Number.isFinite(num(e.by))) out.push({ op: 'shift_slot', target: str(e.target), by: Math.round(num(e.by)) });
        break;
      case 'venue':
        if (['indoor', 'outdoor', 'hybrid'].includes(e.value)) out.push({ op: 'venue', value: e.value });
        break;
      case 'start_time':
        if (Number.isFinite(hhmm(e.value))) out.push({ op: 'start_time', value: hhmm(e.value) });
        break;
      case 'duration':
        if (num(e.hrs) >= 1 && num(e.hrs) <= 18) out.push({ op: 'duration', hrs: num(e.hrs) });
        break;
      case 'date':
        if (/^\d{4}-\d{2}-\d{2}$/.test(String(e.value))) out.push({ op: 'date', value: String(e.value) });
        break;
    }
  }
  return out;
}

export const EDIT_SCHEMA_HINT = `Allowed ops (JSON objects in "edits"):
{"op":"budget_scale","target":"<budget category words>","pct":-20}
{"op":"budget_set","target":"<category>","amount":15000}
{"op":"total_budget","amount":300000}
{"op":"guests","value":400}
{"op":"add_item","title":"Photo booth","amount":8000,"slotMins":30}   (slotMins only if it needs programme time)
{"op":"add_task","title":"Confirm chief guest arrival","phase":"T-7|T-14|T-30|T-1|Day-of","owner":"role"}
{"op":"remove","target":"<segment / budget line / task words>"}
{"op":"move_slot","target":"<segment words>","to":"20:00"}
{"op":"shift_slot","target":"<segment words>","by":30}
{"op":"venue","value":"indoor|outdoor|hybrid"}
{"op":"start_time","value":"10:00"}
{"op":"duration","hrs":6}
{"op":"date","value":"YYYY-MM-DD"}`;

// ---------------------------------------------------------------------------
// Apply edits (Workhorse) then re-verify (Devil's Advocate)
// ---------------------------------------------------------------------------

let rid = 0;
const nid = (p: string) => `${p}-x${Date.now().toString(36)}${(++rid).toString(36)}`;

function cascade(slots: ScheduleSlot[], fixed: ScheduleSlot): ScheduleSlot[] {
  const placed: ScheduleSlot[] = [fixed];
  const others = slots.filter((s) => s.id !== fixed.id).sort((a, b) => a.start - b.start);
  for (const s of others) {
    const d = s.end - s.start;
    let st = s.start;
    for (let guard = 0; guard < 40; guard++) {
      const hit = placed.find((p) => st < p.end + MIN_BUFFER && st + d + MIN_BUFFER > p.start);
      if (!hit) break;
      st = hit.end + MIN_BUFFER;
    }
    placed.push({ ...s, start: st, end: st + d });
  }
  return placed.sort((a, b) => a.start - b.start);
}

export function applyEdits(brief: Brief, plan: Plan, edits: Edit[], today = todayISO()): { brief: Brief; plan: Plan; changes: string[]; skipped: string[] } {
  let b: Brief = { ...brief };
  let p: Plan = { schedule: [...plan.schedule], budget: plan.budget.map((l) => ({ ...l })), checklist: [...plan.checklist], risks: [...plan.risks] };
  const c = () => b.currency;
  const changes: string[] = [];
  const skipped: string[] = [];
  const isCat = (cat: string) => CATERING_RE.test(cat) && !/cake/i.test(cat);
  const isCont = (cat: string) => CONTINGENCY_RE.test(cat);

  const settleReserve = () => {
    // Any unallocated money flows to the contingency reserve so nothing is lost.
    const total = budgetTotal(p);
    const free = b.budget - total;
    if (free > 0) {
      const res = p.budget.find((l) => isCont(l.category));
      if (res) res.amount += free;
      else p.budget.push({ id: nid('b'), category: 'Contingency reserve', amount: free, rationale: 'Held back for surprises' });
      changes.push(`Freed ${fmtMoney(free, c())} → contingency reserve`);
    }
  };

  for (const e of edits) {
    switch (e.op) {
      case 'budget_scale': {
        const line = bestMatch(e.target, p.budget, (l) => `${l.category} ${l.rationale}`);
        if (!line) {
          skipped.push(`No budget line matches "${e.target}"`);
          break;
        }
        const before = line.amount;
        line.amount = Math.max(0, Math.round((before * (1 + e.pct / 100)) / 100) * 100);
        line.flexible = false;
        changes.push(`${line.category} ${fmtMoney(before, c())} → ${fmtMoney(line.amount, c())}`);
        if (line.amount < before) settleReserve();
        break;
      }
      case 'budget_set': {
        const line = bestMatch(e.target, p.budget, (l) => `${l.category} ${l.rationale}`);
        if (!line) {
          p.budget.push({ id: nid('b'), category: e.target.replace(/^\w/, (x) => x.toUpperCase()), amount: e.amount, rationale: 'Added on request', flexible: false });
          changes.push(`New line ${e.target}: ${fmtMoney(e.amount, c())}`);
          break;
        }
        const before = line.amount;
        line.amount = e.amount;
        line.flexible = false;
        changes.push(`${line.category} ${fmtMoney(before, c())} → ${fmtMoney(e.amount, c())}`);
        if (e.amount < before) settleReserve();
        break;
      }
      case 'total_budget': {
        const pct = (e as any).pct as number | undefined;
        const amount = Number.isFinite(e.amount) ? e.amount : Math.round(b.budget * (1 + (pct || 0) / 100));
        const before = b.budget;
        b = { ...b, budget: amount };
        changes.push(`Total budget ${fmtMoney(before, c())} → ${fmtMoney(amount, c())}`);
        if (amount > before) settleReserve();
        break;
      }
      case 'guests': {
        const before = b.guests;
        const ratio = e.value / Math.max(1, before);
        p.budget = p.budget.map((l) => (isCat(l.category) ? { ...l, amount: Math.round((l.amount * ratio) / 100) * 100 } : l));
        b = { ...b, guests: e.value };
        changes.push(`Guests ${before} → ${e.value} (catering scaled ×${ratio.toFixed(2)})`);
        break;
      }
      case 'add_item': {
        const title = e.title.replace(/^\w/, (x) => x.toUpperCase());
        const amount = e.amount ?? Math.max(1000, Math.round((b.budget * 0.03) / 500) * 500);
        p.budget.push({ id: nid('b'), category: title, amount, rationale: 'Added on request', flexible: false });
        const due = addDays(b.date, PHASE_OFFSET['T-14']);
        p.checklist.push({ id: nid('t'), title: `Book & confirm ${title.toLowerCase()}`, phase: 'T-14', owner: 'Procurement', due: daysBetween(today, due) < 0 ? today : due, priority: 'medium' });
        changes.push(`Added ${title}: ${fmtMoney(amount, c())} + booking task`);
        if (e.slotMins) {
          const sorted = [...p.schedule].sort((a, z) => a.start - z.start);
          const anchor = sorted[Math.max(0, sorted.length - 2)];
          const start = anchor ? anchor.end + MIN_BUFFER : 0;
          const slot: ScheduleSlot = { id: nid('sl'), start, end: start + e.slotMins, title, owner: 'Stage Manager', kind: 'core' };
          p.schedule = cascade([...p.schedule, slot], slot);
          changes.push(`Programmed "${title}" at ${fmtMin(start)} (${e.slotMins} min)`);
        }
        break;
      }
      case 'add_task': {
        const phase = e.phase ?? 'T-7';
        const due = addDays(b.date, PHASE_OFFSET[phase]);
        const t: Task = { id: nid('t'), title: e.title.replace(/^\w/, (x) => x.toUpperCase()), phase, owner: e.owner || 'Organiser', due: daysBetween(today, due) < 0 ? today : due, priority: 'medium' };
        p.checklist.push(t);
        changes.push(`New task: ${t.title} (${phase}, ${t.owner})`);
        break;
      }
      case 'remove': {
        const slot = bestMatch(e.target, p.schedule, (s) => s.title);
        const line = bestMatch(e.target, p.budget, (l) => l.category);
        const task = bestMatch(e.target, p.checklist, (t) => t.title);
        let hit = false;
        if (slot) {
          p.schedule = p.schedule.filter((s) => s.id !== slot.id);
          changes.push(`Removed segment "${slot.title}" (${fmtMin(slot.start)}–${fmtMin(slot.end)})`);
          hit = true;
        }
        if (line && !isCont(line.category)) {
          p.budget = p.budget.filter((l) => l.id !== line.id);
          changes.push(`Removed ${line.category} (${fmtMoney(line.amount, c())})`);
          settleReserve();
          hit = true;
        }
        if (!hit && task) {
          p.checklist = p.checklist.filter((t) => t.id !== task.id);
          changes.push(`Removed task "${task.title}"`);
          hit = true;
        }
        if (!hit) skipped.push(`Nothing matches "${e.target}"`);
        break;
      }
      case 'move_slot':
      case 'shift_slot': {
        const slot = bestMatch(e.target, p.schedule, (s) => `${s.title} ${s.kind ?? ''}`);
        if (!slot) {
          skipped.push(`No segment matches "${e.target}"`);
          break;
        }
        const d = slot.end - slot.start;
        const start = e.op === 'move_slot' ? e.to : slot.start + e.by;
        const moved = { ...slot, start, end: start + d };
        p.schedule = cascade(p.schedule, moved);
        changes.push(`${slot.title} ${fmtMin(slot.start)} → ${fmtMin(start)}`);
        break;
      }
      case 'venue': {
        if (b.venue === e.value) break;
        changes.push(`Venue ${b.venue} → ${e.value}`);
        b = { ...b, venue: e.value };
        break;
      }
      case 'start_time': {
        const before = b.startTime;
        const delta = e.value - (parseInt(before.slice(0, 2), 10) * 60 + parseInt(before.slice(3, 5), 10));
        b = { ...b, startTime: fmtMin(e.value) };
        p.schedule = p.schedule.map((s) => ({ ...s, start: s.start + delta, end: s.end + delta }));
        changes.push(`Event start ${before} → ${fmtMin(e.value)} (programme shifted ${delta >= 0 ? '+' : ''}${delta} min)`);
        break;
      }
      case 'duration': {
        const by = (e as any).by as number | undefined;
        const hrs = Number.isFinite(e.hrs) ? e.hrs : b.durationHrs + (by || 0);
        changes.push(`Venue slot ${b.durationHrs}h → ${hrs}h`);
        b = { ...b, durationHrs: Math.max(1, Math.min(18, hrs)) };
        break;
      }
      case 'date': {
        const delta = daysBetween(b.date, e.value);
        changes.push(`Event date ${b.date} → ${e.value}`);
        b = { ...b, date: e.value };
        p.checklist = p.checklist.map((t) => ({ ...t, due: addDays(t.due, delta) }));
        break;
      }
    }
  }
  return { brief: b, plan: p, changes, skipped };
}

/** Full refine cycle: apply edits, then Devil's Advocate verifies and Workhorse auto-fixes (≤3 rounds). */
export function refineResult(r: FinalResult, edits: Edit[], command: string, today = todayISO()): RefineOutcome {
  const scoreBefore = r.score;
  const applied = applyEdits(r.brief, r.plan, edits, today);
  let { brief, plan } = applied;
  const fixes: RefineOutcome['fixes'] = [];
  const newIssues: Issue[] = [];
  for (let round = 1; round <= 3; round++) {
    const found = validatePlan(brief, plan, today);
    const toFix = blocking(found);
    if (!toFix.length) break;
    const { plan: next, notes } = revisePlan(brief, plan, toFix, today);
    plan = next;
    const after = new Set(validatePlan(brief, plan, today).map((i) => i.code));
    for (const iss of toFix) {
      if (after.has(iss.code)) continue;
      const n = notes[iss.code];
      fixes.push({ title: iss.title, resolution: n?.resolution ?? 'Resolved.', before: n?.before, after: n?.after });
      newIssues.push({ ...iss, id: `${iss.code}-v${Date.now().toString(36)}${round}`, status: 'resolved', round, resolution: `[Refine: "${command.slice(0, 60)}"] ${n?.resolution ?? 'Resolved.'}`, before: n?.before, after: n?.after });
    }
  }
  const residualIssues = validatePlan(brief, plan, today);
  const score = scoreIssues(residualIssues);
  const t = Date.now();
  const result: FinalResult = {
    ...r,
    brief,
    plan,
    score,
    issues: [...r.issues, ...newIssues],
    log: [
      ...r.log,
      { id: `rf${t}a`, t: r.meta.durationMs, from: 'system', to: 'mastermind', text: `Command: "${command}"` },
      { id: `rf${t}b`, t: r.meta.durationMs, from: 'workhorse', text: `Applied: ${applied.changes.join('; ') || 'no changes'}`, tone: 'success' },
      ...(fixes.length ? [{ id: `rf${t}c`, t: r.meta.durationMs, from: 'devil' as const, text: `Re-verified and auto-fixed: ${fixes.map((f) => f.title).join('; ')}`, tone: 'alert' as const }] : []),
      { id: `rf${t}d`, t: r.meta.durationMs, from: 'mastermind', to: 'user', text: `Revision signed off at ${score}/100.`, tone: 'success' }
    ]
  };
  return { result, understood: applied.changes, changes: [...applied.changes, ...applied.skipped.map((s) => `⚠ ${s}`)], fixes, residual: residualIssues.map((i) => i.title), scoreBefore };
}

export const describeEdits = (edits: Edit[]): string =>
  edits
    .map((e) => {
      switch (e.op) {
        case 'budget_scale': return `${e.pct > 0 ? 'raise' : 'cut'} "${e.target}" by ${Math.abs(e.pct)}%`;
        case 'budget_set': return `set "${e.target}" to ${e.amount}`;
        case 'total_budget': return 'change the total budget';
        case 'guests': return `headcount → ${e.value}`;
        case 'add_item': return `add "${e.title}"`;
        case 'add_task': return `new task "${e.title}"`;
        case 'remove': return `remove "${e.target}"`;
        case 'move_slot': return `move "${e.target}" to ${fmtMin(e.to)}`;
        case 'shift_slot': return `shift "${e.target}" by ${e.by} min`;
        case 'venue': return `venue → ${e.value}`;
        case 'start_time': return `start at ${fmtMin(e.value)}`;
        case 'duration': return 'change venue slot length';
        case 'date': return `date → ${e.value}`;
      }
    })
    .join(', ');
