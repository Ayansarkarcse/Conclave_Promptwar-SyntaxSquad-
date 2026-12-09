import type { FinalResult } from '../../../shared/types';
import { PROFILES } from '../../../shared/knowledge';
import { fmtMin, fmtMoney } from '../../../shared/util';

const download = (name: string, content: string, type: string) => {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

export const titleOf = (r: FinalResult) => r.brief.eventName || `${PROFILES[r.brief.eventType].label} · ${r.brief.guests} guests`;
const slug = (r: FinalResult) => titleOf(r).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'event';

export function exportJSON(r: FinalResult) {
  download(`conclave-${slug(r)}.json`, JSON.stringify(r, null, 2), 'application/json');
}

const icsEscape = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
const icsDate = (iso: string) => iso.replace(/-/g, '');
const icsDateTime = (iso: string, min: number) => `${icsDate(iso)}T${fmtMin(min).replace(':', '')}00`;

export function exportICS(r: FinalResult) {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Conclave//Agent Trio Planner//EN', 'CALSCALE:GREGORIAN'];
  r.plan.checklist.forEach((t, i) => {
    const next = new Date(`${t.due}T12:00:00`);
    next.setDate(next.getDate() + 1);
    const end = `${next.getFullYear()}${String(next.getMonth() + 1).padStart(2, '0')}${String(next.getDate()).padStart(2, '0')}`;
    lines.push('BEGIN:VEVENT', `UID:task-${i}-${stamp}@conclave`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${icsDate(t.due)}`, `DTEND;VALUE=DATE:${end}`, `SUMMARY:${icsEscape(`[${t.phase}] ${t.title}`)}`, `DESCRIPTION:${icsEscape(`Owner: ${t.owner} · Priority: ${t.priority}`)}`, 'END:VEVENT');
  });
  r.plan.schedule.forEach((s, i) => {
    lines.push('BEGIN:VEVENT', `UID:slot-${i}-${stamp}@conclave`, `DTSTAMP:${stamp}`, `DTSTART:${icsDateTime(r.brief.date, s.start)}`, `DTEND:${icsDateTime(r.brief.date, s.end)}`, `SUMMARY:${icsEscape(s.title)}`, `DESCRIPTION:${icsEscape(`Owner: ${s.owner}`)}`, 'END:VEVENT');
  });
  lines.push('END:VCALENDAR');
  download(`conclave-${slug(r)}.ics`, lines.join('\r\n'), 'text/calendar');
}

export function shareText(r: FinalResult): string {
  const c = r.brief.currency;
  const total = r.plan.budget.reduce((s, l) => s + l.amount, 0);
  return [
    `✦ ${titleOf(r)} — planned by CONCLAVE`,
    `📅 ${r.brief.date} · ${fmtMin(r.plan.schedule[0]?.start ?? 0)} start · ${r.brief.guests} guests`,
    `💰 ${fmtMoney(total, c)} of ${fmtMoney(r.brief.budget, c)} allocated`,
    `✅ ${r.plan.checklist.length} tasks · 🛡 ${r.issues.filter((i) => i.status === 'resolved').length} issues caught & fixed`,
    `🎯 Plan confidence: ${r.score}/100`,
    '',
    'Run of show:',
    ...r.plan.schedule.map((s) => `  ${fmtMin(s.start)}–${fmtMin(s.end)}  ${s.title}`)
  ].join('\n');
}
