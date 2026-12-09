import type { Currency, Phase } from './types.ts';

export const toMin = (hhmm: string): number => {
  const [h, m] = hhmm.split(':').map((n) => parseInt(n, 10));
  return (Number.isFinite(h) ? h : 9) * 60 + (Number.isFinite(m) ? m : 0);
};

export const fmtMin = (min: number): string => {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return `${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
};

export const fmtMin12 = (min: number): string => {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  const mm = m % 60;
  const ap = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(mm).padStart(2, '0')} ${ap}`;
};

export const todayISO = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const addDays = (iso: string, days: number): string => {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const daysBetween = (a: string, b: string): number => {
  const da = new Date(`${a}T12:00:00`).getTime();
  const db = new Date(`${b}T12:00:00`).getTime();
  return Math.round((db - da) / 86400000);
};

export const PHASE_OFFSET: Record<Phase, number> = { 'T-30': -30, 'T-14': -14, 'T-7': -7, 'T-1': -1, 'Day-of': 0 };
export const PHASES: Phase[] = ['T-30', 'T-14', 'T-7', 'T-1', 'Day-of'];

export const CURRENCY_SYMBOL: Record<Currency, string> = { INR: '₹', USD: '$', EUR: '€' };

/** Purchasing-power style factor used to translate INR benchmarks into other currencies. */
export const PPP: Record<Currency, number> = { INR: 1, USD: 1 / 30, EUR: 1 / 33 };

export const fmtMoney = (n: number, c: Currency, compact = false): string => {
  const sym = CURRENCY_SYMBOL[c];
  if (compact) {
    const abs = Math.abs(n);
    if (c === 'INR') {
      if (abs >= 1e7) return `${sym}${(n / 1e7).toFixed(abs >= 1e8 ? 0 : 2).replace(/\.0+$/, '')}Cr`;
      if (abs >= 1e5) return `${sym}${(n / 1e5).toFixed(2).replace(/\.?0+$/, '')}L`;
      if (abs >= 1e3) return `${sym}${(n / 1e3).toFixed(1).replace(/\.0$/, '')}K`;
    } else {
      if (abs >= 1e6) return `${sym}${(n / 1e6).toFixed(2).replace(/\.?0+$/, '')}M`;
      if (abs >= 1e3) return `${sym}${(n / 1e3).toFixed(1).replace(/\.0$/, '')}K`;
    }
  }
  const locale = c === 'INR' ? 'en-IN' : c === 'EUR' ? 'de-DE' : 'en-US';
  return `${sym}${Math.round(n).toLocaleString(locale)}`;
};

export const roundTo = (n: number, step: number): number => Math.round(n / step) * step;

let counter = 0;
export const uid = (prefix = 'id'): string => `${prefix}-${Date.now().toString(36)}-${(counter++).toString(36)}`;

export const clamp = (n: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, n));
