import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  Flame,
  Plus,
  ChevronLeft,
  ChevronRight,
  Award,
  Compass,
  Sparkles,
} from 'lucide-react';
import { useLifeOS } from '../context/LifeOSContext';
import { GlassCard } from '../components/GlassCard';
import { KPIWidget } from '../components/KPIWidget';
import { ChartCard } from '../components/ChartCard';
import { HabitCard } from '../components/HabitCard';
import { ProgressRing } from '../components/ProgressRing';
import { Modal, ConfirmDialog } from '../components/Modal';
import { EmptyState } from '../components/EmptyState';
import { COLOR_PALETTE, IconPicker, LucideDynamicIcon } from '../components/IconPicker';
import { createStarterHabits } from '../data/emptyState';
import { Habit, HabitFrequency } from '../types/models';
import {
  getHabitCompletionRate,
  getHabitStreak,
  getOverallHabitConsistency,
  getWeeklySeries,
} from '../utils/calculations';
import {
  getLastNDaysISO,
  getMonthDays,
  todayISO,
} from '../utils/dateUtils';

export const AbinovBuildsPage: React.FC = () => {
  const { state, addHabit, updateHabit, deleteHabit, toggleHabitLog, updateHabitNote } =
    useLifeOS();

  const tz = state.user.timezone || undefined;
  const today = todayISO(tz);
  const isDark = state.user.theme === 'dark';

  // Modals
  const [habitModalOpen, setHabitModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Habit | null>(null);
  const [noteModalHabit, setNoteModalHabit] = useState<Habit | null>(null);
  const [noteText, setNoteText] = useState('');

  // Form fields
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<Habit['category']>('Discipline');
  const [frequency, setFrequency] = useState<HabitFrequency>('Daily');
  const [targetPerWeek, setTargetPerWeek] = useState('7');
  const [reminderTime, setReminderTime] = useState('07:00');
  const [icon, setIcon] = useState('Flame');
  const [color, setColor] = useState(COLOR_PALETTE[0]);
  const [showIconPicker, setShowIconPicker] = useState(false);
  const [formError, setFormError] = useState('');

  // Calendar state
  const now = new Date();
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth());
  const [selectedHabitId, setSelectedHabitId] = useState<string>('ALL');

  const todayCompletedCount = useMemo(
    () =>
      state.habits.filter((h) =>
        state.habitLogs.some((l) => l.habitId === h.id && l.date === today && l.completed)
      ).length,
    [state.habits, state.habitLogs, today]
  );

  const todayPct =
    state.habits.length > 0 ? Math.round((todayCompletedCount / state.habits.length) * 100) : 0;
  const weeklyConsistency = useMemo(
    () => getOverallHabitConsistency(state.habits, state.habitLogs, 7, new Date(), tz),
    [state.habits, state.habitLogs, tz]
  );
  const monthlyConsistency = useMemo(
    () => getOverallHabitConsistency(state.habits, state.habitLogs, 30, new Date(), tz),
    [state.habits, state.habitLogs, tz]
  );

  const habitSummaries = useMemo(() => {
    return state.habits.map((h) => ({
      habit: h,
      streak: getHabitStreak(h.id, state.habitLogs, new Date(), tz),
      rate30: getHabitCompletionRate(h.id, state.habitLogs, 30, new Date(), tz),
      rate7: getHabitCompletionRate(h.id, state.habitLogs, 7, new Date(), tz),
      completedToday: state.habitLogs.some(
        (l) => l.habitId === h.id && l.date === today && l.completed
      ),
      todayNote: state.habitLogs.find((l) => l.habitId === h.id && l.date === today)?.note,
    }));
  }, [state.habits, state.habitLogs, today, tz]);

  const topStreak = useMemo(
    () => habitSummaries.reduce((max, item) => Math.max(max, item.streak), 0),
    [habitSummaries]
  );

  // Weekly & Monthly trend charts
  const weeklySeries = useMemo(() => getWeeklySeries(state), [state]);
  const monthlyTrendData = useMemo(() => {
    const days = getLastNDaysISO(30, new Date(), tz);
    const totalHabits = state.habits.length;
    return days.map((iso) => {
      const done = state.habitLogs.filter((l) => l.date === iso && l.completed).length;
      return {
        date: iso.slice(5),
        rate: totalHabits > 0 ? Math.min(100, Math.round((done / totalHabits) * 100)) : 0,
      };
    });
  }, [state.habits.length, state.habitLogs, tz]);

  // 35-day heatmap
  const heatmapDays = useMemo(() => {
    const days = getLastNDaysISO(35, new Date(), tz);
    const total = state.habits.length;
    return days.map((iso) => {
      const done = state.habitLogs.filter((l) => l.date === iso && l.completed).length;
      const ratio = total > 0 ? done / total : 0;
      return { iso, done, total, ratio };
    });
  }, [state.habits.length, state.habitLogs, tz]);

  // Monthly calendar days
  const calendarDays = useMemo(() => getMonthDays(calYear, calMonth), [calYear, calMonth]);
  const firstWeekdayOffset = useMemo(() => {
    const day = new Date(calYear, calMonth, 1).getDay(); // 0 = Sun
    return (day + 6) % 7; // Monday-first offset
  }, [calYear, calMonth]);

  // Encouraging Insights
  const insights = useMemo(() => {
    if (habitSummaries.length === 0) return null;
    const byRate = [...habitSummaries].sort((a, b) => b.rate30 - a.rate30);
    const byStreak = [...habitSummaries].sort((a, b) => b.streak - a.streak);
    const improving = [...habitSummaries].sort(
      (a, b) => b.rate7 - b.rate30 - (a.rate7 - a.rate30)
    )[0];
    const gentleFocus = byRate[byRate.length - 1];

    return {
      mostConsistent: byStreak[0],
      highestRate: byRate[0],
      weeklyImprovement: improving,
      gentleFocus,
    };
  }, [habitSummaries]);

  const openCreateModal = () => {
    setEditingHabit(null);
    setTitle('');
    setDescription('');
    setCategory('Discipline');
    setFrequency('Daily');
    setTargetPerWeek('7');
    setReminderTime('07:00');
    setIcon('Flame');
    setColor(COLOR_PALETTE[0]);
    setShowIconPicker(false);
    setFormError('');
    setHabitModalOpen(true);
  };

  const openEditModal = (habit: Habit) => {
    setEditingHabit(habit);
    setTitle(habit.title);
    setDescription(habit.description);
    setCategory(habit.category);
    setFrequency(habit.frequency);
    setTargetPerWeek(String(habit.targetPerWeek));
    setReminderTime(habit.reminderTime);
    setIcon(habit.icon || 'Flame');
    setColor(habit.color || COLOR_PALETTE[0]);
    setShowIconPicker(false);
    setFormError('');
    setHabitModalOpen(true);
  };

  const handleSaveHabit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError('Habit name is required.');
      return;
    }
    const target = Math.max(1, Math.min(7, Number(targetPerWeek) || 7));
    const payload = {
      title: title.trim(),
      description: description.trim() || 'Daily discipline commitment.',
      category,
      icon,
      color,
      frequency,
      targetPerWeek: target,
      reminderTime: reminderTime || '07:00',
    };
    if (editingHabit) {
      updateHabit(editingHabit.id, payload);
    } else {
      addHabit(payload);
    }
    setHabitModalOpen(false);
  };

  const handleAddStarterPack = () => {
    createStarterHabits().forEach((starter) => addHabit(starter));
  };

  const shiftCalendarMonth = (delta: number) => {
    const d = new Date(calYear, calMonth + delta, 1);
    setCalYear(d.getFullYear());
    setCalMonth(d.getMonth());
  };

  const primaryAccent = isDark ? '#36D6C4' : '#159D91';
  const secondaryAccent = isDark ? '#75A7FF' : '#527FD1';
  const gridColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.07)';
  const tickColor = isDark ? '#94A3B8' : '#64748B';
  const tooltipStyle = {
    backgroundColor: isDark ? 'rgba(16, 24, 39, 0.94)' : 'rgba(255, 255, 255, 0.95)',
    border: isDark ? '1px solid rgba(255,255,255,0.14)' : '1px solid rgba(15,23,42,0.08)',
    borderRadius: '12px',
    color: isDark ? '#F8FAFC' : '#0F172A',
    fontSize: '12px',
  };
  const barCursorStyle = {
    fill: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(15, 23, 42, 0.05)',
  };

  const inputCls =
    'w-full h-10 px-3 text-sm rounded-xl bg-white/70 dark:bg-white/6 border border-slate-200 dark:border-white/14 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#159D91]/40 dark:focus:ring-[#36D6C4]/40';
  const labelCls = 'block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5';

  return (
    <div className="space-y-6">
      {/* Signature ABINOV BUILDS Header */}
      <GlassCard
        padding="lg"
        className="relative overflow-hidden border-[#159D91]/30 dark:border-[#36D6C4]/30"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <p className="text-xs font-semibold tracking-wider text-[#159D91] dark:text-[#36D6C4]">
              LIFE OS · HABIT DISCIPLINE MODULE
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              ABINOV BUILDS
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 font-medium">
              &ldquo;Build your habits. Build your discipline. Build yourself.&rdquo;
            </p>
          </div>

          <div className="flex items-center gap-5 shrink-0">
            <ProgressRing percentage={todayPct} size={90} strokeWidth={8} sublabel="Today" />
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#159D91] dark:bg-[#36D6C4] text-white dark:text-[#080D18] text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              New Habit
            </button>
          </div>
        </div>
      </GlassCard>

      {/* A. Habit KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KPIWidget
          label="Today's Habits"
          value={`${todayCompletedCount}/${state.habits.length}`}
          detail={`${todayPct}% completed today`}
          icon={<Flame className="w-4 h-4" />}
          tone="primary"
        />
        <KPIWidget
          label="Weekly Consistency"
          value={`${weeklyConsistency}%`}
          detail="Rolling 7-day average"
          icon={<Sparkles className="w-4 h-4" />}
          tone="positive"
        />
        <KPIWidget
          label="Monthly Consistency"
          value={`${monthlyConsistency}%`}
          detail="Rolling 30-day average"
          icon={<Compass className="w-4 h-4" />}
          tone="secondary"
        />
        <KPIWidget
          label="Top Active Streak"
          value={`${topStreak}d`}
          detail="Consecutive days kept"
          icon={<Award className="w-4 h-4" />}
          tone="warning"
        />
      </div>

      {/* B. Today's Habits Grid */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Daily Habits Checklist
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
            {state.habits.length} active protocols
          </span>
        </div>

        {state.habits.length === 0 ? (
          <GlassCard>
            <EmptyState
              icon={<Flame className="w-5 h-5" />}
              title="No habits configured yet"
              description="Create your own daily discipline habits in ABINOV BUILDS or optionally load 3 starter habits."
              actionLabel="Create First Habit"
              onAction={openCreateModal}
            />
            <div className="pb-6 flex justify-center">
              <button
                type="button"
                onClick={handleAddStarterPack}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-white/8"
              >
                Optional: Add 3 Starter Habits
              </button>
            </div>
          </GlassCard>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {habitSummaries.map((item) => (
              <HabitCard
                key={item.habit.id}
                habit={item.habit}
                completedToday={item.completedToday}
                streak={item.streak}
                consistencyRate={item.rate30}
                todayNote={item.todayNote}
                onToggleToday={(id) => toggleHabitLog(id, today)}
                onOpenNote={(h) => {
                  setNoteModalHabit(h);
                  setNoteText(item.todayNote || '');
                }}
                onEdit={openEditModal}
                onDelete={(h) => setConfirmDelete(h)}
              />
            ))}
          </div>
        )}
      </section>

      {/* C. Visualizations: Heatmap + Weekly & Monthly Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <GlassCard padding="md" className="lg:col-span-1 flex flex-col justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              35-Day Discipline Heatmap
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Daily habit completion density across the last 5 weeks
            </p>
            <div className="mt-5 grid grid-cols-7 gap-2">
              {heatmapDays.map((d) => {
                let bg = 'bg-slate-200/70 dark:bg-white/8';
                if (d.ratio >= 0.85) bg = 'bg-[#159D91] dark:bg-[#36D6C4]';
                else if (d.ratio >= 0.6) bg = 'bg-[#159D91]/70 dark:bg-[#36D6C4]/70';
                else if (d.ratio >= 0.35) bg = 'bg-[#159D91]/40 dark:bg-[#36D6C4]/40';
                else if (d.ratio > 0) bg = 'bg-[#159D91]/20 dark:bg-[#36D6C4]/20';
                return (
                  <div
                    key={d.iso}
                    title={`${d.iso}: ${d.done}/${d.total} completed`}
                    className={`aspect-square rounded-lg ${bg} transition-colors`}
                  />
                );
              })}
            </div>
          </div>

          <div className="mt-5 pt-3 border-t border-slate-200/60 dark:border-white/10 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span>Less</span>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-slate-200/70 dark:bg-white/8" />
              <span className="w-3 h-3 rounded bg-[#159D91]/25 dark:bg-[#36D6C4]/25" />
              <span className="w-3 h-3 rounded bg-[#159D91]/55 dark:bg-[#36D6C4]/55" />
              <span className="w-3 h-3 rounded bg-[#159D91] dark:bg-[#36D6C4]" />
            </div>
            <span>More</span>
          </div>
        </GlassCard>

        <ChartCard
          title="Weekly Habit Completion"
          subtitle="Percentage of habits completed per day (7 days)"
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={weeklySeries} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis dataKey="label" stroke={tickColor} fontSize={12} tickLine={false} axisLine={false} />
              <YAxis stroke={tickColor} fontSize={12} tickLine={false} axisLine={false} domain={[0, 100]} />
              <Tooltip cursor={barCursorStyle} contentStyle={tooltipStyle} />
              <Bar dataKey="habitRate" name="Rate (%)" fill={primaryAccent} radius={[6, 6, 0, 0]} maxBarSize={32} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard
          title="30-Day Consistency Curve"
          subtitle="Rolling monthly habit execution trend"
        >
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={monthlyTrendData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis dataKey="date" stroke={tickColor} fontSize={11} tickLine={false} axisLine={false} minTickGap={18} />
              <YAxis stroke={tickColor} fontSize={12} tickLine={false} axisLine={false} domain={[0, 100]} />
              <Tooltip contentStyle={tooltipStyle} />
              <Line
                type="monotone"
                dataKey="rate"
                name="Completion (%)"
                stroke={secondaryAccent}
                strokeWidth={2}
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* D. Monthly Habit Calendar & E. Encouraging Insights */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <GlassCard padding="md" className="lg:col-span-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200/60 dark:border-white/10">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Habit Calendar
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Inspect or toggle completion history across the month
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedHabitId}
                onChange={(e) => setSelectedHabitId(e.target.value)}
                aria-label="Filter calendar by habit"
                className="h-9 px-3 text-xs rounded-xl bg-white/70 dark:bg-white/6 border border-slate-200 dark:border-white/14 text-slate-800 dark:text-slate-100"
              >
                <option value="ALL">All Habits Combined</option>
                {state.habits.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.title}
                  </option>
                ))}
              </select>
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => shiftCalendarMonth(-1)}
                  aria-label="Previous month"
                  className="p-2 rounded-lg hover:bg-slate-200/60 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 min-w-[105px] text-center">
                  {new Date(calYear, calMonth, 1).toLocaleDateString('en-US', {
                    month: 'short',
                    year: 'numeric',
                  })}
                </span>
                <button
                  type="button"
                  onClick={() => shiftCalendarMonth(1)}
                  aria-label="Next month"
                  className="p-2 rounded-lg hover:bg-slate-200/60 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-7 gap-1.5 text-center text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          <div className="mt-1 grid grid-cols-7 gap-1.5">
            {Array.from({ length: firstWeekdayOffset }).map((_, i) => (
              <div key={`empty-${i}`} />
            ))}
            {calendarDays.map((iso) => {
              const dayNum = Number(iso.slice(-2));
              const isFuture = iso > today;
              const isToday = iso === today;

              let completed = false;
              let ratio = 0;

              if (selectedHabitId === 'ALL') {
                const done = state.habitLogs.filter((l) => l.date === iso && l.completed).length;
                ratio = state.habits.length > 0 ? done / state.habits.length : 0;
                completed = ratio >= 0.7;
              } else {
                completed = state.habitLogs.some(
                  (l) => l.habitId === selectedHabitId && l.date === iso && l.completed
                );
                ratio = completed ? 1 : 0;
              }

              const canToggle = selectedHabitId !== 'ALL' && !isFuture;

              return (
                <button
                  key={iso}
                  type="button"
                  disabled={!canToggle}
                  onClick={() => canToggle && toggleHabitLog(selectedHabitId, iso)}
                  title={
                    selectedHabitId === 'ALL'
                      ? `${iso}: ${Math.round(ratio * 100)}% completed`
                      : `Click to toggle ${iso}`
                  }
                  className={`h-10 rounded-xl flex flex-col items-center justify-center text-xs font-mono-tabular transition-colors ${
                    isToday ? 'ring-1 ring-[#159D91] dark:ring-[#36D6C4]' : ''
                  } ${
                    isFuture
                      ? 'opacity-35 text-slate-400 cursor-default'
                      : completed
                        ? 'bg-[#159D91]/20 dark:bg-[#36D6C4]/22 text-[#159D91] dark:text-[#36D6C4] font-semibold'
                        : ratio > 0
                          ? 'bg-[#527FD1]/14 dark:bg-[#75A7FF]/15 text-slate-800 dark:text-slate-100'
                          : 'bg-slate-200/45 dark:bg-white/5 text-slate-600 dark:text-slate-400'
                  } ${canToggle ? 'hover:ring-1 hover:ring-[#36D6C4]/70 cursor-pointer' : ''}`}
                >
                  <span>{dayNum}</span>
                </button>
              );
            })}
          </div>
          {selectedHabitId === 'ALL' && (
            <p className="mt-3 text-[11px] text-slate-500 dark:text-slate-400">
              Select an individual habit above to toggle past dates directly on the calendar.
            </p>
          )}
        </GlassCard>

        {/* E. Habit Insights */}
        <GlassCard padding="md" className="flex flex-col justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Habit Insights
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Steady observations from your recent rhythm
            </p>

            {insights ? (
              <div className="mt-5 divide-y divide-slate-200/60 dark:divide-white/10">
                <div className="pb-3.5">
                  <p className="text-xs font-medium text-[#159D91] dark:text-[#36D6C4]">
                    Most Consistent Streak
                  </p>
                  <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                    {insights.mostConsistent.habit.title}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {insights.mostConsistent.streak} consecutive days active — your strongest anchor.
                  </p>
                </div>

                <div className="py-3.5">
                  <p className="text-xs font-medium text-[#16A34A] dark:text-[#34D399]">
                    Highest Completion Rate
                  </p>
                  <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                    {insights.highestRate.habit.title} ({insights.highestRate.rate30}%)
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Maintained reliably over the past 30 days.
                  </p>
                </div>

                <div className="py-3.5">
                  <p className="text-xs font-medium text-[#527FD1] dark:text-[#75A7FF]">
                    Weekly Momentum
                  </p>
                  <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                    {insights.weeklyImprovement.habit.title}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    7-day rate is {insights.weeklyImprovement.rate7}% vs{' '}
                    {insights.weeklyImprovement.rate30}% monthly average.
                  </p>
                </div>

                <div className="pt-3.5">
                  <p className="text-xs font-medium text-amber-600 dark:text-amber-400">
                    Gentle Focus Area
                  </p>
                  <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                    {insights.gentleFocus.habit.title}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Currently at {insights.gentleFocus.rate30}%. A smaller daily trigger or earlier
                    reminder at {insights.gentleFocus.habit.reminderTime} can make this effortless.
                  </p>
                </div>
              </div>
            ) : (
              <p className="mt-6 text-xs text-slate-500 dark:text-slate-400">
                Add habits to unlock personal insights.
              </p>
            )}
          </div>
        </GlassCard>
      </div>

      {/* Add / Edit Habit Modal */}
      <Modal
        open={habitModalOpen}
        onClose={() => setHabitModalOpen(false)}
        title={editingHabit ? 'Edit Habit' : 'New Habit — ABINOV BUILDS'}
      >
        <form onSubmit={handleSaveHabit} className="space-y-4">
          <div className="flex items-end gap-2.5">
            <button
              type="button"
              onClick={() => setShowIconPicker((v) => !v)}
              title="Choose habit icon & color"
              aria-label="Choose habit icon and color"
              className="w-10 h-10 rounded-xl border border-slate-200 dark:border-white/14 bg-white/70 dark:bg-white/6 flex items-center justify-center shrink-0 hover:border-[#159D91] dark:hover:border-[#36D6C4]"
            >
              <LucideDynamicIcon name={icon} className="w-4 h-4" style={{ color }} fallback={Flame} />
            </button>
            <div className="flex-1">
              <label className={labelCls}>Habit Name</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Study programming"
                className={inputCls}
                autoFocus
              />
            </div>
          </div>

          {showIconPicker && (
            <IconPicker
              selectedIcon={icon}
              onSelectIcon={setIcon}
              selectedColor={color}
              onSelectColor={setColor}
            />
          )}

          <div>
            <label className={labelCls}>Description</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Clear definition of daily completion"
              className={inputCls}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as Habit['category'])}
                className={inputCls}
              >
                <option value="Discipline">Discipline</option>
                <option value="Learning">Learning</option>
                <option value="Health">Health</option>
                <option value="Mindfulness">Mindfulness</option>
                <option value="Academic">Academic</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Frequency</label>
              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as HabitFrequency)}
                className={inputCls}
              >
                <option value="Daily">Daily</option>
                <option value="Weekly">Weekly</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Weekly Target (days)</label>
              <input
                type="number"
                min="1"
                max="7"
                value={targetPerWeek}
                onChange={(e) => setTargetPerWeek(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Reminder Time</label>
              <input
                type="time"
                value={reminderTime}
                onChange={(e) => setReminderTime(e.target.value)}
                className={inputCls}
              />
            </div>
          </div>
          {formError && <p className="text-xs text-red-500 font-medium">{formError}</p>}
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setHabitModalOpen(false)}
              className="px-4 py-2 text-sm font-medium rounded-xl border border-slate-200 dark:border-white/14 text-slate-700 dark:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-sm font-semibold rounded-xl bg-[#159D91] dark:bg-[#36D6C4] text-white dark:text-[#080D18]"
            >
              {editingHabit ? 'Save Changes' : 'Create Habit'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Daily Note Modal */}
      <Modal
        open={!!noteModalHabit}
        onClose={() => setNoteModalHabit(null)}
        title={`Today's Note — ${noteModalHabit?.title ?? ''}`}
        maxWidth="sm"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (noteModalHabit) {
              updateHabitNote(noteModalHabit.id, today, noteText.trim());
            }
            setNoteModalHabit(null);
          }}
          className="space-y-4"
        >
          <textarea
            rows={3}
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder="Record a brief reflection or observation..."
            className="w-full p-3 text-sm rounded-xl bg-white/70 dark:bg-white/6 border border-slate-200 dark:border-white/14 text-slate-900 dark:text-white focus:outline-none"
            autoFocus
          />
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setNoteModalHabit(null)}
              className="px-4 py-2 text-sm rounded-xl border border-slate-200 dark:border-white/14 text-slate-700 dark:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-semibold rounded-xl bg-[#159D91] dark:bg-[#36D6C4] text-white dark:text-[#080D18]"
            >
              Save Note
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        onConfirm={() => confirmDelete && deleteHabit(confirmDelete.id)}
        title="Delete Habit"
        message={`Remove "${confirmDelete?.title}" and its completion history from ABINOV BUILDS?`}
      />
    </div>
  );
};
