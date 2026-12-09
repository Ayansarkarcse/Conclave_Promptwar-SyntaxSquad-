import { AnimatePresence, motion } from 'framer-motion';
import { useMemo, useState } from 'react';
import { Briefcase, CalendarDays, ChevronDown, Clock, Code2, GraduationCap, Heart, Minus, PartyPopper, Plus, Presentation, Sparkles, Users, Wand2, Zap, ShieldCheck, Layers } from 'lucide-react';
import type { Brief, Currency, EventType } from '../../../shared/types';
import { PROFILES } from '../../../shared/knowledge';
import { CURRENCY_SYMBOL, addDays, fmtMoney, todayISO } from '../../../shared/util';
import Orb from '../components/Orb';
import { AGENTS, AGENT_ORDER } from '../lib/agents';

const TYPES: { id: EventType; icon: typeof Heart }[] = [
  { id: 'college-fest', icon: GraduationCap },
  { id: 'workshop', icon: Presentation },
  { id: 'birthday', icon: PartyPopper },
  { id: 'wedding', icon: Heart },
  { id: 'corporate', icon: Briefcase },
  { id: 'hackathon', icon: Code2 },
  { id: 'custom', icon: Sparkles }
];

const PRIORITIES = ['Safety first', 'Wow factor', 'Cost-saving', 'Sustainability', 'Networking', 'Accessibility'];

const TEMPLATES: { label: string; emoji: string; brief: Partial<Brief> & { days: number } }[] = [
  { label: 'College Tech Fest · 500 · ₹3L', emoji: '🎓', brief: { eventType: 'college-fest', eventName: 'TechNova 2026', guests: 500, budget: 300000, currency: 'INR', venue: 'outdoor', durationHrs: 10, startTime: '09:00', vibe: 'Neon cyberpunk', days: 10 } },
  { label: 'Kid’s Birthday · 40 · ₹60K', emoji: '🎂', brief: { eventType: 'birthday', eventName: 'Aanya turns 7', guests: 40, budget: 60000, currency: 'INR', venue: 'hybrid', durationHrs: 4, startTime: '17:00', vibe: 'Jungle safari', days: 18 } },
  { label: 'AI Workshop · 80 · ₹1.2L', emoji: '🧠', brief: { eventType: 'workshop', eventName: 'GenAI Builders Bootcamp', guests: 80, budget: 120000, currency: 'INR', venue: 'indoor', durationHrs: 6, startTime: '10:00', vibe: 'Hands-on, minimal', days: 25 } },
  { label: '12h Hackathon · 200 · ₹5L', emoji: '💻', brief: { eventType: 'hackathon', eventName: 'BuildFest', guests: 200, budget: 500000, currency: 'INR', venue: 'indoor', durationHrs: 12, startTime: '09:00', vibe: 'High energy', days: 30 } },
  { label: 'Wedding · 250 · ₹15L', emoji: '💍', brief: { eventType: 'wedding', guests: 250, budget: 1500000, currency: 'INR', venue: 'outdoor', durationHrs: 8, startTime: '16:00', vibe: 'Royal pastel', days: 45 } },
  { label: 'Team Offsite · 60 · $18K', emoji: '🏝', brief: { eventType: 'corporate', eventName: 'Q1 Kickoff Offsite', guests: 60, budget: 18000, currency: 'USD', venue: 'hybrid', durationHrs: 8, startTime: '09:00', vibe: 'Beach retreat', days: 28 } }
];

const RANGE: Record<Currency, [number, number]> = { INR: [5000, 5000000], USD: [200, 200000], EUR: [200, 200000] };
const toSlider = (v: number, c: Currency) => {
  const [lo, hi] = RANGE[c];
  return (Math.log(Math.max(lo, v)) - Math.log(lo)) / (Math.log(hi) - Math.log(lo));
};
const fromSlider = (p: number, c: Currency) => {
  const [lo, hi] = RANGE[c];
  const raw = Math.exp(Math.log(lo) + p * (Math.log(hi) - Math.log(lo)));
  const step = raw > 100000 ? 5000 : raw > 10000 ? 500 : raw > 1000 ? 50 : 10;
  return Math.round(raw / step) * step;
};

export const defaultBrief = (): Brief => ({
  eventType: 'college-fest',
  eventName: '',
  date: addDays(todayISO(), 21),
  budget: 250000,
  guests: 300,
  currency: 'INR',
  city: '',
  venue: 'indoor',
  durationHrs: 8,
  startTime: '10:00',
  vibe: '',
  priorities: [],
  notes: ''
});

const words = ['Three', 'minds.'];
const words2 = ['One', 'flawless', 'event.'];

