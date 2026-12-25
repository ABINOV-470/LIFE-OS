import React from 'react';

export type PeriodFilter = 'daily' | 'weekly' | 'monthly' | 'yearly';

interface DateFilterProps {
  value: PeriodFilter;
  onChange: (period: PeriodFilter) => void;
}

const OPTIONS: { id: PeriodFilter; label: string }[] = [
  { id: 'daily', label: 'Daily' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'yearly', label: 'Yearly' },
];

export const DateFilter: React.FC<DateFilterProps> = ({ value, onChange }) => {
  return (
    <div
      className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/60 dark:bg-white/7 border border-slate-200/70 dark:border-white/10"
      role="tablist"
      aria-label="Timeframe selector"
    >
      {OPTIONS.map((opt) => {
        const active = value === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              active
                ? 'bg-white dark:bg-[#101827] text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
};
