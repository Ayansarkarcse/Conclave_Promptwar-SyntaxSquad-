import { AnimatePresence, motion } from 'framer-motion';
import { createPortal } from 'react-dom';
import { CalendarPlus, Copy, FileDown, FileJson, LayoutDashboard, ListChecks, Plus, ScrollText, ShieldAlert, Timer, Wallet } from 'lucide-react';
import type { FinalResult, Plan } from '../../../shared/types';
import { PROFILES } from '../../../shared/knowledge';
import { fmtMin, fmtMoney } from '../../../shared/util';
import { budgetTotal } from '../../../shared/validators';
import Overview from '../tabs/Overview';
import Schedule from '../tabs/Schedule';
import Budget from '../tabs/Budget';
import Checklist from '../tabs/Checklist';
import Risks from '../tabs/Risks';
import Audit from '../tabs/Audit';
import { exportICS, exportJSON, shareText, titleOf } from '../lib/exporters';
import { useToast } from '../components/ui';
import CommandBar from '../components/CommandBar';

export const TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'schedule', label: 'Schedule', icon: Timer },
  { id: 'budget', label: 'Budget', icon: Wallet },
  { id: 'checklist', label: 'Checklist', icon: ListChecks },
  { id: 'risks', label: 'Risk register', icon: ShieldAlert },
  { id: 'audit', label: 'Audit trail', icon: ScrollText }
] as const;
export type TabId = (typeof TABS)[number]['id'];

export async function copySummary(r: FinalResult, toast: (t: string) => void) {
  try {
    await navigator.clipboard.writeText(shareText(r));
    toast('Shareable summary copied to clipboard');
  } catch {
    toast('Copy failed — your browser blocked clipboard access');
  }
}

