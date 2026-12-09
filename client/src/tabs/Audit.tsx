import { useState } from 'react';
import type { AgentId, FinalResult } from '../../../shared/types';
import { AGENTS, AGENT_ORDER } from '../lib/agents';

export default function Audit({ r }: { r: FinalResult }) {
  const [who, setWho] = useState<AgentId | 'all'>('all');
  const log = r.log.filter((e) => who === 'all' || e.from === who);
  return (
    <div className="glass rounded-3xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="label">Audit trail</div>
          <div className="mt-1 text-sm text-white/50">
            Every message the agents exchanged · {r.log.length} entries · {(r.meta.durationMs / 1000).toFixed(1)}s · {r.meta.mode === 'gemini' ? `Gemini ${r.meta.model}` : 'offline engine'}
          </div>
        </div>
        <div className="flex gap-1.5">
          {(['all', ...AGENT_ORDER] as const).map((a) => (
            <button key={a} onClick={() => setWho(a)} className={`rounded-full border px-3 py-1.5 text-xs transition ${who === a ? 'border-white/40 bg-white/10 text-white' : 'border-white/10 text-white/50 hover:text-white'}`}>
              {a === 'all' ? 'All' : AGENTS[a].name}
            </button>
          ))}
        </div>
      </div>
      <ol className="relative mt-5 space-y-3 border-l border-white/10 pl-5">
        {log.map((e) => {
          const c = e.from === 'system' ? '#94a3b8' : AGENTS[e.from].color;
          return (
            <li key={e.id} className="relative">
              <span className="absolute -left-[26px] top-1.5 h-2.5 w-2.5 rounded-full" style={{ background: c, boxShadow: `0 0 10px ${c}` }} />
              <div className="flex flex-wrap items-baseline gap-2 text-xs">
                <span className="font-semibold" style={{ color: c }}>
                  {e.from === 'system' ? 'System' : AGENTS[e.from].name}
                </span>
                {e.to && e.to !== 'user' && <span className="text-white/35">→ {AGENTS[e.to].name}</span>}
                <span className="font-mono text-white/25">+{(e.t / 1000).toFixed(1)}s</span>
              </div>
              <div className={`mt-0.5 text-sm ${e.tone === 'alert' ? 'text-rose-100/90' : e.tone === 'success' ? 'text-emerald-100/90' : 'text-white/70'}`}>{e.text}</div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