export default function BriefScreen({ brief, setBrief, onLaunch, engine }: { brief: Brief; setBrief: (b: Brief) => void; onLaunch: () => void; engine: string }) {
  const [advanced, setAdvanced] = useState(false);
  const set = <K extends keyof Brief>(k: K, v: Brief[K]) => setBrief({ ...brief, [k]: v });
  const perHead = useMemo(() => brief.budget / Math.max(1, brief.guests), [brief.budget, brief.guests]);
  const lead = useMemo(() => Math.round((new Date(`${brief.date}T12:00:00`).getTime() - new Date(`${todayISO()}T12:00:00`).getTime()) / 86400000), [brief.date]);
  const sliderPct = toSlider(brief.budget, brief.currency);

  const applyTemplate = (t: (typeof TEMPLATES)[number]) => {
    const { days, ...rest } = t.brief;
    setBrief({ ...defaultBrief(), ...rest, date: addDays(todayISO(), days) });
  };

  const pickType = (id: EventType) => {
    const p = PROFILES[id];
    setBrief({ ...brief, eventType: id, durationHrs: p.defaultDuration, startTime: p.defaultStart });
  };

  return (
    <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 overflow-x-clip px-5 pb-20 pt-8 lg:grid-cols-[1.05fr_1fr] lg:gap-14 lg:pt-14">
      {/* ---------------- Hero ---------------- */}
      <section className="relative min-w-0">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-white/70">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
          </span>
          Agentic event planning · {engine}
        </motion.div>
        <h1 className="mt-6 font-display text-[2.6rem] font-semibold leading-[1.02] tracking-tight sm:text-6xl xl:text-7xl">
          <span className="block">
            {words.map((w, i) => (
              <motion.span key={w} className="mr-[0.25em] inline-block" initial={{ opacity: 0, y: 40, filter: 'blur(12px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} transition={{ delay: 0.15 + i * 0.12, duration: 0.8, ease: [0.16, 1, 0.3, 1] }}>
                {w}
              </motion.span>
            ))}
          </span>
          <span className="block">
            {words2.map((w, i) => (
              <motion.span key={w} className="text-gradient mr-[0.25em] inline-block" initial={{ opacity: 0, y: 40, filter: 'blur(12px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} transition={{ delay: 0.45 + i * 0.12, duration: 0.8, ease: [0.16, 1, 0.3, 1] }}>
                {w}
              </motion.span>
            ))}
          </span>
        </h1>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.9 }} className="mt-6 max-w-xl text-lg leading-relaxed text-white/60">
          Tell us the event, date, budget and headcount. A <span className="text-violet-300">Mastermind</span> plans it, a <span className="text-cyan-300">Workhorse</span> builds it, and a <span className="text-rose-300">Devil’s Advocate</span> tears it apart until it’s bulletproof — schedule, budget and checklist, checked and ready to use.
        </motion.p>

        <div className="mt-10 grid gap-3 sm:grid-cols-3">
          {AGENT_ORDER.map((id, i) => (
            <motion.div key={id} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1 + i * 0.12, ease: [0.16, 1, 0.3, 1], duration: 0.7 }} whileHover={{ y: -4 }} className="glass group relative overflow-hidden rounded-3xl p-4">
              <div className="absolute inset-x-0 top-0 h-px" style={{ background: `linear-gradient(90deg, transparent, ${AGENTS[id].color}, transparent)` }} />
              <Orb agent={id} size={74} active={false} />
              <div className="mt-3 font-display text-sm font-semibold" style={{ color: AGENTS[id].color2 }}>
                {AGENTS[id].name}
              </div>
              <div className="mt-1 text-xs leading-relaxed text-white/50">{AGENTS[id].motto}</div>
            </motion.div>
          ))}
        </div>

        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.5 }} className="mt-8 flex flex-wrap gap-x-8 gap-y-3 text-sm text-white/50">
          <span className="flex items-center gap-2">
            <Layers size={15} className="text-violet-300" /> 5 workstreams
          </span>
          <span className="flex items-center gap-2">
            <ShieldCheck size={15} className="text-rose-300" /> 14 automated checks
          </span>
          <span className="flex items-center gap-2">
            <Zap size={15} className="text-cyan-300" /> Up to 3 review rounds
          </span>
        </motion.div>
      </section>

      {/* ---------------- Brief form ---------------- */}
      <motion.section initial={{ opacity: 0, y: 30, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ delay: 0.3, duration: 0.9, ease: [0.16, 1, 0.3, 1] }} className="glass gborder relative min-w-0 rounded-[28px] p-5 sm:p-7">
        <div className="flex items-center justify-between">
          <div>
            <div className="label">Mission brief</div>
            <div className="mt-1 font-display text-xl font-semibold">What are we planning?</div>
          </div>
          <Wand2 className="text-violet-300" size={20} />
        </div>

        <div className="no-scrollbar -mx-1 mt-4 flex gap-2 overflow-x-auto px-1 pb-1">
          {TEMPLATES.map((t) => (
            <button key={t.label} onClick={() => applyTemplate(t)} className="shrink-0 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs text-white/70 transition hover:border-violet-400/50 hover:bg-violet-500/10 hover:text-white">
              {t.emoji} {t.label}
            </button>
          ))}
        </div>

        <div className="mt-5 grid grid-cols-4 gap-2 sm:grid-cols-7">
          {TYPES.map(({ id, icon: Icon }) => {
            const on = brief.eventType === id;
            return (
              <button key={id} onClick={() => pickType(id)} className={`relative flex flex-col items-center gap-1.5 rounded-2xl border px-1 py-3 text-[10.5px] font-medium transition ${on ? 'border-transparent text-white' : 'border-white/[0.07] bg-white/[0.02] text-white/55 hover:border-white/20 hover:text-white'}`}>
                {on && <motion.span layoutId="type-pill" className="absolute inset-0 rounded-2xl" style={{ background: 'linear-gradient(140deg, rgba(139,92,246,0.35), rgba(34,211,238,0.18))', boxShadow: '0 0 0 1px rgba(167,139,250,0.6) inset, 0 8px 30px -8px rgba(139,92,246,0.7)' }} transition={{ type: 'spring', stiffness: 380, damping: 30 }} />}
                <Icon size={18} className="relative" />
                <span className="relative text-center leading-tight">{PROFILES[id].label.replace(' Party', '').replace(' Offsite', '')}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="sm:col-span-2">
            <span className="label">Event name (optional)</span>
            <input className="field mt-2" placeholder={`e.g. ${PROFILES[brief.eventType].label} 2026`} value={brief.eventName ?? ''} onChange={(e) => set('eventName', e.target.value)} />
          </label>
          <label>
            <span className="label flex items-center gap-1.5">
              <CalendarDays size={12} /> Date
            </span>
            <input type="date" className="field mt-2" value={brief.date} min={todayISO()} onChange={(e) => set('date', e.target.value)} />
            <span className={`mt-1.5 block text-xs ${lead < 0 ? 'text-rose-400' : lead < 14 ? 'text-amber-300' : 'text-white/40'}`}>{lead < 0 ? 'Date is in the past' : lead === 0 ? 'Today!' : `${lead} days to go${lead < 14 ? ' · tight runway' : ''}`}</span>
          </label>
          <label>
            <span className="label flex items-center gap-1.5">
              <Clock size={12} /> Start time
            </span>
            <input type="time" className="field mt-2" value={brief.startTime} onChange={(e) => set('startTime', e.target.value)} />
            <span className="mt-1.5 block text-xs text-white/40">{brief.durationHrs}h venue slot</span>
          </label>
        </div>

        {/* Budget */}
        <div className="mt-5 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
          <div className="flex items-center justify-between gap-3">
            <span className="label">Total budget</span>
            <div className="flex rounded-full border border-white/10 p-0.5 text-xs">
              {(['INR', 'USD', 'EUR'] as Currency[]).map((c) => (
                <button key={c} onClick={() => setBrief({ ...brief, currency: c, budget: c === brief.currency ? brief.budget : c === 'INR' ? Math.round(brief.budget * 30) : brief.currency === 'INR' ? Math.round(brief.budget / 30) : brief.budget })} className={`rounded-full px-2.5 py-1 transition ${brief.currency === c ? 'bg-white text-black' : 'text-white/60 hover:text-white'}`}>
                  {CURRENCY_SYMBOL[c]} {c}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-display text-3xl text-white/40">{CURRENCY_SYMBOL[brief.currency]}</span>
            <input inputMode="numeric" className="w-full bg-transparent font-display text-3xl font-semibold outline-none" value={brief.budget.toLocaleString(brief.currency === 'INR' ? 'en-IN' : 'en-US')} onChange={(e) => set('budget', Number(e.target.value.replace(/[^0-9]/g, '')) || 0)} />
          </div>
          <input type="range" className="range mt-3 w-full" min={0} max={1000} value={Math.round(sliderPct * 1000)} style={{ ['--fill' as string]: `${sliderPct * 100}%` }} onChange={(e) => set('budget', fromSlider(Number(e.target.value) / 1000, brief.currency))} />
          <div className="mt-2 flex justify-between text-xs text-white/40">
            <span>{fmtMoney(perHead, brief.currency)} per guest</span>
            <span>{fmtMoney(brief.budget, brief.currency, true)}</span>
          </div>
        </div>

        {/* Guests */}
        <div className="mt-4 flex items-center justify-between gap-4 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
          <div>
            <span className="label flex items-center gap-1.5">
              <Users size={12} /> Guests
            </span>
            <input inputMode="numeric" className="mt-1 w-28 bg-transparent font-display text-3xl font-semibold outline-none" value={brief.guests} onChange={(e) => set('guests', Number(e.target.value.replace(/[^0-9]/g, '')) || 0)} />
          </div>
          <div className="flex items-center gap-2">
            {[-50, -10].map((d) => (
              <button key={d} onClick={() => set('guests', Math.max(2, brief.guests + d))} className="grid h-10 min-w-10 place-items-center rounded-xl border border-white/10 px-2 text-xs text-white/70 hover:bg-white/10">
                {d === -10 ? <Minus size={15} /> : d}
              </button>
            ))}
            {[10, 50].map((d) => (
              <button key={d} onClick={() => set('guests', brief.guests + d)} className="grid h-10 min-w-10 place-items-center rounded-xl border border-white/10 px-2 text-xs text-white/70 hover:bg-white/10">
                {d === 10 ? <Plus size={15} /> : `+${d}`}
              </button>
            ))}
          </div>
        </div>

        {/* Advanced */}
        <button onClick={() => setAdvanced((a) => !a)} className="mt-4 flex w-full items-center justify-between rounded-xl px-1 py-2 text-sm text-white/60 hover:text-white">
          <span>Fine-tune: venue, duration, city, vibe & priorities</span>
          <ChevronDown size={16} className={`transition ${advanced ? 'rotate-180' : ''}`} />
        </button>
        <AnimatePresence initial={false}>
          {advanced && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
              <div className="grid gap-4 pb-2 pt-2 sm:grid-cols-2">
                <div>
                  <span className="label">Venue</span>
                  <div className="mt-2 flex rounded-xl border border-white/10 p-1">
                    {(['indoor', 'outdoor', 'hybrid'] as const).map((v) => (
                      <button key={v} onClick={() => set('venue', v)} className={`flex-1 rounded-lg py-2 text-xs capitalize transition ${brief.venue === v ? 'bg-white/15 text-white' : 'text-white/50 hover:text-white'}`}>
                        {v}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <span className="label">Duration · {brief.durationHrs}h</span>
                  <input type="range" className="range mt-5 w-full" min={1} max={16} value={brief.durationHrs} style={{ ['--fill' as string]: `${((brief.durationHrs - 1) / 15) * 100}%` }} onChange={(e) => set('durationHrs', Number(e.target.value))} />
                </div>
                <label>
                  <span className="label">City</span>
                  <input className="field mt-2" placeholder="e.g. Bengaluru" value={brief.city ?? ''} onChange={(e) => set('city', e.target.value)} />
                </label>
                <label>
                  <span className="label">Vibe / theme</span>
                  <input className="field mt-2" placeholder="e.g. Neon cyberpunk" value={brief.vibe ?? ''} onChange={(e) => set('vibe', e.target.value)} />
                </label>
                <div className="sm:col-span-2">
                  <span className="label">Priorities</span>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {PRIORITIES.map((p) => {
                      const on = brief.priorities?.includes(p);
                      return (
                        <button key={p} onClick={() => set('priorities', on ? brief.priorities!.filter((x) => x !== p) : [...(brief.priorities ?? []), p])} className={`rounded-full border px-3 py-1.5 text-xs transition ${on ? 'border-cyan-300/60 bg-cyan-400/15 text-cyan-100' : 'border-white/10 text-white/55 hover:text-white'}`}>
                          {p}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <label className="sm:col-span-2">
                  <span className="label">Anything else the agents should know?</span>
                  <textarea className="field mt-2 min-h-20 resize-none" placeholder="e.g. Chief guest arrives at 11, need a vegetarian-only menu" value={brief.notes ?? ''} onChange={(e) => set('notes', e.target.value)} />
                </label>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <motion.button whileTap={{ scale: 0.98 }} onClick={onLaunch} disabled={brief.budget <= 0 || brief.guests <= 0} className="btn-primary mt-5 flex w-full items-center justify-center gap-3 rounded-2xl py-4 font-display text-base font-semibold text-white disabled:opacity-40">
          <Sparkles size={18} />
          Convene the agents
          <kbd className="hidden rounded-md bg-black/25 px-1.5 py-0.5 font-mono text-[10px] sm:inline">⌘ ↵</kbd>
        </motion.button>
        <p className="mt-3 text-center text-xs text-white/35">Mastermind → Workhorse → Devil’s Advocate · live review loop</p>
      </motion.section>
    </div>
  );
}
