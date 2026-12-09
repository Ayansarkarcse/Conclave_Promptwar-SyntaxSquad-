import type { FinalResult } from '../../../shared/types';

const HKEY = 'conclave.history.v1';
const CKEY = 'conclave.checks.v1';

export interface HistoryItem {
  id: string;
  title: string;
  createdAt: string;
  score: number;
  result: FinalResult;
}

export const planId = (r: FinalResult) => r.meta.createdAt;

export function loadHistory(): HistoryItem[] {
  try {
    return JSON.parse(localStorage.getItem(HKEY) || '[]');
  } catch {
    return [];
  }
}

export function saveToHistory(r: FinalResult, title: string): HistoryItem[] {
  const list = loadHistory().filter((h) => h.id !== planId(r));
  list.unshift({ id: planId(r), title, createdAt: r.meta.createdAt, score: r.score, result: r });
  const trimmed = list.slice(0, 12);
  try {
    localStorage.setItem(HKEY, JSON.stringify(trimmed));
  } catch {
    /* quota */
  }
  return trimmed;
}

export function removeFromHistory(id: string): HistoryItem[] {
  const list = loadHistory().filter((h) => h.id !== id);
  localStorage.setItem(HKEY, JSON.stringify(list));
  return list;
}

export function loadChecks(id: string): Record<string, boolean> {
  try {
    return JSON.parse(localStorage.getItem(CKEY) || '{}')[id] || {};
  } catch {
    return {};
  }
}

export function saveChecks(id: string, checks: Record<string, boolean>) {
  try {
    const all = JSON.parse(localStorage.getItem(CKEY) || '{}');
    all[id] = checks;
    localStorage.setItem(CKEY, JSON.stringify(all));
  } catch {
    /* ignore */
  }
}
