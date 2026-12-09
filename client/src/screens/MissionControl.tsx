import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, CircleDashed, CornerUpLeft, Loader2, Radio, Square, Undo2 } from 'lucide-react';
import type { AgentId, Brief, Issue, LogEntry } from '../../../shared/types';
import { PROFILES } from '../../../shared/knowledge';
import Orb from '../components/Orb';
import { Gauge, sevColor } from '../components/ui';
import { AGENTS, AGENT_ORDER } from '../lib/agents';
import type { RunState } from '../lib/runState';

const POS: Record<AgentId, { x: number; y: number }> = {
  mastermind: { x: 300, y: 78 },
  workhorse: { x: 110, y: 300 },
  devil: { x: 490, y: 300 }
};

function useSmall() {
  const [small, setSmall] = useState(() => typeof window !== 'undefined' && window.innerWidth < 640);
  useEffect(() => {
    const on = () => setSmall(window.innerWidth < 640);
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return small;
}

function Stage({ run }: { run: RunState }) {
  const beam = run.beam;
  const small = useSmall();
  const pairs: [AgentId, AgentId][] = [
    ['mastermind', 'workhorse'],
    ['workhorse', 'devil'],
    ['devil', 'mastermind']
  ];
  const isLive = (a: AgentId, b: AgentId) => beam && ((beam.from === a && beam.to === b) || (beam.from === b && beam.to === a));
  return (
    <div className="relative mx-auto aspect-[600/390] w-full max-w-[640px]">
      <svg viewBox="0 0 600 390" className="absolute inset-0 h-full w-full">
        <defs>
          {pairs.map(([a, b]) => (
            <linearGradient key={`${a}-${b}`} id={`beam-${a}-${b}`} gradientUnits="userSpaceOnUse" x1={POS[a].x} y1={POS[a].y} x2={POS[b].x} y2={POS[b].y}>
              <stop offset="0" stopColor={AGENTS[a].color} />
              <stop offset="1" stopColor={AGENTS[b].color} />
            </linearGradient>
          ))}
          <radialGradient id="core-glow">
            <stop offset="0" stopColor="rgba(139,92,246,0.25)" />
            <stop offset="1" stopColor="transparent" />
          </radialGradient>
        </defs>
        <circle cx="300" cy="226" r="150" fill="url(#core-glow)" />
        <circle cx="300" cy="226" r="118" fill="none" stroke="rgba(255,255,255,0.05)" strokeDasharray="2 6" />
        {pairs.map(([a, b]) => (
          <g key={`${a}-${b}`}>
            <line x1={POS[a].x} y1={POS[a].y} x2={POS[b].x} y2={POS[b].y} stroke="rgba(255,255,255,0.07)" strokeWidth="1.5" />
            {isLive(a, b) && <line x1={POS[a].x} y1={POS[a].y} x2={POS[b].x} y2={POS[b].y} stroke={`url(#beam-${a}-${b})`} strokeWidth="2.5" className="beam-dash" style={{ filter: 'drop-shadow(0 0 6px rgba(167,139,250,0.9))' }} />}
          </g>
        ))}
        {beam && (
          <motion.circle
            key={beam.key}
            r="6"
            fill={beam.tone === 'alert' ? '#f43f5e' : beam.tone === 'success' ? '#34d399' : '#fff'}
            initial={{ cx: POS[beam.from].x, cy: POS[beam.from].y, opacity: 0 }}
            animate={{ cx: [POS[beam.from].x, POS[beam.to].x], cy: [POS[beam.from].y, POS[beam.to].y], opacity: [0, 1, 1, 0] }}
            transition={{ duration: 1.1, ease: 'easeInOut' }}
            style={{ filter: 'drop-shadow(0 0 10px white)' }}
          />
        )}
        <text x="300" y="232" textAnchor="middle" className="fill-white/25 font-mono text-[10px] tracking-[0.3em]">
          {run.round ? `REVIEW ROUND ${run.round}` : 'CONCLAVE'}
        </text>
      </svg>
      {AGENT_ORDER.map((id) => {
        const st = run.status[id];
        const busy = st.status === 'thinking' || st.status === 'working' || st.status === 'reviewing';
        return (
          <div key={id} className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center" style={{ left: `${(POS[id].x / 600) * 100}%`, top: `${(POS[id].y / 390) * 100}%` }}>
            <Orb agent={id} size={small ? 64 : 112} active={busy} done={st.status === 'done'} dim={!busy && run.active !== null && st.status !== 'done'} />
            <div className="mt-1 text-center">
              <div className="whitespace-nowrap font-display text-[11px] font-semibold sm:text-[13px]" style={{ color: AGENTS[id].color2 }}>
                {small && id === 'devil' ? 'Devil’s Adv.' : AGENTS[id].name}
              </div>
              <div className="hidden items-center justify-center gap-1.5 text-[11px] text-white/50 sm:flex">
                {busy && <Loader2 size={10} className="animate-spin" />}
                {st.label}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Typewriter({ text, speed = 12 }: { text: string; speed?: number }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    setN(0);
    const id = setInterval(() => setN((v) => (v >= text.length ? (clearInterval(id), v) : v + 2)), speed);
    return () => clearInterval(id);
  }, [text, speed]);
  return <span className={n < text.length ? 'caret' : ''}>{text.slice(0, n)}</span>;
}

function CommsLog({ log }: { log: LogEntry[] }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.scrollTo({ top: ref.current.scrollHeight, behavior: 'smooth' });
  }, [log.length]);
  return (
    <div ref={ref} className="h-[300px] overflow-y-auto pr-2 font-mono text-[12px] leading-relaxed lg:h-[340px]">
      {log.map((e, i) => {
        const color = e.from === 'system' ? '#94a3b8' : AGENTS[e.from].color2;
        const last = i === log.length - 1;
        return (
          <motion.div key={e.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} className="flex gap-2 border-b border-white/[0.03] py-1.5">
            <span className="shrink-0 text-white/25">{(e.t / 1000).toFixed(1).padStart(5, '0')}</span>
            <span className="shrink-0 font-semibold" style={{ color }}>
              {e.from === 'system' ? 'SYS' : e.from === 'devil' ? 'DEVIL' : e.from.toUpperCase().slice(0, 6)}
              {e.to && e.to !== 'user' && <span className="text-white/30"> → {e.to === 'devil' ? 'DEVIL' : e.to.toUpperCase().slice(0, 6)}</span>}
            </span>
            <span className={e.tone === 'alert' ? 'text-rose-200' : e.tone === 'success' ? 'text-emerald-200' : 'text-white/75'}>{last ? <Typewriter text={e.text} /> : e.text}</span>
          </motion.div>
        );
      })}
      {!log.length && <div className="text-white/30">Establishing secure channel…</div>}
    </div>
  );
}

export function IssueCard({ issue, compact = false }: { issue: Issue; compact?: boolean }) {
  const resolved = issue.status === 'resolved';
  const sent = issue.status === 'sent-back';
  const c = resolved ? '#34d399' : sevColor(issue.severity);
  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: 40, scale: 0.95 }}
      animate={sent ? { opacity: 1, x: [0, -14, 0], scale: 1 } : { opacity: 1, x: 0, scale: 1 }}
      transition={{ duration: 0.5 }}
      className="relative overflow-hidden rounded-2xl border bg-white/[0.025] p-3"
      style={{ borderColor: `${c}40` }}
    >
      <div className="absolute inset-y-0 left-0 w-1" style={{ background: c, boxShadow: `0 0 12px ${c}` }} />
      <div className="flex items-start gap-2 pl-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-md px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider" style={{ background: `${sevColor(issue.severity)}22`, color: sevColor(issue.severity) }}>
              {issue.severity}
            </span>
            <span className="rounded-md bg-white/5 px-1.5 py-0.5 text-[9px] uppercase tracking-wider text-white/50">{issue.target}</span>
            {issue.source === 'gemini' && <span className="rounded-md bg-violet-500/15 px-1.5 py-0.5 text-[9px] uppercase tracking-wider text-violet-200">Gemini critique</span>}
            {issue.source === 'heuristic' && <span className="rounded-md bg-amber-500/10 px-1.5 py-0.5 text-[9px] uppercase tracking-wider text-amber-200">Judgement</span>}
          </div>
          <div className={`mt-1.5 text-[13px] font-semibold ${resolved ? 'text-white/60 line-through decoration-emerald-400/60' : 'text-white'}`}>{issue.title}</div>
          {!compact && !resolved && <div className="mt-1 text-xs leading-relaxed text-white/50">{issue.detail}</div>}
          {resolved && issue.resolution && <div className="mt-1 text-xs leading-relaxed text-emerald-200/80">{issue.resolution}</div>}
          {resolved && issue.before && (
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 font-mono text-[10.5px]">
              <span className="rounded bg-rose-500/10 px-1.5 py-0.5 text-rose-200/80">{issue.before}</span>
              <ArrowRight size={11} className="text-white/40" />
              <span className="rounded bg-emerald-500/10 px-1.5 py-0.5 text-emerald-200">{issue.after}</span>
            </div>
          )}
        </div>
        <div className="shrink-0 pt-0.5">
          {resolved ? (
            <motion.div initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }}>
              <CheckCircle2 size={18} className="text-emerald-400" />
            </motion.div>
          ) : sent ? (
            <span className="flex items-center gap-1 rounded-full bg-cyan-400/10 px-2 py-0.5 text-[10px] text-cyan-200">
              <CornerUpLeft size={11} /> Workhorse
            </span>
          ) : (
            <CircleDashed size={16} style={{ color: c }} />
          )}
        </div>
      </div>
    </motion.div>
  );
}

