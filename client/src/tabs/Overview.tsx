import { motion } from 'framer-motion';
import { CalendarClock, CheckCheck, ListChecks, PiggyBank, ShieldAlert, Sparkles, Users, Wallet } from 'lucide-react';
import type { FinalResult } from '../../../shared/types';
import { budgetTotal, contingencyTotal } from '../../../shared/validators';
import { daysBetween, fmtMin12, fmtMoney, todayISO } from '../../../shared/util';
import { CountUp, Gauge } from '../components/ui';
import Orb from '../components/Orb';
import { AGENTS } from '../lib/agents';

export default function Overview({ r }: { r: FinalResult }) {
  const c = r.brief.currency;
  const total = budgetTotal(r.plan);
  const cont = contingencyTotal(r.plan);
  const fixed = r.issues.filter((i) => i.status === 'resolved').length;
  const days = daysBetween(todayISO(), r.brief.date);
  const money = (n: number) => fmtMoney(n, c, true);
  const kpis = [
    { label: 'Total budget', value: r.brief.budget, fmt: money, icon: Wallet, color: '#a78bfa' },
    { label: 'Allocated', value: total, fmt: money, icon: PiggyBank, color: '#22d3ee', sub: `${((total / r.brief.budget) * 100).toFixed(0)}% of cap` },
    { label: 'Contingency', value: cont, fmt: money, icon: ShieldAlert, color: '#f59e0b', sub: `${((cont / r.brief.budget) * 100).toFixed(1)}% reserve` },
    { label: 'Per guest', value: total / r.brief.guests, fmt: (n: number) => fmtMoney(n, c), icon: Users, color: '#f472b6', sub: `${r.brief.guests} guests` },
    { label: 'Tasks', value: r.plan.checklist.length, fmt: (n: number) => Math.round(n).toString(), icon: ListChecks, color: '#34d399', sub: `${r.plan.checklist.filter((t) => t.priority === 'high').length} high priority` },
    { label: 'Issues fixed', value: fixed, fmt: (n: number) => `${Math.round(n)}/${r.issues.length}`, icon: CheckCheck, color: '#fb7185', sub: `${r.meta.rounds} review round(s)` },
    { label: 'Countdown', value: Math.max(0, days), fmt: (n: number) => `${Math.round(n)}d`, icon: CalendarClock, color: '#60a5fa', sub: r.brief.date },
    { label: 'Run-of-show', value: r.plan.schedule.length, fmt: (n: number) => `${Math.round(n)} slots`, icon: Sparkles, color: '#c084fc', sub: r.plan.schedule.length ? `${fmtMin12(r.plan.schedule[0].start)} start` : '' }
  ];
  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:col-span-8">
        {kpis.map((k, i) => (
          <motion.div key={k.label} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} whileHover={{ y: -3 }} className="glass relative overflow-hidden rounded-3xl p-4">
            <div className="absolute -right-6 -top-6 h-20 w-20 rounded-full blur-2xl" style={{ background: k.color, opacity: 0.25 }} />
            <k.icon size={16} style={{ color: k.color }} />
            <div className="mt-3 font-display text-xl font-semibold tracking-tight sm:text-2xl">
              <CountUp value={k.value} format={k.fmt} />
            </div>
            <div className="label mt-1">{k.label}</div>
            {k.sub && <div className="mt-1 text-[11px] text-white/40">{k.sub}</div>}
          </motion.div>
        ))}
      </div>
      <div className="glass gborder flex flex-col items-center justify-center rounded-3xl p-6 lg:col-span-4">
        <Gauge value={r.score} size={220} label="Plan confidence score" />
        <div className="mt-4 text-center text-xs text-white/45">Computed from every check the Devil’s Advocate ran on the final plan.</div>
      </div>

      <div className="glass relative overflow-hidden rounded-3xl p-6 lg:col-span-8">
        <div className="flex items-center gap-4">
          <Orb agent="mastermind" size={64} done />
          <div>
            <div className="label" style={{ color: AGENTS.mastermind.color2 }}>
              Mastermind sign-off
            </div>
            <div className="font-display text-lg font-semibold">Executive summary</div>
          </div>
        </div>
        <p className="mt-4 text-[15px] leading-relaxed text-white/75">{r.summary}</p>
        <div className="mt-5 grid gap-2 sm:grid-cols-3">
          {r.highlights.map((h, i) => (
            <motion.div key={i} initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.3 + i * 0.1 }} className="rounded-2xl border border-violet-400/20 bg-violet-500/[0.06] p-3 text-[13px] text-white/80">
              <span className="mr-1 text-violet-300">✦</span>
              {h}
            </motion.div>
          ))}
        </div>
      </div>

      <div className="glass rounded-3xl p-6 lg:col-span-4">
        <div className="label">Acceptance criteria · verified</div>
        <div className="mt-3 space-y-3">
          {r.blueprint.map((s) => {
            const tgt = s.id === 's-schedule' ? 'schedule' : s.id === 's-budget' ? 'budget' : s.id === 's-risk' ? 'risk' : 'checklist';
            const open = r.issues.some((i) => i.status !== 'resolved' && i.severity !== 'info' && (i.target === tgt || (tgt === 'checklist' && i.target === 'timeline')));
            return (
            <div key={s.id}>
              <div className="flex items-center justify-between text-sm font-semibold">
                {s.title}
                {open && <span className="text-[10px] font-medium text-amber-300">needs attention</span>}
              </div>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {s.acceptance.slice(0, 3).map((a) => (
                  <span key={a} className={`rounded-full px-2 py-0.5 text-[10.5px] ${open ? 'bg-amber-400/10 text-amber-200/90' : 'bg-emerald-400/10 text-emerald-200/90'}`}>
                    {open ? '•' : '✓'} {a}
                  </span>
                ))}
              </div>
            </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
