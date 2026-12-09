export type EventType = 'college-fest' | 'workshop' | 'birthday' | 'wedding' | 'corporate' | 'hackathon' | 'custom';
export type Currency = 'INR' | 'USD' | 'EUR';
export type Venue = 'indoor' | 'outdoor' | 'hybrid';
export type AgentId = 'mastermind' | 'workhorse' | 'devil';
export type Phase = 'T-30' | 'T-14' | 'T-7' | 'T-1' | 'Day-of';
export type Severity = 'critical' | 'warning' | 'info';
export type Target = 'schedule' | 'budget' | 'checklist' | 'timeline' | 'risk';

export interface Brief {
  eventType: EventType;
  eventName?: string;
  date: string; // YYYY-MM-DD
  budget: number;
  guests: number;
  currency: Currency;
  city?: string;
  venue: Venue;
  durationHrs: number;
  startTime: string; // HH:MM
  vibe?: string;
  priorities?: string[];
  notes?: string;
}

export interface Step {
  id: string;
  title: string;
  description: string;
  assignee: AgentId;
  acceptance: string[];
}

export interface ScheduleSlot {
  id: string;
  start: number; // minutes from midnight
  end: number;
  title: string;
  owner: string;
  kind?: 'core' | 'meal' | 'buffer' | 'ceremony' | 'ops';
  optional?: boolean;
  notes?: string;
}

export interface BudgetLine {
  id: string;
  category: string;
  amount: number;
  rationale: string;
  flexible?: boolean;
}

export interface Task {
  id: string;
  title: string;
  phase: Phase;
  owner: string;
  due: string; // YYYY-MM-DD
  priority: 'high' | 'medium' | 'low';
  done?: boolean;
  addedBy?: AgentId;
}

export interface Risk {
  id: string;
  risk: string;
  likelihood: 'low' | 'medium' | 'high';
  impact: 'low' | 'medium' | 'high';
  mitigation: string;
}

export interface Plan {
  schedule: ScheduleSlot[];
  budget: BudgetLine[];
  checklist: Task[];
  risks: Risk[];
}

export interface Issue {
  id: string;
  code: string;
  severity: Severity;
  target: Target;
  title: string;
  detail: string;
  fix: string;
  source: 'validator' | 'heuristic' | 'gemini';
  patch?: IssuePatch;
  requiresHuman?: boolean;
  status?: 'open' | 'sent-back' | 'resolved' | 'accepted';
  round?: number;
  resolution?: string;
  before?: string;
  after?: string;
}

export interface IssuePatch {
  addTasks?: { title: string; phase: Phase; owner: string; priority: 'high' | 'medium' | 'low' }[];
  addRisks?: { risk: string; likelihood: 'low' | 'medium' | 'high'; impact: 'low' | 'medium' | 'high'; mitigation: string }[];
  addSlots?: { title: string; mins: number; owner: string }[];
}

export interface LogEntry {
  id: string;
  t: number;
  from: AgentId | 'system';
  to?: AgentId | 'user';
  text: string;
  tone?: 'normal' | 'alert' | 'success';
}

export interface FinalResult {
  brief: Brief;
  blueprint: Step[];
  plan: Plan;
  issues: Issue[];
  score: number;
  summary: string;
  highlights: string[];
  log: LogEntry[];
  meta: { mode: 'gemini' | 'offline'; model?: string; rounds: number; durationMs: number; createdAt: string };
}

export type StreamEvent =
  | { type: 'meta'; mode: 'gemini' | 'offline'; model?: string }
  | { type: 'agent_status'; agent: AgentId; status: 'idle' | 'thinking' | 'working' | 'reviewing' | 'done'; label: string }
  | { type: 'log'; entry: LogEntry }
  | { type: 'blueprint'; steps: Step[] }
  | { type: 'step_start'; stepId: string }
  | { type: 'step_done'; stepId: string; summary: string }
  | { type: 'plan'; plan: Plan }
  | { type: 'round'; round: number }
  | { type: 'issue_raised'; issue: Issue }
  | { type: 'sent_back'; issueIds: string[]; round: number }
  | { type: 'issue_resolved'; issueId: string; resolution: string; before?: string; after?: string }
  | { type: 'score'; score: number }
  | { type: 'final'; result: FinalResult }
  | { type: 'error'; message: string };
