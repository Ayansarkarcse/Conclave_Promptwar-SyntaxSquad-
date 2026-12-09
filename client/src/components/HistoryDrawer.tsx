import { AnimatePresence, motion } from 'framer-motion';
import { History, Trash2, X } from 'lucide-react';
import type { HistoryItem } from '../lib/store';

export default function HistoryDrawer({ open, items, onClose, onOpen, onDelete }: { open: boolean; items: HistoryItem[]; onClose: () => void; onOpen: (h: HistoryItem) => void; onDelete: (id: string) => void }) {
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div className="fixed inset-0 z-[80] bg-black/50 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.aside initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'spring', stiffness: 300, damping: 34 }} className="glass-strong fixed inset-y-0 right-0 z-[85] flex w-full max-w-sm flex-col border-l border-white/10 p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-display font-semibold">
                <History size={16} className="text-violet-300" /> Plan history
              </div>
              <button onClick={onClose} className="rounded-lg p-1.5 text-white/50 hover:bg-white/10 hover:text-white">
                <X size={16} />
              </button>
            </div>
            <div className="mt-5 flex-1 space-y-2 overflow-y-auto">
              {items.map((h) => (
                <div key={h.id} className="group flex items-center gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.03] p-3 transition hover:border-white/20">
                  <button className="min-w-0 flex-1 text-left" onClick={() => onOpen(h)}>
                    <div className="truncate text-sm font-semibold">{h.title}</div>
                    <div className="text-[11px] text-white/40">
                      {new Date(h.createdAt).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · {h.result.meta.mode}
                    </div>
                  </button>
                  <span className="rounded-lg bg-emerald-400/10 px-2 py-1 font-mono text-xs text-emerald-200">{h.score}</span>
                  <button onClick={() => onDelete(h.id)} className="text-white/30 opacity-0 transition hover:text-rose-300 group-hover:opacity-100">
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
              {!items.length && <div className="rounded-2xl border border-dashed border-white/10 p-8 text-center text-sm text-white/40">Plans you create are saved here on this device.</div>}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
