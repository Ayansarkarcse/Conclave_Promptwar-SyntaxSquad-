import { animate, motion, useMotionValue, useTransform } from 'framer-motion';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { CheckCircle2, Info, TriangleAlert, X } from 'lucide-react';

export function CountUp({ value, format = (n: number) => Math.round(n).toLocaleString(), duration = 1.2 }: { value: number; format?: (n: number) => string; duration?: number }) {
  const mv = useMotionValue(0);
  const [text, setText] = useState(format(0));
  useEffect(() => {
    const ctrl = animate(mv, value, { duration, ease: [0.16, 1, 0.3, 1], onUpdate: (v) => setText(format(v)) });
    return () => ctrl.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return <span>{text}</span>;
}

/** Arc gauge for the confidence score. */
export function Gauge({ value, size = 180, label = 'Confidence' }: { value: number; size?: number; label?: string }) {
  const r = size / 2 - 14;
  const c = Math.PI * r;
  const mv = useMotionValue(0);
  const dash = useTransform(mv, (v) => `${(v / 100) * c} ${c}`);
  useEffect(() => {
    const ctrl = animate(mv, value, { duration: 1.4, ease: [0.16, 1, 0.3, 1] });
    return () => ctrl.stop();
  }, [value, mv]);
  const color = value >= 85 ? '#34d399' : value >= 60 ? '#f59e0b' : '#f43f5e';
  return (
    <div className="relative" style={{ width: size, height: size / 2 + 26 }}>
      <svg width={size} height={size / 2 + 14} viewBox={`0 0 ${size} ${size / 2 + 14}`}>
        <defs>
          <linearGradient id="gauge-g" x1="0" x2="1">
            <stop offset="0" stopColor="#f43f5e" />
            <stop offset="0.5" stopColor="#8b5cf6" />
            <stop offset="1" stopColor="#22d3ee" />
          </linearGradient>
        </defs>
        <path d={`M14 ${size / 2} A ${r} ${r} 0 0 1 ${size - 14} ${size / 2}`} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="10" strokeLinecap="round" />
        <motion.path d={`M14 ${size / 2} A ${r} ${r} 0 0 1 ${size - 14} ${size / 2}`} fill="none" stroke="url(#gauge-g)" strokeWidth="10" strokeLinecap="round" style={{ strokeDasharray: dash, filter: `drop-shadow(0 0 8px ${color})` }} />
      </svg>
      <div className="absolute inset-x-0 bottom-0 text-center">
        <div className="font-display text-4xl font-semibold" style={{ color }}>
          <CountUp value={value} />
        </div>
        <div className="label mt-0.5">{label}</div>
      </div>
    </div>
  );
}

export function Ring({ pct, size = 56, stroke = 6, color = '#22d3ee', children }: { pct: number; size?: number; stroke?: number; color?: string; children?: ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={stroke} />
        <motion.circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - Math.min(1, Math.max(0, pct))) }} transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }} style={{ filter: `drop-shadow(0 0 6px ${color})` }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  );
}

export function Panel({ children, className = '', glow = false }: { children: ReactNode; className?: string; glow?: boolean }) {
  return <div className={`glass rounded-3xl ${glow ? 'gborder' : ''} ${className}`}>{children}</div>;
}

export const sevColor = (s: string) => (s === 'critical' ? '#f43f5e' : s === 'warning' ? '#f59e0b' : '#38bdf8');

// ---------------------------------------------------------------- Toasts
type Toast = { id: number; text: string; tone: 'ok' | 'info' | 'warn' };
const ToastCtx = createContext<(text: string, tone?: Toast['tone']) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((text: string, tone: Toast['tone'] = 'ok') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed bottom-6 left-1/2 z-[100] flex -translate-x-1/2 flex-col items-center gap-2">
        {toasts.map((t) => {
          const Icon = t.tone === 'ok' ? CheckCircle2 : t.tone === 'warn' ? TriangleAlert : Info;
          return (
            <motion.div key={t.id} initial={{ opacity: 0, y: 20, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} className="glass-strong pointer-events-auto flex items-center gap-3 rounded-2xl px-4 py-3 text-sm shadow-2xl">
              <Icon size={16} className={t.tone === 'ok' ? 'text-emerald-400' : t.tone === 'warn' ? 'text-amber-400' : 'text-cyan-300'} />
              <span>{t.text}</span>
              <button onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))} className="text-white/40 hover:text-white">
                <X size={14} />
              </button>
            </motion.div>
          );
        })}
      </div>
    </ToastCtx.Provider>
  );
}
