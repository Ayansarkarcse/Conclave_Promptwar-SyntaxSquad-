import { motion } from 'framer-motion';
import type { AgentId } from '../../../shared/types';
import { AGENTS } from '../lib/agents';

interface Props {
  agent: AgentId;
  size?: number;
  active?: boolean;
  done?: boolean;
  dim?: boolean;
}

/** A living "core" for each agent: layered gradients, orbit rings and a pulse when active. */
export default function Orb({ agent, size = 120, active = false, done = false, dim = false }: Props) {
  const a = AGENTS[agent];
  const Icon = a.icon;
  return (
    <motion.div
      className="relative grid place-items-center"
      style={{ width: size, height: size }}
      animate={{ scale: active ? 1.08 : 1, opacity: dim ? 0.45 : 1 }}
      transition={{ type: 'spring', stiffness: 160, damping: 16 }}
    >
      {active && (
        <>
          <span className="animate-ping-soft absolute inset-0 rounded-full" style={{ border: `2px solid ${a.color}` }} />
          <span className="animate-ping-soft absolute inset-0 rounded-full" style={{ border: `1px solid ${a.color2}`, animationDelay: '0.7s' }} />
        </>
      )}
      <div className="absolute inset-[-18%] rounded-full blur-2xl transition-opacity duration-700" style={{ background: `radial-gradient(circle, ${a.glow}, transparent 65%)`, opacity: active ? 1 : 0.45 }} />
      <div className="animate-spin-slow absolute inset-0 rounded-full" style={{ border: '1px dashed rgba(255,255,255,0.18)' }}>
        <span className="absolute -top-1 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full" style={{ background: a.color2, boxShadow: `0 0 12px ${a.color}` }} />
      </div>
      <div className="animate-spin-rev absolute inset-[9%] rounded-full" style={{ border: `1px solid ${a.color}55`, borderTopColor: a.color2 }} />
      <div
        className="animate-breathe relative grid place-items-center rounded-full"
        style={{
          width: size * 0.62,
          height: size * 0.62,
          background: `radial-gradient(circle at 32% 28%, ${a.color2}, ${a.color} 45%, #0b0b14 100%)`,
          boxShadow: `0 0 ${active ? 60 : 30}px ${a.glow}, inset 0 -8px 24px rgba(0,0,0,0.55), inset 0 4px 14px rgba(255,255,255,0.35)`
        }}
      >
        <Icon size={size * 0.24} strokeWidth={1.8} className="text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.5)]" />
        {done && (
          <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className="absolute -bottom-1 -right-1 grid h-6 w-6 place-items-center rounded-full bg-emerald-400 text-[11px] font-bold text-black shadow-[0_0_16px_rgba(52,211,153,0.8)]">
            ✓
          </motion.span>
        )}
      </div>
    </motion.div>
  );
}
