import { Brain, Hammer, Flame } from 'lucide-react';
import type { AgentId } from '../../../shared/types';

export const AGENTS: Record<AgentId, { name: string; role: string; color: string; color2: string; glow: string; icon: typeof Brain; motto: string }> = {
  mastermind: { name: 'Mastermind', role: 'Strategist', color: '#8b5cf6', color2: '#c4b5fd', glow: 'rgba(139,92,246,0.55)', icon: Brain, motto: 'Breaks the event into steps and assigns them.' },
  workhorse: { name: 'Workhorse', role: 'Executor', color: '#22d3ee', color2: '#a5f3fc', glow: 'rgba(34,211,238,0.5)', icon: Hammer, motto: 'Completes every step — schedule, budget, checklist.' },
  devil: { name: "Devil's Advocate", role: 'Critic', color: '#f43f5e', color2: '#f59e0b', glow: 'rgba(244,63,94,0.55)', icon: Flame, motto: 'Hunts mistakes and risks, sends work back to be fixed.' }
};

export const AGENT_ORDER: AgentId[] = ['mastermind', 'workhorse', 'devil'];
