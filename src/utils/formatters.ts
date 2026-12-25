import { CurrencyCode } from '../types/models';
import { formatMajorCurrency, formatPaise } from './currencyUtils';

export function formatCurrency(
  amountMajor: number,
  currency: CurrencyCode = 'INR',
  privacyMode: boolean = false
): string {
  return formatMajorCurrency(amountMajor, currency, privacyMode);
}

export function formatMoneyPaise(
  amountPaise: number,
  currency: CurrencyCode = 'INR',
  privacyMode: boolean = false
): string {
  return formatPaise(amountPaise, currency, privacyMode);
}

export function formatHours(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return '0.0h';
  const hrs = minutes / 60;
  return `${hrs.toFixed(1)}h`;
}

export function formatDuration(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return '0m';
  const rounded = Math.round(minutes);
  if (rounded < 60) return `${rounded}m`;
  const h = Math.floor(rounded / 60);
  const m = rounded % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

export function formatTimerClock(elapsedMs: number): string {
  const totalSeconds = Math.max(0, Math.floor((Number.isFinite(elapsedMs) ? elapsedMs : 0) / 1000));
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}
