import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Download, CheckCircle2, Flame, BookOpen, Dumbbell, Wallet } from 'lucide-react';
import { useLifeOS } from '../context/LifeOSContext';
import { GlassCard } from '../components/GlassCard';
import { KPIWidget } from '../components/KPIWidget';
import { ChartCard } from '../components/ChartCard';
import { DateFilter, PeriodFilter } from '../components/DateFilter';
import { formatCurrency, formatHours, formatMoneyPaise } from '../utils/formatters';
import { getLastNDaysISO, todayISO } from '../utils/dateUtils';
import {
  getHabitStreak,
  getOverallHabitConsistency,
  getStudyBySubject,
  getStudySessionMinutes,
} from '../utils/calculations';
import { paiseToRupees, sumPaise } from '../utils/currencyUtils';

const DOMAIN_TABS = ['All', 'Productivity', 'Habits', 'Study', 'Fitness', 'Finance'] as const;
type DomainTab = (typeof DOMAIN_TABS)[number];

const PERIOD_DAYS: Record<PeriodFilter, number> = {
  daily: 1,
  weekly: 7,
  monthly: 30,
  yearly: 365,
};

const COLORS_DARK = ['#36D6C4', '#75A7FF', '#9B7BFF', '#34D399', '#FBBF24', '#F87171'];
const COLORS_LIGHT = ['#159D91', '#527FD1', '#7C5CFA', '#16A34A', '#D97706', '#DC2626'];