function PrintView({ r }: { r: FinalResult }) {
  const c = r.brief.currency;
  return createPortal(
    <div id="print-root">
      <h1>{titleOf(r)}</h1>
      <div>
        {PROFILES[r.brief.eventType].label} · {r.brief.date} · {r.brief.guests} guests · Budget {fmtMoney(r.brief.budget, c)} · Confidence {r.score}/100
      </div>
      <p>{r.summary}</p>
      <h2>Run of show</h2>
      <table>
        <thead>
          <tr>
            <th>Time</th>
            <th>Segment</th>
            <th>Owner</th>
          </tr>
        </thead>
        <tbody>
          {r.plan.schedule.map((s) => (
            <tr key={s.id}>
              <td>
                {fmtMin(s.start)}–{fmtMin(s.end)}
              </td>
              <td>{s.title}</td>
              <td>{s.owner}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h2>Budget ({fmtMoney(budgetTotal(r.plan), c)} of {fmtMoney(r.brief.budget, c)})</h2>
      <table>
        <tbody>
          {r.plan.budget.map((l) => (
            <tr key={l.id}>
              <td>{l.category}</td>
              <td>{fmtMoney(l.amount, c)}</td>
              <td>{l.rationale}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h2>Checklist</h2>
      <table>
        <thead>
          <tr>
            <th>☐</th>
            <th>Phase</th>
            <th>Task</th>
            <th>Owner</th>
            <th>Due</th>
          </tr>
        </thead>
        <tbody>
          {r.plan.checklist.map((t) => (
            <tr key={t.id}>
              <td>☐</td>
              <td>{t.phase}</td>
              <td>{t.title}</td>
              <td>{t.owner}</td>
              <td>{t.due}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h2>Risks & mitigations</h2>
      <table>
        <tbody>
          {r.plan.risks.map((x) => (
            <tr key={x.id}>
              <td>{x.risk}</td>
              <td>
                {x.likelihood}/{x.impact}
              </td>
              <td>{x.mitigation}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h2>Issues caught by Devil’s Advocate</h2>
      <table>
        <tbody>
          {r.issues.map((i) => (
            <tr key={i.id}>
              <td>{i.severity}</td>
              <td>{i.title}</td>
              <td>{i.status === 'resolved' ? `Fixed — ${i.resolution}` : 'Open'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>,
    document.body
  );
}

export default function Results({ r, tab, setTab, onNew, onApply, version = 1, canUndo = false, onRefine, onUndo }: { r: FinalResult; tab: TabId; setTab: (t: TabId) => void; onNew: () => void; onApply: (plan: Plan, budget: number, guests: number) => void; version?: number; canUndo?: boolean; onRefine?: (next: FinalResult) => void; onUndo?: () => void }) {
  const toast = useToast();
  const actions = [
    { label: 'PDF', icon: FileDown, run: () => window.print() },
    { label: 'Calendar', icon: CalendarPlus, run: () => (exportICS(r), toast('Calendar file (.ics) downloaded')) },
    { label: 'JSON', icon: FileJson, run: () => (exportJSON(r), toast('Plan JSON downloaded')) },
    { label: 'Copy', icon: Copy, run: () => copySummary(r, toast) }
  ];
  return (
    <div className="mx-auto max-w-7xl px-5 pb-20 pt-6">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="label flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_10px_#34d399]" /> Signed off · {r.meta.mode === 'gemini' ? 'Gemini live' : 'Offline engine'}
          </div>
          <h2 className="mt-2 font-display text-2xl font-semibold sm:text-4xl">{titleOf(r)}</h2>
          <div className="mt-1 text-sm text-white/45">
            {PROFILES[r.brief.eventType].label} · {r.brief.date} · {r.brief.guests} guests · {fmtMoney(r.brief.budget, r.brief.currency)}
            {r.brief.city ? ` · ${r.brief.city}` : ''}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {actions.map((a) => (
            <button key={a.label} onClick={a.run} className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs text-white/70 transition hover:border-white/25 hover:text-white">
              <a.icon size={14} /> {a.label}
            </button>
          ))}
          <button onClick={onNew} className="btn-primary flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold">
            <Plus size={14} /> New plan
          </button>
        </div>
      </motion.div>

      {onRefine && <CommandBar r={r} version={version} canUndo={canUndo} onApply={onRefine} onUndo={() => onUndo?.()} />}

      <div className="no-scrollbar sticky top-[64px] z-20 -mx-5 mt-6 overflow-x-auto px-5 py-2 backdrop-blur-xl">
        <div className="glass-strong inline-flex gap-1 rounded-2xl p-1">
          {TABS.map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)} className={`relative flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-sm transition ${tab === t.id ? 'text-white' : 'text-white/50 hover:text-white/80'}`}>
              {tab === t.id && <motion.span layoutId="tab-bg" className="absolute inset-0 rounded-xl" style={{ background: 'linear-gradient(135deg, rgba(139,92,246,0.35), rgba(34,211,238,0.2))', boxShadow: '0 0 0 1px rgba(167,139,250,0.4) inset' }} transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
              <t.icon size={15} className="relative" />
              <span className="relative whitespace-nowrap">{t.label}</span>
              {tab === t.id && <motion.span layoutId="tab-line" className="absolute -bottom-1 left-1/2 h-0.5 w-6 -translate-x-1/2 rounded-full bg-cyan-300 shadow-[0_0_10px_#22d3ee]" />}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5">
        <AnimatePresence mode="wait">
          <motion.div key={tab} initial={{ opacity: 0, y: 14, filter: 'blur(6px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} exit={{ opacity: 0, y: -8, filter: 'blur(4px)' }} transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}>
            {tab === 'overview' && <Overview r={r} />}
            {tab === 'schedule' && <Schedule r={r} />}
            {tab === 'budget' && <Budget r={r} onApply={onApply} />}
            {tab === 'checklist' && <Checklist r={r} />}
            {tab === 'risks' && <Risks r={r} />}
            {tab === 'audit' && <Audit r={r} />}
          </motion.div>
        </AnimatePresence>
      </div>
      <PrintView r={r} />
    </div>
  );
}
