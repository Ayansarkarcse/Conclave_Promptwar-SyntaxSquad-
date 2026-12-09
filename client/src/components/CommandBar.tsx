import { AnimatePresence, motion } from 'framer-motion';
import { useState } from 'react';
import { ArrowRight, Loader2, Sparkles, Undo2 } from 'lucide-react';
import type { FinalResult } from '../../../shared/types';
import { describeEdits, parseCommand, refineResult, type RefineOutcome } from '../../../shared/refine';
import { AGENTS } from '../lib/agents';

const SUGGEST = ['cut decor by 20%', 'move lunch to 2 pm', 'add a photo booth', 'guests now 400', 'make it outdoor', 'budget 3L'];

type Line = { agent: 'mastermind' | 'workhorse' | 'devil'; text: string };
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default function CommandBar({ r, version, canUndo, onApply, onUndo }: { r: FinalResult; version: number; canUndo: boolean; onApply: (next: FinalResult) => void; onUndo: () => void }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [lines, setLines] = useState<Line[]>([]);
  const [out, setOut] = useState<RefineOutcome | null>(null);

  const run = async (cmd: string) => {
    const command = cmd.trim();
    if (!command || busy) return;
    setBusy(true);
    setOut(null);
    setLines([]);
    const push = async (l: Line, ms = 520) => {
      setLines((x) => [...x, l]);
      await wait(ms);
    };
    const edits = parseCommand(command);
    await push({ agent: 'mastermind', text: edits.length ? `Understood: ${describeEdits(edits)}.` : 'I could not map that to a plan change. Try: "cut decor by 20%", "move dinner to 8 pm", "add a photo booth", "guests now 400".' });
    if (!edits.length) {
      setBusy(false);
      return;
    }
    const o = refineResult(r, edits, command);
    await push({ agent: 'workhorse', text: o.understood.length ? `Applied ${o.understood.length} change${o.understood.length > 1 ? 's' : ''}.` : 'Nothing matched in the plan.' });
    await push({ agent: 'devil', text: o.fixes.length ? `Re-ran every check — caught ${o.fixes.length} knock-on issue${o.fixes.length > 1 ? 's' : ''} and sent ${o.fixes.length > 1 ? 'them' : 'it'} back. Fixed.` : 'Re-ran every check. Nothing broke.' }, 600);
    await push({ agent: 'mastermind', text: `Revision v${version + 1} signed off · confidence ${o.result.score}/100.` }, 200);
    setOut(o);
    if (o.understood.length) onApply(o.result);
    setText('');
    setBusy(false);
  };

  return (
    <div className="glass gborder relative mt-6 rounded-3xl p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="label flex items-center gap-1.5">
          <Sparkles size={12} className="text-violet-300" /> Command the Conclave
        </div>
        <span className="rounded-full bg-white/5 px-2 py-0.5 font-mono text-[10.5px] text-white/50">v{version}</span>
        {canUndo && (
          <button onClick={onUndo} className="flex items-center gap-1 rounded-full border border-white/10 px-2 py-0.5 text-[11px] text-white/60 transition hover:text-white">
            <Undo2 size={11} /> Undo
          </button>
        )}
        <span className="ml-auto hidden text-[11px] text-white/35 sm:block">Change anything in plain English — the trio re-plans and re-verifies.</span>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(text);
        }}
        className="mt-3 flex gap-2"
      >
        <input value={text} onChange={(e) => setText(e.target.value)} disabled={busy} placeholder='e.g. "cut decor by 20% and move lunch to 2 pm"' className="field flex-1 !py-2.5 text-sm" />
        <button type="submit" disabled={busy || !text.trim()} className="btn-primary flex items-center gap-1.5 rounded-xl px-4 text-sm font-semibold disabled:opacity-40">
          {busy ? <Loader2 size={15} className="animate-spin" /> : <ArrowRight size={15} />} Apply
        </button>
      </form>
      <div className="no-scrollbar mt-2.5 flex gap-1.5 overflow-x-auto">
        {SUGGEST.map((s) => (
          <button key={s} disabled={busy} onClick={() => run(s)} className="shrink-0 rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[11px] text-white/55 transition hover:border-violet-400/40 hover:text-white">
            {s}
          </button>
        ))}
      </div>
      <AnimatePresence>
        {lines.length > 0 && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <div className="mt-4 grid gap-4 lg:grid-cols-2">
              <div className="space-y-1.5">
                {lines.map((l, i) => (
                  <motion.div key={i} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} className="flex items-start gap-2 text-[12.5px]">
                    <span className="mt-1 h-2 w-2 shrink-0 rounded-full" style={{ background: AGENTS[l.agent].color, boxShadow: `0 0 8px ${AGENTS[l.agent].color}` }} />
                    <span>
                      <b className="font-semibold" style={{ color: AGENTS[l.agent].color }}>
                        {AGENTS[l.agent].name}
                      </b>{' '}
                      <span className="text-white/70">{l.text}</span>
                    </span>
                  </motion.div>
                ))}
              </div>
              {out && (
                <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-1.5">
                  {out.changes.map((c, i) => (
                    <div key={`c${i}`} className={`rounded-lg px-2.5 py-1.5 font-mono text-[11.5px] ${c.startsWith('⚠') ? 'bg-amber-400/10 text-amber-200' : 'bg-cyan-400/10 text-cyan-100'}`}>
                      {c}
                    </div>
                  ))}
                  {out.fixes.map((f, i) => (
                    <div key={`f${i}`} className="rounded-lg bg-rose-500/10 px-2.5 py-1.5 text-[11.5px] text-rose-100">
                      <b>DA fix:</b> {f.title}
                      {f.before && f.after ? (
                        <span className="font-mono text-white/60">
                          {' '}
                          · {f.before} → {f.after}
                        </span>
                      ) : null}
                    </div>
                  ))}
                  <div className="text-[11px] text-white/45">
                    Confidence {out.scoreBefore} → <b className="text-emerald-300">{out.result.score}</b>
                  </div>
                </motion.div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
