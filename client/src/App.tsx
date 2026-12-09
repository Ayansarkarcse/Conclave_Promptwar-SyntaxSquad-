import { AnimatePresence, motion } from 'framer-motion';
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { CalendarPlus, Command as CmdIcon, Copy, FileDown, FileJson, History, LayoutDashboard, ListChecks, Plus, ScrollText, ShieldAlert, Sparkles, Timer, Wallet } from 'lucide-react';
import type { Brief, FinalResult, Plan } from '../../shared/types';
import Background from './components/Background';
import CommandPalette, { type Command } from './components/CommandPalette';
import HistoryDrawer from './components/HistoryDrawer';
import { ToastProvider, useToast } from './components/ui';
import BriefScreen, { defaultBrief } from './screens/BriefScreen';
import MissionControl from './screens/MissionControl';
import Results, { copySummary, type TabId } from './screens/Results';
import { initialRun, reduceRun } from './lib/runState';
import { health, streamPlan } from './lib/stream';
import { loadHistory, removeFromHistory, saveToHistory, type HistoryItem } from './lib/store';
import { exportICS, exportJSON, titleOf } from './lib/exporters';

type Screen = 'brief' | 'run' | 'results';

function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <svg width="30" height="30" viewBox="0 0 64 64" className="drop-shadow-[0_0_10px_rgba(139,92,246,0.7)]">
        <defs>
          <linearGradient id="lg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#8b5cf6" />
            <stop offset=".5" stopColor="#22d3ee" />
            <stop offset="1" stopColor="#f43f5e" />
          </linearGradient>
        </defs>
        <path d="M32 12 12 46h40z" fill="none" stroke="url(#lg)" strokeWidth="3" />
        <circle cx="32" cy="12" r="7" fill="#8b5cf6" />
        <circle cx="12" cy="46" r="7" fill="#22d3ee" />
        <circle cx="52" cy="46" r="7" fill="#f43f5e" />
      </svg>
      <span className="font-display text-[15px] font-bold tracking-[0.22em]">CONCLAVE</span>
    </div>
  );
}

