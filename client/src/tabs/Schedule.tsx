import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import type { FinalResult, ScheduleSlot } from '../../../shared/types';
import { fmtMin, fmtMin12, toMin } from '../../../shared/util';

const KIND: Record<string, { c: string; label: string }> = {
  core: { c: '#8b5cf6', label: 'Programme' },
  meal: { c: '#f59e0b', label: 'Meal' },
  ceremony: { c: '#f43f5e', label: 'Ceremony' },
  ops: { c: '#22d3ee', label: 'Operations' },
  buffer: { c: '#64748b', label: 'Buffer' }
};

function Countdown({ date, start }: { date: string; start: number }) {
  const target = new Date(`${date}T${fmtMin(start)}:00`).getTime();
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const diff = Math.max(0, target - now);
  const parts = [
    { v: Math.floor(diff / 86400000), l: 'days' },
    { v: Math.floor((diff / 3600000) % 24), l: 'hrs' },
    { v: Math.floor((diff / 60000) % 60), l: 'min' },
    { v: Math.floor((diff / 1000) % 60), l: 'sec' }
  ];
  return (
    <div className="flex gap-2">
      {parts.map((p) => (
        <div key={p.l} className="min-w-16 rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-2 text-center">
          <div className="font-display text-2xl font-semibold tabular-nums">{String(p.v).padStart(2, '0')}</div>
          <div className="label !text-[9px]">{p.l}</div>
        </div>
      ))}
    </div>
  );
}

export default function Schedule({ r }: { r: FinalResult }) {
  const slots: ScheduleSlot[] = [...r.plan.schedule].sort((a, b) => a.start - b.start);
  const venueStart = toMin(r.brief.startTime);
  const venueEnd = venueStart + r.brief.durationHrs * 60;
  const lo = Math.min(venueStart, ...slots.map((s) => s.start));
  const hi = Math.max(venueEnd, ...slots.map((s) => s.end));
  const span = Math.max(60, hi - lo);
  const hours: number[] = [];
  for (let h = Math.ceil(lo / 60) * 60; h <= hi; h += 60) hours.push(h);
  const clashes = slots.filter((s, i) => i > 0 && s.start < slots[i - 1].end).length;
  const pct = (m: number) => ((m - lo) / span) * 100;
  return (
    <div className="space-y-5">
      <div className="glass flex flex-wrap items-center justify-between gap-4 rounded-3xl p-5">
        <div>
          <div className="label">Event day run-of-show</div>
          <div className="mt-1 font-display text-xl font-semibold">
            {new Date(`${r.brief.date}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
          </div>
          <div className="mt-1 text-sm text-white/45">
            Venue slot {fmtMin12(venueStart)} – {fmtMin12(venueEnd)} · {slots.length} segments · {clashes} clash{clashes === 1 ? '' : 'es'}
          </div>
        </div>
        <Countdown date={r.brief.date} start={slots[0]?.start ?? venueStart} />
      </div>

      <div className="glass overflow-x-auto rounded-3xl p-5">
        <div className="min-w-[760px]">
          <div className="relative ml-[220px] h-6">
            {hours.map((h) => (
              <span key={h} className="absolute -translate-x-1/2 font-mono text-[10px] text-white/40" style={{ left: `${pct(h)}%` }}>
                {fmtMin(h)}
              </span>
            ))}
          </div>
          <div className="relative">
            <div className="pointer-events-none absolute inset-y-0 left-[220px] right-0">
              {hours.map((h) => (
                <div key={h} className="absolute inset-y-0 w-px bg-white/[0.06]" style={{ left: `${pct(h)}%` }} />
              ))}
              <div className="absolute inset-y-0 rounded-lg border border-dashed border-emerald-400/25 bg-emerald-400/[0.03]" style={{ left: `${pct(venueStart)}%`, width: `${pct(venueEnd) - pct(venueStart)}%` }} />
            </div>
            {slots.map((s, i) => {
              const k = KIND[s.kind ?? 'core'] ?? KIND.core;
              return (
                <div key={s.id} className="group relative flex h-12 items-center">
                  <div className="w-[220px] shrink-0 pr-4">
                    <div className="truncate text-[13px] font-semibold">{s.title}</div>
                    <div className="truncate text-[11px] text-white/40">{s.owner}</div>
                  </div>
                  <div className="relative h-full flex-1">
                    <motion.div
                      initial={{ scaleX: 0, opacity: 0 }}
                      animate={{ scaleX: 1, opacity: 1 }}
                      transition={{ delay: i * 0.06, duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                      className="absolute top-2 flex h-8 origin-left items-center overflow-hidden rounded-lg px-2 text-[11px] font-medium text-white"
                      style={{ left: `${pct(s.start)}%`, width: `${pct(s.end) - pct(s.start)}%`, background: `linear-gradient(90deg, ${k.c}cc, ${k.c}66)`, boxShadow: `0 0 18px -4px ${k.c}` }}
                      title={`${s.title} · ${fmtMin(s.start)}–${fmtMin(s.end)}`}
                    >
                      <span className="truncate font-mono">
                        {fmtMin(s.start)}–{fmtMin(s.end)}
                      </span>
                    </motion.div>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-4 flex flex-wrap gap-4 pl-[220px] text-[11px] text-white/50">
            {Object.entries(KIND)
              .filter(([k]) => slots.some((s) => (s.kind ?? 'core') === k))
              .map(([k, v]) => (
                <span key={k} className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ background: v.c }} /> {v.label}
                </span>
              ))}
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-4 rounded-sm border border-dashed border-emerald-400/50" /> Venue booking
            </span>
          </div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {slots.map((s, i) => {
          const k = KIND[s.kind ?? 'core'] ?? KIND.core;
          const gap = i > 0 ? s.start - slots[i - 1].end : 0;
          return (
            <motion.div key={s.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 + i * 0.04 }} className="glass rounded-2xl p-4">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs" style={{ color: k.c }}>
                  {fmtMin12(s.start)} → {fmtMin12(s.end)}
                </span>
                <span className="text-[10px] text-white/40">{s.end - s.start} min</span>
              </div>
              <div className="mt-1.5 font-semibold">{s.title}</div>
              <div className="mt-0.5 text-xs text-white/45">
                Owner: {s.owner}
                {gap > 0 && ` · ${gap}-min changeover before`}
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
