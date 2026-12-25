import React, { useEffect, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  CalendarDays,
  Table2,
  Repeat,
  ListTodo,
  BookOpen,
  Dumbbell,
  Wallet,
  ChartNoAxesCombined,
  Sparkles,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  Timer,
} from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';
import { useLifeOS } from '../context/LifeOSContext';
import { computeTimerElapsedMs } from '../utils/calculations';
import { formatTimerClock } from '../utils/formatters';

export const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/my-day', label: 'My Day', icon: CalendarDays },
  { to: '/spreadsheet', label: 'Spreadsheet', icon: Table2 },
  { to: '/abinov-builds', label: 'ABINOV BUILDS', icon: Repeat },
  { to: '/tasks-goals', label: 'Tasks & Goals', icon: ListTodo },
  { to: '/study-work', label: 'Study & Work', icon: BookOpen },
  { to: '/fitness', label: 'Fitness', icon: Dumbbell },
  { to: '/finance', label: 'Finance', icon: Wallet },
  { to: '/analytics', label: 'Analytics', icon: ChartNoAxesCombined },
  { to: '/assistant', label: 'AI Assistant', icon: Sparkles, isAI: true },
  { to: '/settings', label: 'Settings', icon: Settings },
];

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ collapsed, onToggleCollapse }) => {
  const { state, authUser, syncStatus } = useLifeOS();
  const navigate = useNavigate();
  const [nowMs, setNowMs] = useState(Date.now());

  const timerActive = state.timer.status === 'Running' || state.timer.status === 'Paused';

  useEffect(() => {
    if (state.timer.status !== 'Running') return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [state.timer.status]);

  const elapsedMs = computeTimerElapsedMs(state.timer, nowMs);

  return (
    <aside
      className={`hidden md:flex flex-col shrink-0 h-screen sticky top-0 border-r border-slate-200/70 dark:border-white/10 liquid-glass-subtle transition-[width] duration-200 ${
        collapsed ? 'w-[76px]' : 'w-[248px]'
      }`}
      aria-label="Primary navigation"
    >
      <div
        className={`h-16 flex items-center border-b border-slate-200/70 dark:border-white/10 px-4 ${
          collapsed ? 'justify-center' : 'justify-between'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <img
            src="/src/assets/images/app_icon_life_os_1797522016508.jpg"
            alt="LIFE OS emblem"
            className="w-8 h-8 rounded-xl object-cover shrink-0 border border-white/20"
            referrerPolicy="no-referrer"
          />
          {!collapsed && (
            <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
              LIFE OS
            </span>
          )}
        </div>
        {!collapsed && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Collapse sidebar"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-white/10 transition-colors"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        )}
      </div>

      {collapsed && (
        <div className="flex justify-center pt-3">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Expand sidebar"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-white/10 transition-colors"
          >
            <PanelLeftOpen className="w-4 h-4" />
          </button>
        </div>
      )}

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              title={collapsed ? item.label : undefined}
              className={({ isActive }) =>
                `group flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                  collapsed ? 'justify-center' : ''
                } ${
                  isActive
                    ? item.isAI
                      ? 'bg-[#7C5CFA]/14 dark:bg-[#9B7BFF]/18 text-[#7C5CFA] dark:text-[#C4B5FD]'
                      : 'bg-[#159D91]/12 dark:bg-[#36D6C4]/15 text-[#159D91] dark:text-[#36D6C4]'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-200/50 dark:hover:bg-white/7'
                }`
              }
            >
              <Icon className="w-[18px] h-[18px] shrink-0" />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </NavLink>
          );
        })}
      </nav>

      {/* Persistent Mini-Timer Widget */}
      {timerActive && (
        <div className="px-3 pb-2">
          <button
            type="button"
            onClick={() => navigate('/study-work')}
            title={collapsed ? `${state.timer.subjectName}: ${formatTimerClock(elapsedMs)}` : undefined}
            className={`w-full rounded-xl border border-[#159D91]/35 dark:border-[#36D6C4]/35 bg-[#159D91]/10 dark:bg-[#36D6C4]/12 p-2.5 text-left hover:bg-[#159D91]/15 dark:hover:bg-[#36D6C4]/18 transition-colors ${
              collapsed ? 'flex justify-center' : ''
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Timer className="w-4 h-4 text-[#159D91] dark:text-[#36D6C4] shrink-0" />
                {!collapsed && (
                  <span className="text-xs font-semibold font-mono-tabular text-slate-900 dark:text-white">
                    {formatTimerClock(elapsedMs)}
                  </span>
                )}
              </div>
              {!collapsed && (
                <span className="text-[10px] font-medium text-[#159D91] dark:text-[#36D6C4]">
                  {state.timer.status}
                </span>
              )}
            </div>
            {!collapsed && (
              <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300 truncate">
                {state.timer.subjectName || 'Focus session'}
              </p>
            )}
          </button>
        </div>
      )}

      <div className="p-3 border-t border-slate-200/70 dark:border-white/10 space-y-2">
        <PWAInstallButton compact={collapsed} />
        {!collapsed && (
          <p className="text-[11px] text-slate-500 dark:text-slate-400 px-2 truncate">
            {authUser ? `Cloud · ${syncStatus.message}` : 'Local Mode · ₹0 Spark Ready'}
          </p>
        )}
      </div>
    </aside>
  );
};
