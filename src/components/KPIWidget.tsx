import React from 'react';
import { GlassCard } from './GlassCard';

interface KPIWidgetProps {
  label: string;
  value: string | number;
  detail?: string;
  icon: React.ReactNode;
  tone?: 'primary' | 'secondary' | 'positive' | 'warning' | 'danger' | 'ai';
  onClick?: () => void;
}

const TONE_ICON_COLORS = {
  primary: 'text-[#159D91] dark:text-[#36D6C4] bg-[#159D91]/10 dark:bg-[#36D6C4]/12',
  secondary: 'text-[#527FD1] dark:text-[#75A7FF] bg-[#527FD1]/10 dark:bg-[#75A7FF]/12',
  positive: 'text-[#16A34A] dark:text-[#34D399] bg-[#16A34A]/10 dark:bg-[#34D399]/12',
  warning: 'text-[#D97706] dark:text-[#FBBF24] bg-[#D97706]/10 dark:bg-[#FBBF24]/12',
  danger: 'text-[#DC2626] dark:text-[#F87171] bg-[#DC2626]/10 dark:bg-[#F87171]/12',
  ai: 'text-[#7C5CFA] dark:text-[#9B7BFF] bg-[#7C5CFA]/10 dark:bg-[#9B7BFF]/12',
};

export const KPIWidget: React.FC<KPIWidgetProps> = ({
  label,
  value,
  detail,
  icon,
  tone = 'primary',
  onClick,
}) => {
  const content = (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
          {label}
        </p>
        <p className="mt-2 text-2xl sm:text-[26px] font-semibold tracking-tight text-slate-900 dark:text-slate-50 font-mono-tabular leading-none">
          {value}
        </p>
        {detail && (
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 truncate">
            {detail}
          </p>
        )}
      </div>
      <div
        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${TONE_ICON_COLORS[tone]}`}
        aria-hidden="true"
      >
        {icon}
      </div>
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="w-full text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#36D6C4] rounded-2xl transition-transform duration-150 hover:-translate-y-0.5 active:scale-[0.99]"
      >
        <GlassCard padding="md" className="h-full">
          {content}
        </GlassCard>
      </button>
    );
  }

  return (
    <GlassCard padding="md" className="h-full">
      {content}
    </GlassCard>
  );
};