export const AnalyticsPage: React.FC = () => {
  const { state, notify } = useLifeOS();
  const isDark = state.user.theme === 'dark';
  const currency = state.user.currency;
  const privacy = state.user.privacyMode;
  const tz = state.user.timezone || undefined;
  const today = todayISO(tz);

  const [period, setPeriod] = useState<PeriodFilter>('weekly');
  const [domain, setDomain] = useState<DomainTab>('All');

  const daysCount = PERIOD_DAYS[period];
  const windowDates = useMemo(() => getLastNDaysISO(daysCount, new Date(), tz), [daysCount, tz]);
  const windowSet = useMemo(() => new Set(windowDates), [windowDates]);

  const summary = useMemo(() => {
    const tasksInWindow = state.tasks.filter(
      (t) => windowSet.has(t.dueDate) || (t.completedAt && windowSet.has(t.completedAt.slice(0, 10)))
    );
    const tasksCompleted = tasksInWindow.filter((t) => t.status === 'Completed').length;
    const taskRate =
      tasksInWindow.length > 0 ? Math.round((tasksCompleted / tasksInWindow.length) * 100) : 0;

    const habitConsistency = getOverallHabitConsistency(
      state.habits,
      state.habitLogs,
      daysCount,
      new Date(),
      tz
    );

    const studyMinutes = Math.round(
      state.studySessions
        .filter((s) => windowSet.has(s.date))
        .reduce((a, s) => a + getStudySessionMinutes(s), 0)
    );

    const workoutMinutes = state.workouts
      .filter((w) => windowSet.has(w.date))
      .reduce((a, w) => a + Math.max(0, w.durationMinutes), 0);
    const workoutCount = state.workouts.filter((w) => windowSet.has(w.date)).length;

    const incomePaise = sumPaise(
      state.transactions
        .filter((t) => t.type === 'income' && windowSet.has(t.date))
        .map((t) => t.amountPaise)
    );

    const expensesPaise = sumPaise(
      state.transactions
        .filter((t) => t.type === 'expense' && windowSet.has(t.date))
        .map((t) => t.amountPaise)
    );

    const budgetUtil =
      state.budget.monthlyLimitPaise > 0
        ? Math.round((expensesPaise / state.budget.monthlyLimitPaise) * 100)
        : 0;

    return {
      tasksCompleted,
      taskTotal: tasksInWindow.length,
      taskRate,
      habitConsistency,
      studyMinutes,
      workoutMinutes,
      workoutCount,
      incomePaise,
      expensesPaise,
      savingsPaise: incomePaise - expensesPaise,
      budgetUtil,
    };
  }, [state, windowSet, daysCount, tz]);

  // Chart series adapted cleanly to selected period
  const timeSeries = useMemo(() => {
    const bucketDates =
      period === 'yearly'
        ? Array.from({ length: 12 }, (_, i) => {
            const d = new Date();
            d.setMonth(d.getMonth() - (11 - i));
            return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
          })
        : period === 'daily'
          ? [today]
          : windowDates;

    const totalHabits = state.habits.length;

    return bucketDates.map((key) => {
      const matchFn = (iso: string) => (period === 'yearly' ? iso.startsWith(key) : iso === key);

      const tasksDone = state.tasks.filter(
        (t) =>
          t.status === 'Completed' &&
          (matchFn(t.dueDate) || (t.completedAt && matchFn(t.completedAt.slice(0, 10))))
      ).length;

      const habitsDone = state.habitLogs.filter((l) => l.completed && matchFn(l.date)).length;
      const denom = totalHabits > 0 ? (period === 'yearly' ? totalHabits * 30 : totalHabits) : 0;
      const habitRate = denom > 0 ? Math.min(100, Math.round((habitsDone / denom) * 100)) : 0;

      const studyHours = Number(
        (
          state.studySessions
            .filter((s) => matchFn(s.date))
            .reduce((a, s) => a + getStudySessionMinutes(s), 0) / 60
        ).toFixed(1)
      );

      const fitnessMinutes = state.workouts
        .filter((w) => matchFn(w.date))
        .reduce((a, w) => a + Math.max(0, w.durationMinutes), 0);

      const expensesPaise = sumPaise(
        state.transactions
          .filter((t) => t.type === 'expense' && matchFn(t.date))
          .map((t) => t.amountPaise)
      );

      const incomePaise = sumPaise(
        state.transactions
          .filter((t) => t.type === 'income' && matchFn(t.date))
          .map((t) => t.amountPaise)
      );

      const label =
        period === 'yearly'
          ? new Date(`${key}-01T00:00:00`).toLocaleDateString('en-US', { month: 'short' })
          : key.slice(5);

      return {
        label,
        tasksDone,
        habitRate,
        studyHours,
        fitnessMinutes,
        expenses: paiseToRupees(expensesPaise),
        income: paiseToRupees(incomePaise),
      };
    });
  }, [period, windowDates, state, today]);

  const studyBySubject = useMemo(
    () =>
      getStudyBySubject(state, daysCount, new Date(), tz).map((item) => ({
        ...item,
        displaySubject: item.archived ? `${item.subject} (Archived)` : item.subject,
      })),
    [state, daysCount, tz]
  );

  const habitStreaksData = useMemo(
    () =>
      state.habits.map((h) => ({
        name: h.title.length > 18 ? `${h.title.slice(0, 17)}…` : h.title,
        streak: getHabitStreak(h.id, state.habitLogs, new Date(), tz),
      })),
    [state.habits, state.habitLogs, tz]
  );

  const expenseCatData = useMemo(() => {
    const mapPaise: Record<string, number> = {};
    state.transactions
      .filter((t) => t.type === 'expense' && windowSet.has(t.date))
      .forEach((t) => {
        mapPaise[t.category] = sumPaise([mapPaise[t.category] ?? 0, t.amountPaise]);
      });
    return Object.entries(mapPaise)
      .map(([name, valuePaise]) => ({
        name,
        valuePaise,
        value: paiseToRupees(valuePaise),
      }))
      .sort((a, b) => b.valuePaise - a.valuePaise);
  }, [state.transactions, windowSet]);

  const exportCSV = () => {
    const rows = [
      [
        'Date/Period',
        'Tasks Completed',
        'Habit Rate (%)',
        'Study Hours',
        'Fitness (min)',
        `Income (${currency})`,
        `Expenses (${currency})`,
      ],
      ...timeSeries.map((r) => [
        r.label,
        r.tasksDone,
        r.habitRate,
        r.studyHours,
        r.fitnessMinutes,
        r.income.toFixed(2),
        r.expenses.toFixed(2),
      ]),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `life-os-analytics-${period}-${today}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Analytics CSV exported');
  };

  const primaryAccent = isDark ? '#36D6C4' : '#159D91';
  const secondaryAccent = isDark ? '#75A7FF' : '#527FD1';
  const positiveAccent = isDark ? '#34D399' : '#16A34A';
  const warningAccent = isDark ? '#FBBF24' : '#D97706';
  const gridColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.07)';
  const tickColor = isDark ? '#94A3B8' : '#64748B';
  const pieColors = isDark ? COLORS_DARK : COLORS_LIGHT;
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

  const show = (d: DomainTab) => domain === 'All' || domain === d;

  return (
    <div className="space-y-6">
      <GlassCard padding="lg">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Live Cross-Domain Intelligence
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Analytics Centre
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <DateFilter value={period} onChange={setPeriod} />
            <button
              type="button"
              onClick={exportCSV}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-white/8 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-slate-200/60 dark:border-white/10 flex flex-wrap gap-1.5">
          {DOMAIN_TABS.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDomain(d)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                domain === d
                  ? 'bg-[#159D91]/15 dark:bg-[#36D6C4]/18 text-[#159D91] dark:text-[#36D6C4]'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {d}
            </button>
          ))}
        </div>
      </GlassCard>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
        <KPIWidget
          label="Task Completion"
          value={`${summary.taskRate}%`}
          detail={`${summary.tasksCompleted}/${summary.taskTotal} tasks`}
          icon={<CheckCircle2 className="w-4 h-4" />}
          tone="primary"
        />
        <KPIWidget
          label="Habit Consistency"
          value={`${summary.habitConsistency}%`}
          detail={`Over ${daysCount}d window`}
          icon={<Flame className="w-4 h-4" />}
          tone="positive"
        />
        <KPIWidget
          label="Study Output"
          value={formatHours(summary.studyMinutes)}
          detail={`${studyBySubject.length} subject(s) tracked`}
          icon={<BookOpen className="w-4 h-4" />}
          tone="secondary"
        />
        <KPIWidget
          label="Fitness Volume"
          value={formatHours(summary.workoutMinutes)}
          detail={`${summary.workoutCount} sessions`}
          icon={<Dumbbell className="w-4 h-4" />}
          tone="warning"
        />
        <KPIWidget
          label="Net Savings"
          value={formatMoneyPaise(summary.savingsPaise, currency, privacy)}
          detail={`Spent ${formatMoneyPaise(summary.expensesPaise, currency, privacy)}`}
          icon={<Wallet className="w-4 h-4" />}
          tone={summary.savingsPaise >= 0 ? 'positive' : 'danger'}
        />
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {show('Productivity') && (
          <ChartCard
            title="Productivity & Task Completion"
            subtitle={`Completed tasks across ${period} window`}
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={timeSeries} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="label" stroke={tickColor} fontSize={11} tickLine={false} axisLine={false} minTickGap={16} />
                <YAxis stroke={tickColor} fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip cursor={barCursorStyle} contentStyle={tooltipStyle} />
                <Bar dataKey="tasksDone" name="Completed Tasks" fill={primaryAccent} radius={[6, 6, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        )}

        {show('Habits') && (
          <ChartCard
            title="Habit Consistency Rate"
            subtitle="ABINOV BUILDS completion percentage"
          >
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={timeSeries} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="label" stroke={tickColor} fontSize={11} tickLine={false} axisLine={false} minTickGap={16} />
                <YAxis stroke={tickColor} fontSize={12} tickLine={false} axisLine={false} domain={[0, 100]} />
                <Tooltip contentStyle={tooltipStyle} />
                <Line type="monotone" dataKey="habitRate" name="Consistency (%)" stroke={positiveAccent} strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </ChartCard>
        )}

        {show('Habits') && (
          <ChartCard
            title="Active Habit Streaks"
            subtitle="Current consecutive days per habit"
          >
            {habitStreaksData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
                Add habits in ABINOV BUILDS to track streaks.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={habitStreaksData} layout="vertical" margin={{ top: 4, right: 16, left: 10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} />
                  <XAxis type="number" stroke={tickColor} fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis type="category" dataKey="name" width={130} stroke={tickColor} fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip cursor={barCursorStyle} contentStyle={tooltipStyle} />
                  <Bar dataKey="streak" name="Days" fill={primaryAccent} radius={[0, 6, 6, 0]} barSize={16} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </ChartCard>
        )}

        {show('Study') && (
          <ChartCard
            title="Study Hours Trend"
            subtitle="Logged focus hours over time"
          >
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={timeSeries} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="anaStudy" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={secondaryAccent} stopOpacity={0.35} />
                    <stop offset="95%" stopColor={secondaryAccent} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="label" stroke={tickColor} fontSize={11} tickLine={false} axisLine={false} minTickGap={16} />
                <YAxis stroke={tickColor} fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Area type="monotone" dataKey="studyHours" name="Hours" stroke={secondaryAccent} strokeWidth={2} fill="url(#anaStudy)" />
              </AreaChart>
            </ResponsiveContainer>
          </ChartCard>
        )}

        {show('Study') && (
          <ChartCard
            title="Study Subject Allocation"
            subtitle="Includes archived subjects for historical accuracy"
          >
            {studyBySubject.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
                No study sessions recorded in this period.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={studyBySubject} layout="vertical" margin={{ top: 4, right: 16, left: 10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} />
                  <XAxis type="number" stroke={tickColor} fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis type="category" dataKey="displaySubject" width={145} stroke={tickColor} fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip cursor={barCursorStyle} contentStyle={tooltipStyle} />
                  <Bar dataKey="hours" name="Hours" fill={secondaryAccent} radius={[0, 6, 6, 0]} barSize={16} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </ChartCard>
        )}

        {show('Fitness') && (
          <ChartCard
            title="Fitness Activity Volume"
            subtitle="Active training minutes across period"
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={timeSeries} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="label" stroke={tickColor} fontSize={11} tickLine={false} axisLine={false} minTickGap={16} />
                <YAxis stroke={tickColor} fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip cursor={barCursorStyle} contentStyle={tooltipStyle} />
                <Bar dataKey="fitnessMinutes" name="Minutes" fill={warningAccent} radius={[6, 6, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        )}

        {show('Finance') && (
          <ChartCard
            title="Income vs Expenses"
            subtitle="Cashflow dynamics in selected timeframe"
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={timeSeries} margin={{ top: 8, right: 12, left: -6, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="label" stroke={tickColor} fontSize={11} tickLine={false} axisLine={false} minTickGap={16} />
                <YAxis stroke={tickColor} fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip
                  cursor={barCursorStyle}
                  contentStyle={tooltipStyle}
                  formatter={(v) => formatCurrency(Number(v ?? 0), currency, privacy)}
                />
                <Bar dataKey="income" name="Income" fill={positiveAccent} radius={[5, 5, 0, 0]} />
                <Bar dataKey="expenses" name="Expenses" fill={warningAccent} radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        )}

        {show('Finance') && (
          <ChartCard
            title="Expense Categories"
            subtitle="Share of spending by category"
          >
            {expenseCatData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
                No expenses recorded in this period.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={expenseCatData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={80}
                    paddingAngle={3}
                  >
                    {expenseCatData.map((e, i) => (
                      <Cell key={e.name} fill={pieColors[i % pieColors.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(v) => formatCurrency(Number(v ?? 0), currency, privacy)}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </ChartCard>
        )}
      </div>
    </div>
  );
};
