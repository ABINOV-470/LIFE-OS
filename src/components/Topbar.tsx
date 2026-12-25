import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  Moon,
  Search,
  Sun,
  X,
  AlertCircle,
  CheckCircle2,
  Wallet,
  UserRound,
  Timer,
  Cloud,
  CloudOff,
  LogIn,
} from 'lucide-react';
import { useLifeOS } from '../context/LifeOSContext';
import { formatReadableDate, isOverdue, todayISO } from '../utils/dateUtils';
import { computeTimerElapsedMs, getDashboardMetrics } from '../utils/calculations';
import { formatTimerClock } from '../utils/formatters';

export const Topbar: React.FC = () => {
  const { state, authUser, syncStatus, toggleTheme, signInGoogle } = useLifeOS();
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [nowMs, setNowMs] = useState(Date.now());

  const searchRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  const timerActive = state.timer.status === 'Running' || state.timer.status === 'Paused';

  useEffect(() => {
    if (state.timer.status !== 'Running') return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [state.timer.status]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const results: { id: string; title: string; subtitle: string; route: string }[] = [];

    state.tasks.forEach((t) => {
      if (t.title.toLowerCase().includes(q) || t.category.toLowerCase().includes(q)) {
        results.push({
          id: t.id,
          title: t.title,
          subtitle: `Task · ${t.category} · ${t.status}`,
          route: '/tasks-goals',
        });
      }
    });

    state.habits.forEach((h) => {
      if (h.title.toLowerCase().includes(q) || h.category.toLowerCase().includes(q)) {
        results.push({
          id: h.id,
          title: h.title,
          subtitle: `ABINOV BUILDS · ${h.category}`,
          route: '/abinov-builds',
        });
      }
    });

    state.goals.forEach((g) => {
      if (g.title.toLowerCase().includes(q)) {
        results.push({
          id: g.id,
          title: g.title,
          subtitle: `Goal · ${g.progress}% complete`,
          route: '/tasks-goals',
        });
      }
    });

    state.subjects.forEach((subj) => {
      if (subj.name.toLowerCase().includes(q) || subj.category.toLowerCase().includes(q)) {
        results.push({
          id: subj.id,
          title: subj.name,
          subtitle: `Subject · ${subj.category}${subj.archived ? ' (Archived)' : ''}`,
          route: '/study-work',
        });
      }
    });

    state.studySessions.forEach((s) => {
      if (s.subject.toLowerCase().includes(q) || s.activity.toLowerCase().includes(q)) {
        results.push({
          id: s.id,
          title: s.activity,
          subtitle: `Study · ${s.subject}`,
          route: '/study-work',
        });
      }
    });

    state.transactions.forEach((tx) => {
      if (tx.title.toLowerCase().includes(q) || tx.category.toLowerCase().includes(q)) {
        results.push({
          id: tx.id,
          title: tx.title,
          subtitle: `Finance · ${tx.category}`,
          route: '/finance',
        });
      }
    });

    return results.slice(0, 8);
  }, [query, state]);

  const notifications = useMemo(() => {
    const items: { id: string; text: string; route: string; tone: 'danger' | 'warning' | 'info' }[] = [];
    const today = todayISO(state.user.timezone);
    const overdueTasks = state.tasks.filter((t) => isOverdue(t.dueDate, t.status, today));
    if (overdueTasks.length > 0 && state.user.notifications.taskDeadlines) {
      items.push({
        id: 'notif_overdue',
        text: `${overdueTasks.length} overdue task${overdueTasks.length > 1 ? 's' : ''}: "${overdueTasks[0].title}"`,
        route: '/my-day',
        tone: 'danger',
      });
    }

    const metrics = getDashboardMetrics(state);
    if (metrics.budgetUtilizationPct >= 80 && state.user.notifications.budgetAlerts) {
      items.push({
        id: 'notif_budget',
        text: `Monthly budget at ${metrics.budgetUtilizationPct}% utilization`,
        route: '/finance',
        tone: 'warning',
      });
    }

    const remainingHabits =
      state.habits.length -
      state.habits.filter((h) =>
        state.habitLogs.some((l) => l.habitId === h.id && l.date === today && l.completed)
      ).length;

    if (remainingHabits > 0 && state.user.notifications.habitReminders) {
      items.push({
        id: 'notif_habits',
        text: `${remainingHabits} habit${remainingHabits > 1 ? 's' : ''} remaining today in ABINOV BUILDS`,
        route: '/abinov-builds',
        tone: 'info',
      });
    }

    return items;
  }, [state]);

  const timerElapsedStr = formatTimerClock(computeTimerElapsedMs(state.timer, nowMs));

  return (
    <header className="sticky top-0 z-30 h-13 md:h-16 px-4 sm:px-6 flex items-center justify-between gap-3 border-b border-slate-200/70 dark:border-white/10 liquid-glass-subtle">
      {/* Left: Brand on mobile / Date on desktop */}
      <div className="flex items-center gap-3 min-w-0">
        <img
          src="/src/assets/images/app_icon_life_os_1797522016508.jpg"
          alt="LIFE OS"
          className="w-7 h-7 rounded-lg object-cover md:hidden shrink-0"
          referrerPolicy="no-referrer"
        />
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-900 dark:text-white md:hidden truncate">
            LIFE OS
          </p>
          <p className="hidden md:block text-sm font-medium text-slate-700 dark:text-slate-200 truncate">
            {formatReadableDate(new Date())}
          </p>
        </div>
      </div>

      {/* Right: Persistent Mini-Timer + Search + Sync + Theme + Profile */}
      <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
        {timerActive && (
          <button
            type="button"
            onClick={() => navigate('/study-work')}
            aria-label="Open active study timer"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#159D91]/12 dark:bg-[#36D6C4]/15 border border-[#159D91]/30 dark:border-[#36D6C4]/30 text-xs font-semibold font-mono-tabular text-[#159D91] dark:text-[#36D6C4] whitespace-nowrap"
          >
            <Timer className="w-3.5 h-3.5 shrink-0" />
            <span>{timerElapsedStr}</span>
          </button>
        )}

        {/* Global Search */}
        <div ref={searchRef} className="relative">
          <div className="hidden sm:flex items-center relative w-48 lg:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
            <input
              type="text"
              value={query}
              onFocus={() => setSearchOpen(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setSearchOpen(true);
              }}
              placeholder="Search LIFE OS..."
              aria-label="Global search"
              className="w-full h-9 pl-9 pr-8 text-xs rounded-xl bg-white/60 dark:bg-white/6 border border-slate-200/80 dark:border-white/12 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#159D91]/40 dark:focus:ring-[#36D6C4]/40 transition"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear global search"
                className="absolute right-2.5 text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            aria-label="Search LIFE OS"
            className="sm:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-white/10"
          >
            <Search className="w-4 h-4" />
          </button>

          {searchOpen && (query.trim().length > 0 || window.innerWidth < 640) && (
            <div className="absolute right-0 mt-2 w-72 sm:w-80 rounded-2xl liquid-glass-elevated p-3 shadow-xl z-50">
              <div className="sm:hidden mb-2 relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search LIFE OS..."
                  autoFocus
                  className="w-full h-9 pl-8 pr-3 text-xs rounded-xl bg-white/70 dark:bg-white/8 border border-slate-200 dark:border-white/15 text-slate-900 dark:text-white focus:outline-none"
                />
              </div>
              {query.trim().length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 px-2 py-2">
                  Type to search across tasks, habits, subjects, goals, and finances.
                </p>
              ) : searchResults.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 px-2 py-2">
                  No matches for &ldquo;{query}&rdquo;.
                </p>
              ) : (
                <ul className="divide-y divide-slate-200/60 dark:divide-white/10 max-h-72 overflow-y-auto">
                  {searchResults.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => {
                          navigate(item.route);
                          setSearchOpen(false);
                          setQuery('');
                        }}
                        className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-slate-200/50 dark:hover:bg-white/8 transition-colors"
                      >
                        <p className="text-xs font-medium text-slate-900 dark:text-white truncate">
                          {item.title}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {item.subtitle}
                        </p>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* Cloud / Sign-in action */}
        {!authUser ? (
          <button
            type="button"
            onClick={signInGoogle}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-white/10 whitespace-nowrap"
          >
            <LogIn className="w-3.5 h-3.5 text-[#159D91] dark:text-[#36D6C4]" />
            <span>Sign In</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => navigate('/settings')}
            title={syncStatus.message}
            className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-white/10 whitespace-nowrap"
          >
            {syncStatus.kind === 'offline' || syncStatus.kind === 'quota_exceeded' ? (
              <CloudOff className="w-3.5 h-3.5 text-amber-500" />
            ) : (
              <Cloud className="w-3.5 h-3.5 text-[#159D91] dark:text-[#36D6C4]" />
            )}
            <span>
              {syncStatus.kind === 'saving'
                ? 'Saving...'
                : syncStatus.kind === 'saved'
                  ? 'Saved'
                  : syncStatus.kind === 'offline'
                    ? 'Offline'
                    : syncStatus.kind === 'quota_exceeded'
                      ? 'Quota Limit'
                      : 'Cloud'}
            </span>
          </button>
        )}

        {/* Notifications */}
        <div ref={notifRef} className="relative">
          <button
            type="button"
            onClick={() => setNotifOpen((v) => !v)}
            aria-label="Notifications"
            className="relative min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-white/10 transition-colors"
          >
            <Bell className="w-[18px] h-[18px]" />
            {notifications.length > 0 && (
              <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#159D91] dark:bg-[#36D6C4]" />
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 rounded-2xl liquid-glass-elevated p-4 shadow-xl z-50">
              <div className="flex items-center justify-between pb-2.5 border-b border-slate-200/70 dark:border-white/10">
                <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
                  Actionable Alerts
                </h3>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-tabular">
                  {notifications.length} active
                </span>
              </div>
              {notifications.length === 0 ? (
                <p className="py-4 text-xs text-slate-500 dark:text-slate-400 text-center">
                  All caught up for today.
                </p>
              ) : (
                <ul className="divide-y divide-slate-200/60 dark:divide-white/10 mt-1">
                  {notifications.map((n) => (
                    <li key={n.id}>
                      <button
                        type="button"
                        onClick={() => {
                          navigate(n.route);
                          setNotifOpen(false);
                        }}
                        className="w-full flex items-start gap-2.5 py-2.5 px-1.5 rounded-lg text-left hover:bg-slate-200/40 dark:hover:bg-white/6 transition-colors"
                      >
                        {n.tone === 'danger' && (
                          <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                        )}
                        {n.tone === 'warning' && (
                          <Wallet className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                        )}
                        {n.tone === 'info' && (
                          <CheckCircle2 className="w-4 h-4 text-[#159D91] dark:text-[#36D6C4] shrink-0 mt-0.5" />
                        )}
                        <span className="text-xs text-slate-700 dark:text-slate-200 leading-snug">
                          {n.text}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* Theme Toggle */}
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={`Switch to ${state.user.theme === 'dark' ? 'light' : 'dark'} theme`}
          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-white/10 transition-colors"
        >
          {state.user.theme === 'dark' ? (
            <Sun className="w-[18px] h-[18px]" />
          ) : (
            <Moon className="w-[18px] h-[18px]" />
          )}
        </button>

        {/* Profile Avatar */}
        <button
          type="button"
          onClick={() => navigate('/settings')}
          aria-label="Open profile and settings"
          className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-xl hover:bg-slate-200/50 dark:hover:bg-white/8 transition-colors shrink-0"
        >
          {state.user.avatarUrl ? (
            <img
              src={state.user.avatarUrl}
              alt={state.user.name}
              className="w-8 h-8 rounded-full object-cover border border-white/30"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-slate-200/80 dark:bg-white/12 flex items-center justify-center text-slate-600 dark:text-slate-200 border border-white/20">
              <UserRound className="w-4 h-4" />
            </div>
          )}
          <span className="hidden xl:inline text-xs font-medium text-slate-800 dark:text-slate-100 whitespace-nowrap">
            {state.user.name}
          </span>
        </button>
      </div>
    </header>
  );
};
