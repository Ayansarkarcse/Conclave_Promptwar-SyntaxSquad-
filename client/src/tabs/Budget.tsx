import { AnimatePresence, motion } from 'framer-motion';
import { useMemo, useState } from 'react';
import { FlaskConical, RotateCcw, Wand2 } from 'lucide-react';
import type { BudgetLine, FinalResult, Plan } from '../../../shared/types';
import { blocking, budgetTotal, scoreIssues, validatePlan } from '../../../shared/validators';
import { revisePlan, scalePlan } from '../../../shared/planner';
import { fmtMoney } from '../../../shared/util';
import { sevColor, useToast } from '../components/ui';

const PALETTE = ['#8b5cf6', '#22d3ee', '#f43f5e', '#f59e0b', '#34d399', '#60a5fa', '#e879f9', '#fb923c', '#a3e635', '#94a3b8'];

function Donut({ lines, total, cap, currency }: { lines: BudgetLine[]; total: number; cap: number; currency: FinalResult['brief']['currency'] }) {
  const size = 260;
  const r = 100;
  const C = 2 * Math.PI * r;
  let acc = 0;
  const [hover, setHover] = useState<number | null>(null);
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="26" />
        {lines.map((l, i) => {
          const frac = l.amount / Math.max(1, cap);
          const seg = Math.max(0, frac * C - 3);
          const off = acc * C;
          acc += frac;
          return (
            <motion.circle
              key={l.id}
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={PALETTE[i % PALETTE.length]}
              strokeWidth={hover === i ? 34 : 26}
              strokeDasharray={`${seg} ${C}`}
              initial={{ strokeDashoffset: C, opacity: 0 }}
              animate={{ strokeDashoffset: -off, opacity: hover === null || hover === i ? 1 : 0.35 }}
              transition={{ duration: 1.1, delay: i * 0.07, ease: [0.16, 1, 0.3, 1] }}
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
              style={{ cursor: 'pointer', filter: hover === i ? `drop-shadow(0 0 10px ${PALETTE[i % PALETTE.length]})` : undefined }}
            />
          );
        })}
      </svg>
      <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
        <div>
          <div className="label">{hover !== null ? lines[hover].category : 'Allocated'}</div>
          <div className="mt-1 font-display text-2xl font-semibold">{fmtMoney(hover !== null ? lines[hover].amount : total, currency, true)}</div>
          <div className="text-xs text-white/45">{(((hover !== null ? lines[hover].amount : total) / cap) * 100).toFixed(1)}% of cap</div>
        </div>
      </div>
    </div>
  );
}

