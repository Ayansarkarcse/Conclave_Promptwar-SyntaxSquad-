import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CornerDownLeft, Search } from 'lucide-react';

export interface Command {
  id: string;
  label: string;
  hint?: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  run: () => void;
}

export default function CommandPalette({ open, onClose, commands }: { open: boolean; onClose: () => void; commands: Command[] }) {
  const [q, setQ] = useState('');
  const [idx, setIdx] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useMemo(() => commands.filter((c) => c.label.toLowerCase().includes(q.toLowerCase())), [commands, q]);
  useEffect(() => {
    if (open) {
      setQ('');
      setIdx(0);
      setTimeout(() => input.current?.focus(), 30);
    }
  }, [open]);
  useEffect(() => setIdx(0), [q]);
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') (e.preventDefault(), setIdx((i) => Math.min(list.length - 1, i + 1)));
    if (e.key === 'ArrowUp') (e.preventDefault(), setIdx((i) => Math.max(0, i - 1)));
    if (e.key === 'Enter' && list[idx]) (list[idx].run(), onClose());
    if (e.key === 'Escape') onClose();
  };
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[90] flex items-start justify-center bg-black/60 px-4 pt-[14vh] backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div initial={{ opacity: 0, y: -16, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -10, scale: 0.98 }} transition={{ type: 'spring', stiffness: 400, damping: 32 }} className="glass-strong gborder w-full max-w-lg overflow-hidden rounded-3xl shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3.5">
              <Search size={16} className="text-white/40" />
              <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKey} placeholder="Type a command…" className="flex-1 bg-transparent text-sm outline-none placeholder:text-white/30" />
              <kbd className="rounded-md bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-white/50">ESC</kbd>
            </div>
            <div className="max-h-80 overflow-y-auto p-2">
              {list.map((c, i) => (
                <button key={c.id} onMouseEnter={() => setIdx(i)} onClick={() => (c.run(), onClose())} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition ${i === idx ? 'bg-white/10 text-white' : 'text-white/70'}`}>
                  <c.icon size={16} className={i === idx ? 'text-cyan-300' : 'text-white/40'} />
                  <span className="flex-1">{c.label}</span>
                  {c.hint && <span className="text-[11px] text-white/35">{c.hint}</span>}
                  {i === idx && <CornerDownLeft size={13} className="text-white/40" />}
                </button>
              ))}
              {!list.length && <div className="px-3 py-6 text-center text-sm text-white/40">No matching commands</div>}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