function Shell() {
  const toast = useToast();
  const [screen, setScreen] = useState<Screen>('brief');
  const [brief, setBrief] = useState<Brief>(defaultBrief);
  const [run, dispatch] = useReducer(reduceRun, undefined, initialRun);
  const [result, setResult] = useState<FinalResult | null>(null);
  const [versions, setVersions] = useState<FinalResult[]>([]);
  const [tab, setTab] = useState<TabId>('overview');
  const [history, setHistory] = useState<HistoryItem[]>(loadHistory);
  const [palette, setPalette] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [engine, setEngine] = useState<{ engine: 'gemini' | 'offline'; model: string | null }>({ engine: 'offline', model: null });
  const [elapsed, setElapsed] = useState(0);
  const abortRef = useRef<AbortController | null>(null);
  const startRef = useRef(0);
  const screenRef = useRef(screen);
  screenRef.current = screen;
  const briefRef = useRef(brief);
  briefRef.current = brief;

  useEffect(() => {
    health().then(setEngine);
  }, []);

  useEffect(() => {
    if (screen !== 'run' || run.final || run.error) return;
    const id = setInterval(() => setElapsed(Date.now() - startRef.current), 100);
    return () => clearInterval(id);
  }, [screen, run.final, run.error]);

  const celebrate = () => {
    const colors = ['#8b5cf6', '#22d3ee', '#f43f5e', '#f59e0b', '#ffffff'];
    confetti({ particleCount: 120, spread: 80, origin: { y: 0.7 }, colors, disableForReducedMotion: true });
    setTimeout(() => confetti({ particleCount: 80, angle: 60, spread: 60, origin: { x: 0, y: 0.8 }, colors, disableForReducedMotion: true }), 250);
    setTimeout(() => confetti({ particleCount: 80, angle: 120, spread: 60, origin: { x: 1, y: 0.8 }, colors, disableForReducedMotion: true }), 400);
  };

  const launch = useCallback(async () => {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    dispatch({ type: 'reset' });
    setResult(null);
    setScreen('run');
    setElapsed(0);
    startRef.current = Date.now();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    try {
      await streamPlan(
        briefRef.current,
        (e) => {
          dispatch(e);
          if (e.type === 'final') {
            setResult(e.result);
            setVersions([]);
            setHistory(saveToHistory(e.result, titleOf(e.result)));
            setElapsed(e.result.meta.durationMs);
            celebrate();
            toast(`Plan signed off · confidence ${e.result.score}/100`);
            setTimeout(() => {
              if (screenRef.current === 'run' && !ctrl.signal.aborted) {
                setTab('overview');
                setScreen('results');
              }
            }, 3200);
          }
        },
        ctrl.signal
      );
    } catch (err) {
      if (!ctrl.signal.aborted) dispatch({ type: 'error', message: `Connection lost: ${(err as Error).message}` });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [brief]);

  const abort = () => {
    abortRef.current?.abort();
    setScreen('brief');
    toast('Run aborted', 'warn');
  };

  const refine = (next: FinalResult) => {
    if (!result) return;
    setVersions((v) => [...v, result]);
    setResult(next);
    setBrief(next.brief);
    setHistory(saveToHistory(next, titleOf(next)));
  };

  const undo = () => {
    const prev = versions[versions.length - 1];
    if (!prev) return;
    setVersions((v) => v.slice(0, -1));
    setResult(prev);
    setBrief(prev.brief);
    setHistory(saveToHistory(prev, titleOf(prev)));
    toast('Reverted to previous version');
  };

  const openHistory = (h: HistoryItem) => {
    setVersions([]);
    setResult(h.result);
    setBrief(h.result.brief);
    setTab('overview');
    setScreen('results');
    setDrawer(false);
  };

  const applyScenario = (plan: Plan, budget: number, guests: number) => {
    if (!result) return;
    const next = { ...result, plan, brief: { ...result.brief, budget, guests } };
    setResult(next);
    setBrief(next.brief);
    setHistory(saveToHistory(next, titleOf(next)));
  };

  const newPlan = () => {
    abortRef.current?.abort();
    setScreen('brief');
    window.scrollTo({ top: 0 });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPalette((p) => !p);
      }
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && screenRef.current === 'brief') {
        e.preventDefault();
        launch();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [launch]);

  const commands: Command[] = useMemo(() => {
    const list: Command[] = [
      { id: 'new', label: 'New plan', icon: Plus, hint: 'Brief', run: newPlan },
      { id: 'launch', label: 'Convene the agents with current brief', icon: Sparkles, hint: '⌘↵', run: launch },
      { id: 'history', label: 'Open plan history', icon: History, run: () => setDrawer(true) }
    ];
    if (result) {
      const go = (t: TabId) => () => (setTab(t), setScreen('results'));
      list.push(
        { id: 't-o', label: 'Go to Overview', icon: LayoutDashboard, run: go('overview') },
        { id: 't-s', label: 'Go to Schedule', icon: Timer, run: go('schedule') },
        { id: 't-b', label: 'Go to Budget & what-if', icon: Wallet, run: go('budget') },
        { id: 't-c', label: 'Go to Checklist', icon: ListChecks, run: go('checklist') },
        { id: 't-r', label: 'Go to Risk register', icon: ShieldAlert, run: go('risks') },
        { id: 't-a', label: 'Go to Audit trail', icon: ScrollText, run: go('audit') },
        { id: 'pdf', label: 'Export as PDF', icon: FileDown, run: () => setTimeout(() => window.print(), 150) },
        { id: 'ics', label: 'Export checklist to calendar (.ics)', icon: CalendarPlus, run: () => exportICS(result) },
        { id: 'json', label: 'Download plan JSON', icon: FileJson, run: () => exportJSON(result) },
        { id: 'copy', label: 'Copy shareable summary', icon: Copy, run: () => copySummary(result, toast) }
      );
    }
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result, launch]);

  const stepIdx = screen === 'brief' ? 0 : screen === 'run' ? 1 : 2;

  return (
    <div className="relative min-h-screen">
      <Background intensity={screen === 'run' ? 1.2 : 1} />
      <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-void/60 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-5">
          <button onClick={() => setScreen('brief')} aria-label="Home">
            <Logo />
          </button>
          <nav className="hidden items-center gap-1 rounded-full border border-white/[0.07] bg-white/[0.02] p-1 text-xs md:flex">
            {['Brief', 'Conclave', 'Plan'].map((s, i) => {
              const enabled = i === 0 || (i === 1 && (screen === 'run' || !!run.log.length)) || (i === 2 && !!result);
              return (
                <button key={s} disabled={!enabled} onClick={() => setScreen((['brief', 'run', 'results'] as Screen[])[i])} className={`relative rounded-full px-3.5 py-1.5 transition disabled:cursor-not-allowed disabled:opacity-30 ${stepIdx === i ? 'text-white' : 'text-white/50 hover:text-white'}`}>
                  {stepIdx === i && <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-full bg-white/10" />}
                  <span className="relative">
                    <span className="mr-1.5 font-mono text-white/35">0{i + 1}</span>
                    {s}
                  </span>
                </button>
              );
            })}
          </nav>
          <div className="flex items-center gap-2">
            <span className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] sm:flex ${engine.engine === 'gemini' ? 'border-emerald-400/30 bg-emerald-400/10 text-emerald-200' : 'border-amber-400/30 bg-amber-400/10 text-amber-200'}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${engine.engine === 'gemini' ? 'bg-emerald-400' : 'bg-amber-400'}`} />
              {engine.engine === 'gemini' ? 'Gemini live' : 'Offline engine'}
            </span>
            <button onClick={() => setDrawer(true)} className="rounded-full border border-white/10 p-2 text-white/60 transition hover:text-white" aria-label="History">
              <History size={15} />
            </button>
            <button onClick={() => setPalette(true)} className="flex items-center gap-1.5 rounded-full border border-white/10 px-2.5 py-1.5 text-xs text-white/60 transition hover:text-white">
              <CmdIcon size={13} /> K
            </button>
          </div>
        </div>
      </header>

      <AnimatePresence mode="wait">
        <motion.main key={screen} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}>
          {screen === 'brief' && <BriefScreen brief={brief} setBrief={setBrief} onLaunch={launch} engine={engine.engine === 'gemini' ? `Gemini ${engine.model ?? ''}` : 'offline engine ready'} />}
          {screen === 'run' && <MissionControl run={run} brief={brief} onAbort={abort} onView={() => (setTab('overview'), setScreen('results'))} elapsed={elapsed} />}
          {screen === 'results' && result && <Results r={result} tab={tab} setTab={setTab} onNew={newPlan} onApply={applyScenario} version={versions.length + 1} canUndo={versions.length > 0} onRefine={refine} onUndo={undo} />}
        </motion.main>
      </AnimatePresence>

      <footer className="pb-8 text-center text-[11px] text-white/25">CONCLAVE · Mastermind × Workhorse × Devil’s Advocate · Built for PromptWars</footer>

      <CommandPalette open={palette} onClose={() => setPalette(false)} commands={commands} />
      <HistoryDrawer
        open={drawer}
        items={history}
        onClose={() => setDrawer(false)}
        onOpen={openHistory}
        onDelete={(id) => setHistory(removeFromHistory(id))}
      />
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <Shell />
    </ToastProvider>
  );
}
