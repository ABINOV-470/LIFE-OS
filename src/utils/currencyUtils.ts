import { CurrencyCode } from '../types/models';

export const CURRENCY_CONFIG: Record<
  CurrencyCode,
  { locale: string; symbol: string; decimals: number; label: string }
> = {
  INR: { locale: 'en-IN', symbol: '₹', decimals: 2, label: 'INR (₹)' },
  USD: { locale: 'en-US', symbol: '$', decimals: 2, label: 'USD ($)' },
  EUR: { locale: 'de-DE', symbol: '€', decimals: 2, label: 'EUR (€)' },
  GBP: { locale: 'en-GB', symbol: '£', decimals: 2, label: 'GBP (£)' },
  JPY: { locale: 'ja-JP', symbol: '¥', decimals: 0, label: 'JPY (¥)' },
  AUD: { locale: 'en-AU', symbol: 'A$', decimals: 2, label: 'AUD (A$)' },
};

/**
 * Converts major currency unit (e.g., INR Rupees 1250.50) into exact integer minor units (paise: 125050).
 * Eliminates IEEE-754 floating-point drift during aggregations.
 */
export function majorToPaise(amount: number | string): number {
  const num = typeof amount === 'string' ? Number(amount.replace(/,/g, '').trim()) : amount;
  if (!Number.isFinite(num) || Number.isNaN(num)) return 0;
  return Math.round(num * 100);
}

/**
 * Alias specifically expressing Rupee-to-paise conversion for INR workflows.
 */
export function rupeesToPaise(rupees: number | string): number {
  return majorToPaise(rupees);
}

/**
 * Converts exact integer paise back to decimal rupees for numeric display inputs or charts.
 */
export function paiseToRupees(paise: number): number {
  if (!Number.isFinite(paise) || Number.isNaN(paise)) return 0;
  return Math.round(paise) / 100;
}

/**
 * Sums an array of integer paise amounts safely.
 */
export function sumPaise(values: number[]): number {
  let total = 0;
  for (const val of values) {
    if (Number.isFinite(val)) {
      total += Math.round(val);
    }
  }
  return total;
}

/**
 * Formats integer paise in the active currency (defaulting to INR with en-IN grouping like ₹1,00,000).
 */
export function formatPaise(
  paise: number,
  currency: CurrencyCode = 'INR',
  privacyMode: boolean = false
): string {
  const cfg = CURRENCY_CONFIG[currency] ?? CURRENCY_CONFIG.INR;
  if (privacyMode) {
    return `${cfg.symbol}••••`;
  }
  const safePaise = Number.isFinite(paise) ? Math.round(paise) : 0;
  const major = safePaise / 100;
  const hasFractional = safePaise % 100 !== 0 && cfg.decimals > 0;
  return new Intl.NumberFormat(cfg.locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: hasFractional ? 2 : 0,
    maximumFractionDigits: cfg.decimals,
  }).format(major);
}

/**
 * Formats major numeric amount (for Recharts axes/tooltips that operate on major units) in en-IN INR by default.
 */
export function formatMajorCurrency(
  majorAmount: number,
  currency: CurrencyCode = 'INR',
  privacyMode: boolean = false
): string {
  return formatPaise(majorToPaise(majorAmount), currency, privacyMode);
}

/**
 * Compact chart tick formatter for INR/other currencies (e.g., ₹1.2L, ₹45k).
 */
export function formatCompactCurrency(
  paise: number,
  currency: CurrencyCode = 'INR',
  privacyMode: boolean = false
): string {
  const cfg = CURRENCY_CONFIG[currency] ?? CURRENCY_CONFIG.INR;
  if (privacyMode) return `${cfg.symbol}••`;
  const major = paiseToRupees(paise);
  if (currency === 'INR') {
    const abs = Math.abs(major);
    const sign = major < 0 ? '-' : '';
    if (abs >= 10000000) return `${sign}₹${(abs / 10000000).toFixed(1)}Cr`;
    if (abs >= 100000) return `${sign}₹${(abs / 100000).toFixed(1)}L`;
    if (abs >= 1000) return `${sign}₹${(abs / 1000).toFixed(1)}k`;
  }
  return formatPaise(paise, currency, false);
}

/**
 * Safely migrates legacy transaction/budget float amounts into integer paise.
 */
export function normalizeLegacyPaise(
  existingPaise: unknown,
  legacyMajorAmount: unknown
): number {
  if (typeof existingPaise === 'number' && Number.isFinite(existingPaise)) {
    return Math.round(existingPaise);
  }
  if (typeof legacyMajorAmount === 'number' && Number.isFinite(legacyMajorAmount)) {
    return majorToPaise(legacyMajorAmount);
  }
  return 0;
}
