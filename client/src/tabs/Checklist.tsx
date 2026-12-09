import { motion } from 'framer-motion';
import { useEffect, useMemo, useState } from 'react';
import { Check, Flame } from 'lucide-react';
import type { FinalResult, Phase } from '../../../shared/types';
import { PHASES, daysBetween, todayISO } from '../../../shared/util';
import { Ring } from '../components/ui';
import { loadChecks, planId, saveChecks } from '../lib/store';

const PHASE_META: Record<Phase, { label: string; c: string }> = {
  'T-30': { label: 'A month out', c: '#8b5cf6' },
  'T-14': { label: 'Two weeks out', c: '#60a5fa' },
  'T-7': { label: 'Final week', c: '#22d3ee' },
  'T-1': { label: 'Eve of event', c: '#f59e0b' },
  'Day-of': { label: 'Event day', c: '#f43f5e' }
};
const PRI = { high: '#f43f5e', medium: '#f59e0b', low: '#64748b' } as const;

export default function Checklist({ r }: { r: FinalResult }) {
  const id = planId(r);
  const [checks, setChecks] = useState<Record<string, boolean>>(() => loadChecks(id));
  const [owner, setOwner] = useState<string>('All');
  useEffect(() => saveChecks(id, checks), [id, checks]);
  const owners = useMemo(() => ['All', ...Array.from(new Set(r.plan.checklist.map((t) => t.owner))).sort()], [r]);
  const tasks = r.plan.checklist.filter((t) => owner === 'All' || t.owner === owner);
  const done = r.plan.checklist.filter((t) => checks[t.id]).length;
  const today = todayISO();
  return (
    <div className="space-y-5">
      <div className="glass flex flex-wrap items-center gap-5 rounded-3xl p-5">
        <Ring pct={done / Math.max(1, r.plan.checklist.length)} size={74} stroke={7} color="#34d399">
          <span className="font-display text-sm font-semibold">{Math.round((done / Math.max(1, r.plan.checklist.length)) * 100)}%</span>
        </Ring>
        <div className="mr-auto">
          <div className="font-display text-lg font-semibold">
            {done} of {r.plan.checklist.length} tasks complete
          </div>
          <div className="text-sm text-white/45">Progress is saved on this device. Export to calendar from the top bar.</div>
        </div>
        <div className="no-scrollbar flex max-w-full gap-1.5 overflow-x-auto">
          {owners.map((o) => (
            <button key={o} onClick={() => setOwner(o)} className={`relative shrink-0 rounded-full px-3 py-1.5 text-xs transition ${owner === o ? 'text-black' : 'text-white/55 hover:text-white'}`}>
              {owner === o && <motion.span layoutId="owner-pill" className="absolute inset-0 rounded-full bg-white" />}
              <span className="relative">{o}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="no-scrollbar -mx-5 flex gap-4 overflow-x-auto px-5 pb-2 lg:mx-0 lg:grid lg:grid-cols-5 lg:overflow-visible lg:px-0">
        {PHASES.map((ph, col) => {
          const list = tasks.filter((t) => t.phase === ph);
          const m = PHASE_META[ph];
          return (
            <div key={ph} className="w-[270px] shrink-0 lg:w-auto">
              <div className="mb-3 flex items-center justify-between px-1">
                <div>
                  <div className="font-display text-sm font-semibold" style={{ color: m.c }}>
                    {ph}
                  </div>
                  <div className="text-[11px] text-white/40">{m.label}</div>
                </div>
                <span className="rounded-full bg-white/5 px-2 py-0.5 font-mono text-[11px] text-white/50">{list.length}</span>
              </div>
              <div className="space-y-2">
                {list.map((t, i) => {
                  const on = !!checks[t.id];
                  const due = daysBetween(today, t.due);
                  return (
                    <motion.button
                      key={t.id}
                      layout
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: col * 0.05 + i * 0.03 }}
                      onClick={() => setChecks((c) => ({ ...c, [t.id]: !c[t.id] }))}
                      className={`glass group w-full rounded-2xl p-3 text-left transition hover:border-white/20 ${on ? 'opacity-55' : ''}`}
                    >
                      <div className="flex items-start gap-2.5">
                        <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border transition ${on ? 'border-emerald-400 bg-emerald-400 text-black' : 'border-white/25 group-hover:border-white/50'}`}>{on && <Check size={13} strokeWidth={3} />}</span>
                        <div className="min-w-0">
                          <div className={`text-[13px] font-medium leading-snug ${on ? 'line-through' : ''}`}>{t.title}</div>
                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10.5px]">
                            <span className="rounded-md bg-white/5 px-1.5 py-0.5 text-white/60">{t.owner}</span>
                            <span className={`rounded-md px-1.5 py-0.5 ${due < 0 ? 'bg-rose-500/15 text-rose-200' : due <= 2 ? 'bg-amber-500/15 text-amber-200' : 'bg-white/5 text-white/50'}`}>
                              {new Date(`${t.due}T12:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
                            </span>
                            <span className="h-1.5 w-1.5 rounded-full" style={{ background: PRI[t.priority] }} title={`${t.priority} priority`} />
                            {t.addedBy === 'devil' && (
                              <span className="flex items-center gap-0.5 rounded-md bg-rose-500/10 px-1.5 py-0.5 text-rose-200/90">
                                <Flame size={9} /> Caught by DA
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </motion.button>
                  );
                })}
                {!list.length && <div className="rounded-2xl border border-dashed border-white/10 p-4 text-center text-[11px] text-white/30">Nothing here</div>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