export default function MissionControl({ run, brief, onAbort, onView, elapsed }: { run: RunState; brief: Brief; onAbort: () => void; onView: () => void; elapsed: number }) {
  const doneSteps = Object.values(run.stepState).filter((s) => s === 'done').length;
  const resolved = run.issues.filter((i) => i.status === 'resolved').length;
  const sorted = [...run.issues].sort((a, b) => {
    const rank = (i: Issue) => (i.status === 'resolved' ? 2 : i.status === 'sent-back' ? 1 : 0);
    return rank(a) - rank(b);
  });
  return (
    <div className="mx-auto max-w-7xl px-5 pb-16 pt-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="label flex items-center gap-2">
            <Radio size={12} className="animate-pulse text-rose-400" /> Mission control · live
          </div>
          <h2 className="mt-2 font-display text-2xl font-semibold sm:text-3xl">{brief.eventName || PROFILES[brief.eventType].label}</h2>
          <div className="mt-1 text-sm text-white/45">
            {brief.guests} guests · {brief.date} · {brief.durationHrs}h from {brief.startTime}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.03] p-1">
            {[1, 2, 3].map((r) => (
              <span key={r} className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${run.round === r ? 'bg-rose-500/80 text-white shadow-[0_0_16px_rgba(244,63,94,0.7)]' : run.round > r ? 'bg-white/10 text-white/70' : 'text-white/30'}`}>
                R{r}
              </span>
            ))}
          </div>
          <span className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 font-mono text-xs text-white/60">{(elapsed / 1000).toFixed(1)}s</span>
          {!run.final && (
            <button onClick={onAbort} className="flex items-center gap-1.5 rounded-full border border-white/10 px-3 py-1.5 text-xs text-white/60 hover:border-rose-400/50 hover:text-rose-200">
              <Square size={11} /> Abort
            </button>
          )}
        </div>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          <div className="glass gborder relative overflow-hidden rounded-[28px] p-4 sm:p-6">
            <Stage run={run} />
          </div>
          <div className="glass rounded-[28px] p-5">
            <div className="flex items-center justify-between">
              <div className="label">Blueprint · Mastermind → Workhorse</div>
              <div className="font-mono text-xs text-white/50">
                {doneSteps}/{run.steps.length || 5}
              </div>
            </div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/5">
              <motion.div className="h-full rounded-full" style={{ background: 'linear-gradient(90deg,#8b5cf6,#22d3ee)' }} animate={{ width: `${(doneSteps / Math.max(1, run.steps.length || 5)) * 100}%` }} />
            </div>
            <div className="mt-4 grid gap-2">
              {run.steps.length === 0 &&
                Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-12 animate-pulse rounded-xl bg-white/[0.03]" style={{ animationDelay: `${i * 120}ms` }} />)}
              {run.steps.map((s, i) => {
                const st = run.stepState[s.id];
                return (
                  <motion.div key={s.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }} className={`flex items-start gap-3 rounded-xl border px-3 py-2.5 transition ${st === 'running' ? 'border-cyan-300/40 bg-cyan-400/[0.06]' : 'border-white/[0.05] bg-white/[0.02]'}`}>
                    <div className="mt-0.5">{st === 'done' ? <CheckCircle2 size={16} className="text-emerald-400" /> : st === 'running' ? <Loader2 size={16} className="animate-spin text-cyan-300" /> : <CircleDashed size={16} className="text-white/25" />}</div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold">
                          <span className="mr-2 font-mono text-xs text-white/30">0{i + 1}</span>
                          {s.title}
                        </span>
                        <span className="hidden text-[10px] uppercase tracking-wider text-cyan-200/60 sm:inline">→ Workhorse</span>
                      </div>
                      <div className="mt-0.5 text-xs text-white/45">{run.stepSummary[s.id] || s.description}</div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="space-y-5 lg:col-span-5">
          <div className="glass flex items-center justify-between gap-4 rounded-[28px] p-5">
            <Gauge value={run.score} size={170} label="Plan confidence" />
            <div className="space-y-3 text-right">
              <div>
                <div className="font-display text-2xl font-semibold text-rose-300">{run.issues.length}</div>
                <div className="label">Issues caught</div>
              </div>
              <div>
                <div className="font-display text-2xl font-semibold text-emerald-300">{resolved}</div>
                <div className="label">Fixed</div>
              </div>
              <div className="text-[11px] text-white/40">{run.mode === 'gemini' ? `Gemini · ${run.model ?? ''}` : run.mode === 'offline' ? 'Offline engine' : '…'}</div>
            </div>
          </div>

          <div className="glass rounded-[28px] p-5">
            <div className="flex items-center justify-between">
              <div className="label flex items-center gap-2" style={{ color: '#fda4af' }}>
                <Undo2 size={12} /> Devil’s Advocate findings
              </div>
              <span className="text-xs text-white/40">{run.issues.length - resolved} open</span>
            </div>
            <div className="mt-3 max-h-[360px] space-y-2 overflow-y-auto pr-1">
              <AnimatePresence>
                {sorted.map((i) => (
                  <IssueCard key={i.id} issue={i} compact={i.status === 'sent-back'} />
                ))}
              </AnimatePresence>
              {!run.issues.length && (
                <div className="rounded-2xl border border-dashed border-white/10 p-6 text-center text-xs text-white/35">
                  {run.status.devil.status === 'reviewing' ? 'Devil’s Advocate is tearing the draft apart…' : run.final ? 'Nothing to report — the draft passed every check.' : 'Devil’s Advocate is waiting for a draft to attack…'}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="glass rounded-[28px] p-5 lg:col-span-12">
          <div className="label mb-3">Agent comms · live transcript</div>
          <CommsLog log={run.log} />
        </div>
      </div>

      <AnimatePresence>
        {run.final && (
          <motion.div initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="fixed inset-x-0 bottom-6 z-40 flex justify-center px-4">
            <div className="glass-strong gborder flex flex-wrap items-center gap-4 rounded-3xl px-5 py-4 shadow-2xl">
              <CheckCircle2 className="text-emerald-400" />
              <div>
                <div className="font-display text-sm font-semibold">Plan signed off · {run.final.score}/100</div>
                <div className="text-xs text-white/50">
                  {run.final.issues.length} issues caught · {run.final.issues.filter((i) => i.status === 'resolved').length} fixed in {run.final.meta.rounds} round(s)
                </div>
              </div>
              <button onClick={onView} className="btn-primary flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold">
                Open the plan <ArrowRight size={15} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {run.error && <div className="mt-4 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">{run.error}</div>}
    </div>
  );
}
