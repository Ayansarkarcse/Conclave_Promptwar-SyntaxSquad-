import type { AgentId, FinalResult, Issue, LogEntry, Plan, Step, StreamEvent } from '../../../shared/types';

export type AgentStatus = 'idle' | 'thinking' | 'working' | 'reviewing' | 'done';

export interface RunState {
  mode: 'gemini' | 'offline' | null;
  model?: string;
  status: Record<AgentId, { status: AgentStatus; label: string }>;
  active: AgentId | null;
  beam: { from: AgentId; to: AgentId; key: number; tone?: string } | null;
  log: LogEntry[];
  steps: Step[];
  stepState: Record<string, 'pending' | 'running' | 'done'>;
  stepSummary: Record<string, string>;
  plan: Plan | null;
  issues: Issue[];
  round: number;
  score: number;
  final: FinalResult | null;
  error: string | null;
}

export const initialRun = (): RunState => ({
  mode: null,
  status: {
    mastermind: { status: 'idle', label: 'Standing by' },
    workhorse: { status: 'idle', label: 'Standing by' },
    devil: { status: 'idle', label: 'Standing by' }
  },
  active: null,
  beam: null,
  log: [],
  steps: [],
  stepState: {},
  stepSummary: {},
  plan: null,
  issues: [],
  round: 0,
  score: 0,
  final: null,
  error: null
});

let beamKey = 0;

export type RunAction = StreamEvent | { type: 'reset' };

export function reduceRun(s: RunState, e: RunAction): RunState {
  switch (e.type) {
    case 'reset':
      return initialRun();
    case 'meta':
      return { ...s, mode: e.mode, model: e.model ?? s.model };
    case 'agent_status': {
      const busy = e.status === 'thinking' || e.status === 'working' || e.status === 'reviewing';
      return { ...s, status: { ...s.status, [e.agent]: { status: e.status, label: e.label } }, active: busy ? e.agent : s.active === e.agent ? null : s.active };
    }
    case 'log': {
      const entry = e.entry;
      const beam = entry.from !== 'system' && entry.to && entry.to !== 'user' && entry.to !== entry.from ? { from: entry.from as AgentId, to: entry.to as AgentId, key: ++beamKey, tone: entry.tone } : s.beam;
      return { ...s, log: [...s.log, entry], beam };
    }
    case 'blueprint':
      return { ...s, steps: e.steps, stepState: Object.fromEntries(e.steps.map((st) => [st.id, 'pending'])) };
    case 'step_start':
      return { ...s, stepState: { ...s.stepState, [e.stepId]: 'running' } };
    case 'step_done':
      return { ...s, stepState: { ...s.stepState, [e.stepId]: 'done' }, stepSummary: { ...s.stepSummary, [e.stepId]: e.summary } };
    case 'plan':
      return { ...s, plan: e.plan };
    case 'round':
      return { ...s, round: e.round };
    case 'issue_raised': {
      const exists = s.issues.some((i) => i.id === e.issue.id);
      return { ...s, issues: exists ? s.issues.map((i) => (i.id === e.issue.id ? { ...i, ...e.issue } : i)) : [...s.issues, e.issue] };
    }
    case 'sent_back':
      return { ...s, issues: s.issues.map((i) => (e.issueIds.includes(i.id) ? { ...i, status: 'sent-back' } : i)) };
    case 'issue_resolved':
      return { ...s, issues: s.issues.map((i) => (i.id === e.issueId ? { ...i, status: 'resolved', resolution: e.resolution, before: e.before, after: e.after } : i)) };
    case 'score':
      return { ...s, score: e.score };
    case 'final':
      return { ...s, final: e.result, plan: e.result.plan, issues: e.result.issues, score: e.result.score, mode: e.result.meta.mode };
    case 'error':
      return { ...s, error: e.message };
    default:
      return s;
  }
}