export default function Budget({ r, onApply }: { r: FinalResult; onApply: (plan: Plan, budget: number, guests: number) => void }) {
  const toast = useToast();
  const c = r.brief.currency;
  const lines = [...r.plan.budget].sort((a, b) => b.amount - a.amount);
  const total = budgetTotal(r.plan);
  const [budget, setBudget] = useState(r.brief.budget);
  const [guests, setGuests] = useState(r.brief.guests);
  const [fixedPlan, setFixedPlan] = useState<Plan | null>(null);

  const sim = useMemo(() => {
    const brief = { ...r.brief, budget, guests };
    const scaled = scalePlan(r.brief, r.plan, budget, guests);
    const plan = fixedPlan ?? scaled;
    const issues = validatePlan(brief, plan).filter((i) => i.target === 'budget');
    return { brief, plan, issues, score: scoreIssues(issues) };
  }, [budget, guests, r, fixedPlan]);

  const changed = budget !== r.brief.budget || guests !== r.brief.guests;
  const autoFix = () => {
    const scaled = scalePlan(r.brief, r.plan, budget, guests);
    const { plan } = revisePlan(sim.brief, scaled, blocking(validatePlan(sim.brief, scaled)).filter((i) => i.target === 'budget'));
    setFixedPlan({ ...r.plan, budget: plan.budget });
    toast('Workhorse rebalanced the budget for the new scenario');
  };
  const reset = () => {
    setBudget(r.brief.budget);
    setGuests(r.brief.guests);
    setFixedPlan(null);
  };

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="glass flex flex-col items-center gap-6 rounded-3xl p-6 sm:flex-row lg:col-span-7">
        <Donut lines={lines} total={total} cap={r.brief.budget} currency={c} />
        <div className="w-full flex-1 space-y-2.5">
          {lines.map((l, i) => (
            <div key={l.id}>
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="flex min-w-0 items-center gap-2">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: PALETTE[i % PALETTE.length], boxShadow: `0 0 8px ${PALETTE[i % PALETTE.length]}` }} />
                  <span className="truncate">{l.category}</span>
                </span>
                <span className="shrink-0 font-mono text-xs text-white/70">{fmtMoney(l.amount, c)}</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/5">
                <motion.div className="h-full rounded-full" style={{ background: PALETTE[i % PALETTE.length] }} initial={{ width: 0 }} animate={{ width: `${(l.amount / r.brief.budget) * 100}%` }} transition={{ duration: 0.9, delay: i * 0.05 }} />
              </div>
              <div className="mt-0.5 text-[11px] text-white/40">{l.rationale}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="glass gborder rounded-3xl p-6 lg:col-span-5">
        <div className="flex items-center justify-between">
          <div className="label flex items-center gap-2">
            <FlaskConical size={13} className="text-cyan-300" /> What-if simulator
          </div>
          {changed && (
            <button onClick={reset} className="flex items-center gap-1 text-xs text-white/50 hover:text-white">
              <RotateCcw size={12} /> Reset
            </button>
          )}
        </div>
        <p className="mt-2 text-xs text-white/45">Drag to stress-test the plan. Devil’s Advocate checks re-run instantly in your browser.</p>
        <div className="mt-5 space-y-5">
          <div>
            <div className="flex justify-between text-sm">
              <span className="text-white/60">Budget</span>
              <span className="font-mono">{fmtMoney(budget, c)}</span>
            </div>
            <input type="range" className="range mt-2 w-full" min={Math.round(r.brief.budget * 0.4)} max={Math.round(r.brief.budget * 2)} step={Math.max(1, Math.round(r.brief.budget / 200))} value={budget} style={{ ['--fill' as string]: `${((budget - r.brief.budget * 0.4) / (r.brief.budget * 1.6)) * 100}%` }} onChange={(e) => (setBudget(Number(e.target.value)), setFixedPlan(null))} />
          </div>
          <div>
            <div className="flex justify-between text-sm">
              <span className="text-white/60">Guests</span>
              <span className="font-mono">{guests}</span>
            </div>
            <input type="range" className="range mt-2 w-full" min={Math.max(2, Math.round(r.brief.guests * 0.4))} max={Math.round(r.brief.guests * 2.5)} value={guests} style={{ ['--fill' as string]: `${((guests - r.brief.guests * 0.4) / (r.brief.guests * 2.1)) * 100}%` }} onChange={(e) => (setGuests(Number(e.target.value)), setFixedPlan(null))} />
          </div>
        </div>
        <div className="mt-5 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-2xl bg-white/[0.03] p-3">
            <div className="font-display text-lg font-semibold">{fmtMoney(budgetTotal(sim.plan), c, true)}</div>
            <div className="label !text-[9px]">Spend</div>
          </div>
          <div className="rounded-2xl bg-white/[0.03] p-3">
            <div className="font-display text-lg font-semibold">{fmtMoney(budget / Math.max(1, guests), c)}</div>
            <div className="label !text-[9px]">Per guest</div>
          </div>
          <div className="rounded-2xl bg-white/[0.03] p-3">
            <div className="font-display text-lg font-semibold" style={{ color: sim.score >= 85 ? '#34d399' : sim.score >= 60 ? '#f59e0b' : '#f43f5e' }}>
              {sim.score}
            </div>
            <div className="label !text-[9px]">Budget health</div>
          </div>
        </div>
        <div className="mt-4 space-y-2">
          <AnimatePresence initial={false}>
            {sim.issues.map((i) => (
              <motion.div key={i.code} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                <div className="rounded-xl border px-3 py-2 text-xs" style={{ borderColor: `${sevColor(i.severity)}55`, background: `${sevColor(i.severity)}10` }}>
                  <div className="font-semibold" style={{ color: sevColor(i.severity) }}>
                    {i.title}
                  </div>
                  <div className="mt-0.5 text-white/55">{i.detail}</div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
          {!sim.issues.length && <div className="rounded-xl border border-emerald-400/25 bg-emerald-400/[0.06] px-3 py-2 text-xs text-emerald-200">✓ Budget passes every check in this scenario.</div>}
        </div>
        <div className="mt-4 flex gap-2">
          <button disabled={!sim.issues.some((i) => i.severity !== 'info')} onClick={autoFix} className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-cyan-300/30 bg-cyan-400/10 py-2.5 text-sm text-cyan-100 transition hover:bg-cyan-400/20 disabled:opacity-35">
            <Wand2 size={14} /> Auto-fix
          </button>
          <button disabled={!changed} onClick={() => (onApply(sim.plan, budget, guests), toast('Scenario applied to your plan'))} className="btn-primary flex-1 rounded-xl py-2.5 text-sm font-semibold disabled:opacity-35">
            Apply scenario
          </button>
        </div>
      </div>
    </div>
  );
}
