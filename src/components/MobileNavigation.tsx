import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  CalendarDays,
  Repeat,
  Wallet,
  Menu,
  Plus,
  ListTodo,
  BookOpen,
  Dumbbell,
  ChartNoAxesCombined,
  Sparkles,
  Settings,
  Table2,
  X,
} from 'lucide-react';

interface MobileNavigationProps {
  onQuickAdd: () => void;
}

const PRIMARY_MOBILE_TABS = [
  { to: '/', label: 'Home', icon: LayoutDashboard, end: true },
  { to: '/my-day', label: 'My Day', icon: CalendarDays },
  { to: '/abinov-builds', label: 'Builds', icon: Repeat },
  { to: '/finance', label: 'Finance', icon: Wallet },
];

const MORE_ROUTES = [
  { to: '/spreadsheet', label: 'Spreadsheet', icon: Table2 },
  { to: '/tasks-goals', label: 'Tasks & Goals', icon: ListTodo },
  { to: '/study-work', label: 'Study & Work', icon: BookOpen },
  { to: '/fitness', label: 'Fitness', icon: Dumbbell },
  { to: '/analytics', label: 'Analytics', icon: ChartNoAxesCombined },
  { to: '/assistant', label: 'AI Assistant', icon: Sparkles },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export const MobileNavigation: React.FC<MobileNavigationProps> = ({ onQuickAdd }) => {
  const [moreOpen, setMoreOpen] = useState(false);
  const navigate = useNavigate();

  return (
    <>
      <button
        type="button"
        onClick={onQuickAdd}
        aria-label="Quick add entry"
        className="md:hidden fixed right-4 bottom-20 z-40 w-12 h-12 rounded-2xl bg-[#159D91] dark:bg-[#36D6C4] text-white dark:text-[#080D18] shadow-lg flex items-center justify-center active:scale-95 transition-transform"
      >
        <Plus className="w-5 h-5" />
      </button>

      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-15 liquid-glass-elevated border-t border-slate-200/80 dark:border-white/12 px-2"
        aria-label="Mobile navigation"
      >
        <div className="grid grid-cols-5 h-full items-center">
          {PRIMARY_MOBILE_TABS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMoreOpen(false)}
                className={({ isActive }) =>
                  `min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
                    isActive
                      ? 'text-[#159D91] dark:text-[#36D6C4]'
                      : 'text-slate-500 dark:text-slate-400'
                  }`
                }
              >
                <Icon className="w-5 h-5" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}

          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
              moreOpen
                ? 'text-[#159D91] dark:text-[#36D6C4]'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Menu className="w-5 h-5" />
            <span>More</span>
          </button>
        </div>
      </nav>

      {moreOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-sm flex items-end"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMoreOpen(false);
          }}
        >
          <div className="w-full liquid-glass-elevated rounded-t-3xl p-5 pb-8">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-200/70 dark:border-white/10">
              <span className="text-sm font-semibold text-slate-900 dark:text-white">
                All Modules
              </span>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Close navigation menu"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {MORE_ROUTES.map((r) => {
                const Icon = r.icon;
                return (
                  <button
                    key={r.to}
                    type="button"
                    onClick={() => {
                      navigate(r.to);
                      setMoreOpen(false);
                    }}
                    className="min-h-[48px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-white/60 dark:bg-white/6 border border-slate-200/70 dark:border-white/10 text-left text-xs font-medium text-slate-800 dark:text-slate-100"
                  >
                    <Icon className="w-4 h-4 text-[#159D91] dark:text-[#36D6C4] shrink-0" />
                    <span className="truncate">{r.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
