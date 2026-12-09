import { motion } from 'framer-motion';
import type { FinalResult } from '../../../shared/types';
import { IssueCard } from '../screens/MissionControl';

const LV = ['low', 'medium', 'high'] as const;

export default function Risks({ r }: { r: FinalResult }) {
  const fixed = r.issues.filter((i) => i.status === 'resolved');
  const residual = r.issues.filter((i) => i.status !== 'resolved');
  const cell = (l: string, im: string) => r.plan.risks.filter((x) => x.likelihood === l && x.impact === im);
  const heat = (li: number, ii: number) => {
    const s = li + ii;
    return s >= 4 ? 'rgba(244,63,94,0.22)' : s >= 2 ? 'rgba(245,158,11,0.16)' : 'rgba(52,211,153,0.1)';
  };
  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="glass rounded-3xl p-5 lg:col-span-7">
        <div className="flex items-center justify-between">
          <div className="label">Caught & fixed by the review loop</div>
          <span className="rounded-full bg-emerald-400/10 px-2.5 py-1 text-xs text-emerald-200">{fixed.length} fixed</span>
        </div>
        <div className="mt-4 space-y-2">
          {fixed.map((i) => (
            <IssueCard key={i.id} issue={i} />
          ))}
          {!fixed.length && <div className="text-sm text-white/40">The first draft passed every check.</div>}
        </div>
        {residual.length > 0 && (
          <>
            <div className="label mt-6">Residual — for your judgement</div>
            <div className="mt-3 space-y-2">
              {residual.map((i) => (
                <IssueCard key={i.id} issue={i} />
              ))}
            </div>
          </>
        )}
      </div>
      <div className="space-y-5 lg:col-span-5">
        <div className="glass rounded-3xl p-5">
          <div className="label">Risk matrix</div>
          <div className="mt-4 grid grid-cols-[auto_1fr_1fr_1fr] gap-1.5 text-[10px]">
            <div />
            {LV.map((l) => (
              <div key={l} className="text-center uppercase tracking-wider text-white/40">
                {l} impact
              </div>
            ))}
            {[...LV].reverse().map((l, ri) => (
              <div key={l} className="contents">
                <div className="flex items-center pr-1 uppercase tracking-wider text-white/40 [writing-mode:vertical-rl] rotate-180">{l}</div>
                {LV.map((im, ii) => (
                  <div key={im} className="flex min-h-20 flex-wrap content-start gap-1 rounded-xl p-1.5" style={{ background: heat(2 - ri, ii) }}>
                    {cell(l, im).map((x) => (
                      <motion.span key={x.id} initial={{ scale: 0 }} animate={{ scale: 1 }} className="rounded-md bg-black/40 px-1.5 py-0.5 text-[10px] leading-tight text-white/80" title={x.mitigation}>
                        {x.risk.length > 38 ? `${x.risk.slice(0, 36)}…` : x.risk}
                      </motion.span>
                    ))}
                  </div>
                ))}
              </div>
            ))}
          </div>
          <div className="mt-2 text-right text-[10px] uppercase tracking-wider text-white/30">↑ likelihood</div>
        </div>
        <div className="glass rounded-3xl p-5">
          <div className="label">Mitigation playbook</div>
          <div className="mt-3 space-y-3">
            {r.plan.risks.map((x) => (
              <div key={x.id} className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="text-[13px] font-semibold">{x.risk}</div>
                  <span className={`shrink-0 rounded-md px-1.5 py-0.5 text-[9px] uppercase tracking-wider ${x.impact === 'high' ? 'bg-rose-500/15 text-rose-200' : x.impact === 'medium' ? 'bg-amber-500/15 text-amber-200' : 'bg-emerald-500/10 text-emerald-200'}`}>{x.impact}</span>
                </div>
                <div className="mt-1 text-xs text-white/55">↳ {x.mitigation}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
