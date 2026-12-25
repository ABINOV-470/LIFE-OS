import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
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
import {
  CheckCircle2,
  Flame,
  BookOpen,
  TrendingUp,
  Wallet,
  PiggyBank,
  Plus,
  Dumbbell,
  Target,
  Check,
} from 'lucide-react';
import { useLifeOS } from '../context/LifeOSContext';
import { GlassCard } from '../components/GlassCard';
import { KPIWidget } from '../components/KPIWidget';
import { ChartCard } from '../components/ChartCard';
import { ProgressRing } from '../components/ProgressRing';
import { Modal } from '../components/Modal';
import { QuickAddTab } from '../components/QuickAddModal';
import {
  formatReadableDate,
  getTimeGreeting,
  todayISO,
} from '../utils/dateUtils';
import {
  getDashboardMetrics,
  getExpenseBreakdown,
  getWeeklySeries,
} from '../utils/calculations';
import { paiseToRupees, sumPaise } from '../utils/currencyUtils';
import { formatCurrency, formatMoneyPaise } from '../utils/formatters';

interface DashboardPageProps {
  onQuickAdd: (tab: QuickAddTab) => void;
}

const PIE_COLORS_DARK = ['#36D6C4', '#75A7FF', '#9B7BFF', '#34D399', '#FBBF24', '#F87171', '#A3E635'];
const PIE_COLORS_LIGHT = ['#159D91', '#527FD1', '#7C5CFA', '#16A34A', '#D97706', '#DC2626', '#65A30D'];

export const DashboardPage: React.FC<DashboardPageProps> = ({ onQuickAdd }) => {
  const { state, toggleHabitLog } = useLifeOS();
  const navigate = useNavigate();
  const [habitModalOpen, setHabitModalOpen] = useState(false);

  const isDark = state.user.theme === 'dark';
  const currency = state.user.currency;
  const privacy = state.user.privacyMode;
  const tz = state.user.timezone || undefined;
  const today = todayISO(tz);

  const metrics = useMemo(() => getDashboardMetrics(state), [state]);
  const weeklySeries = useMemo(() => getWeeklySeries(state), [state]);
  const expenseBreakdown = useMemo(
    () => getExpenseBreakdown(state, today.slice(0, 7)),
    [state, today]
  );

  const incomeVsExpensesData = useMemo(() => {
    const monthsMap: Record<string, { month: string; incomePaise: number; expensesPaise: number }> = {};
    state.transactions.forEach((tx) => {
      const ym = tx.date.slice(0, 7);
      if (!ym) return;
      if (!monthsMap[ym]) {
        const d = new Date(`${ym}-01T00:00:00`);
        monthsMap[ym] = {
          month: Number.isNaN(d.getTime())
            ? ym
            : d.toLocaleDateString('en-US', { month: 'short' }),
          incomePaise: 0,
          expensesPaise: 0,
        };
      }
      if (tx.type === 'income') {
        monthsMap[ym].incomePaise = sumPaise([monthsMap[ym].incomePaise, tx.amountPaise]);
      } else {
        monthsMap[ym].expensesPaise = sumPaise([monthsMap[ym].expensesPaise, tx.amountPaise]);
      }
    });
    return Object.entries(monthsMap)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, v]) => ({
        month: v.month,
        income: paiseToRupees(v.incomePaise),
        expenses: paiseToRupees(v.expensesPaise),
      }));
  }, [state.transactions]);

  const primaryAccent = isDark ? '#36D6C4' : '#159D91';
  const secondaryAccent = isDark ? '#75A7FF' : '#527FD1';
  const positiveAccent = isDark ? '#34D399' : '#16A34A';
  const warningAccent = isDark ? '#FBBF24' : '#D97706';
  const gridColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.07)';
  const tickColor = isDark ? '#94A3B8' : '#64748B';
  const pieColors = isDark ? PIE_COLORS_DARK : PIE_COLORS_LIGHT;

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

  const quickActions = [
    { label: 'Add Task', icon: Plus, onClick: () => onQuickAdd('task') },
    { label: 'Log Study', icon: BookOpen, onClick: () => onQuickAdd('study') },
    { label: 'Record Expense', icon: Wallet, onClick: () => onQuickAdd('expense') },
    { label: 'Complete Habit', icon: Flame, onClick: () => setHabitModalOpen(true) },
    { label: 'Add Workout', icon: Dumbbell, onClick: () => onQuickAdd('workout') },
    { label: 'Create Goal', icon: Target, onClick: () => onQuickAdd('goal') },
  ];

  const greetingMessage =
    metrics.todaysTasksCount === 0 && metrics.totalHabits === 0
      ? 'Clean workspace ready. Add your first task, habit, or study block to build momentum.'
      : metrics.dailyCompletionPct >= 75
        ? 'Strong momentum today. Stay steady through your final evening blocks.'
        : metrics.dailyCompletionPct >= 40
          ? 'Balanced progress underway. Prioritize your next deep-work block.'
          : 'A fresh canvas ahead. Start with one high-leverage task and one anchor habit.';

  return (
    <div className="space-y-6">
      {/* Welcome Hero Section */}
      <GlassCard padding="lg">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {formatReadableDate(today)} · Personal Operating System
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              {getTimeGreeting()}, {state.user.name}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {greetingMessage}
            </p>
          </div>

          <div className="flex items-center gap-5 shrink-0">
            <ProgressRing
              percentage={metrics.dailyCompletionPct}
              size={92}
              strokeWidth={8}
              sublabel="Today"
            />
            <div className="text-xs space-y-1.5 text-slate-600 dark:text-slate-300">
              <div>
                <span className="text-slate-500 dark:text-slate-400">Tasks: </span>
                <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                  {metrics.completedTodaysTasks}/{metrics.todaysTasksCount}
                </span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400">Habits: </span>
                <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                  {metrics.completedHabitsToday}/{metrics.totalHabits}
                </span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400">Study today: </span>
                <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                  {metrics.studyHoursToday}h
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Quick Actions Strip */}
        <div className="mt-6 pt-5 border-t border-slate-200/60 dark:border-white/10 flex flex-wrap gap-2">
          {quickActions.map((action) => {
            const Icon = action.icon;
            return (
              <button
                key={action.label}
                type="button"
                onClick={action.onClick}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium bg-white/65 dark:bg-white/7 border border-slate-200/80 dark:border-white/12 text-slate-800 dark:text-slate-100 hover:border-[#159D91]/60 dark:hover:border-[#36D6C4]/60 transition-colors whitespace-nowrap shrink-0"
              >
                <Icon className="w-3.5 h-3.5 text-[#159D91] dark:text-[#36D6C4]" />
                <span>{action.label}</span>
              </button>
            );
          })}
        </div>
      </GlassCard>

      {/* 6 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        <KPIWidget
          label="Tasks Completed Today"
          value={`${metrics.completedTodaysTasks}/${metrics.todaysTasksCount}`}
          detail={`${Math.max(0, metrics.todaysTasksCount - metrics.completedTodaysTasks)} remaining in My Day`}
          icon={<CheckCircle2 className="w-4 h-4" />}
          tone="primary"
          onClick={() => navigate('/my-day')}
        />
        <KPIWidget
          label="Habits Completed Today"
          value={`${metrics.completedHabitsToday}/${metrics.totalHabits}`}
          detail="ABINOV BUILDS daily rhythm"
          icon={<Flame className="w-4 h-4" />}
          tone="positive"
          onClick={() => navigate('/abinov-builds')}
        />
        <KPIWidget
          label="Study & Work Hours"
          value={`${metrics.studyHoursWeek}h`}
          detail={`${metrics.studyHoursToday}h logged today`}
          icon={<BookOpen className="w-4 h-4" />}
          tone="secondary"
          onClick={() => navigate('/study-work')}
        />
        <KPIWidget
          label="Weekly Consistency"
          value={`${metrics.weeklyHabitConsistency}%`}
          detail={`30-day average: ${metrics.monthlyHabitConsistency}%`}
          icon={<TrendingUp className="w-4 h-4" />}
          tone="primary"
          onClick={() => navigate('/abinov-builds')}
        />
        <KPIWidget
          label="Monthly Expenses"
          value={formatMoneyPaise(metrics.monthlyExpensesPaise, currency, privacy)}
          detail={`${metrics.budgetUtilizationPct}% of monthly budget`}
          icon={<Wallet className="w-4 h-4" />}
          tone={metrics.budgetUtilizationPct >= 85 ? 'warning' : 'secondary'}
          onClick={() => navigate('/finance')}
        />
        <KPIWidget
          label="Remaining Monthly Budget"
          value={formatMoneyPaise(metrics.remainingBudgetPaise, currency, privacy)}
          detail={`Limit: ${formatMoneyPaise(state.budget.monthlyLimitPaise, currency, privacy)}`}
          icon={<PiggyBank className="w-4 h-4" />}
          tone={metrics.remainingBudgetPaise < 0 ? 'danger' : 'positive'}
          onClick={() => navigate('/finance')}
        />
      </div>

      {/* 6 Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard
          title="Weekly Productivity"
          subtitle="Composite daily score from tasks, habits, and focus blocks"
        >
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={weeklySeries} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis dataKey="label" stroke={tickColor} fontSize={12} tickLine={false} axisLine={false} />
              <YAxis stroke={tickColor} fontSize={12} tickLine={false} axisLine={false} domain={[0, 100]} />
              <Tooltip contentStyle={tooltipStyle} />
              <Line
                type="monotone"
                dataKey="productivity"
                name="Score (%)"
                stroke={primaryAccent}
                strokeWidth={2.5}
                dot={{ r: 3.5, fill: primaryAccent }}
                activeDot={{ r: 5 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard
          title="Habit Completion"
          subtitle="ABINOV BUILDS 7-day completion rate"
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={weeklySeries} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis dataKey="label" stroke={tickColor} fontSize={12} tickLine={false} axisLine={false} />
              <YAxis stroke={tickColor} fontSize={12} tickLine={false} axisLine={false} domain={[0, 100]} />
              <Tooltip contentStyle={tooltipStyle} />
              <Bar
                dataKey="habitRate"
                name="Completion (%)"
                fill={positiveAccent}
                radius={[8, 8, 0, 0]}
                maxBarSize={36}
              />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard
          title="Study Hours Trend"
          subtitle={`Daily logged hours · Target ${state.user.dailyStudyTargetHours}h/day`}
        >
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={weeklySeries} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
              <defs>
                <linearGradient id="studyGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={secondaryAccent} stopOpacity={0.35} />
                  <stop offset="95%" stopColor={secondaryAccent} stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis dataKey="label" stroke={tickColor} fontSize={12} tickLine={false} axisLine={false} />
              <YAxis stroke={tickColor} fontSize={12} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={tooltipStyle} />
              <Area
                type="monotone"
                dataKey="studyHours"
                name="Study Hours"
                stroke={secondaryAccent}
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#studyGrad)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard
          title="Monthly Expense Breakdown"
          subtitle="Spending distribution by category this month"
        >
          {expenseBreakdown.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
              No expenses recorded this month.
            </div>
          ) : (
            <div className="h-full flex flex-col sm:flex-row items-center gap-4">
              <div className="w-full sm:w-1/2 h-48 sm:h-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={expenseBreakdown}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={76}
                      paddingAngle={3}
                    >
                      {expenseBreakdown.map((entry, idx) => (
                        <Cell key={entry.name} fill={pieColors[idx % pieColors.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(val) =>
                        formatCurrency(Number(val ?? 0), currency, privacy)
                      }
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="w-full sm:w-1/2 space-y-2 max-h-52 overflow-y-auto pr-1">
                {expenseBreakdown.slice(0, 6).map((item, idx) => (
                  <div key={item.name} className="flex items-center justify-between text-xs gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: pieColors[idx % pieColors.length] }}
                      />
                      <span className="text-slate-700 dark:text-slate-200 truncate">{item.name}</span>
                    </div>
                    <span className="font-mono-tabular text-slate-900 dark:text-white shrink-0">
                      {formatMoneyPaise(item.valuePaise, currency, privacy)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </ChartCard>

        <ChartCard
          title="Income vs Expenses"
          subtitle="Monthly cashflow comparison"
        >
          {incomeVsExpensesData.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
              Record income or expenses in Finance to compare monthly cashflow.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={incomeVsExpensesData} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="month" stroke={tickColor} fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke={tickColor} fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip
                  cursor={barCursorStyle}
                  contentStyle={tooltipStyle}
                  formatter={(val) =>
                    formatCurrency(Number(val ?? 0), currency, privacy)
                  }
                />
                <Bar dataKey="income" name="Income" fill={positiveAccent} radius={[6, 6, 0, 0]} maxBarSize={34} />
                <Bar dataKey="expenses" name="Expenses" fill={warningAccent} radius={[6, 6, 0, 0]} maxBarSize={34} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <ChartCard
          title="Goal Completion Progress"
          subtitle={`${state.goals.length} active goals across life domains`}
          heightClass="h-auto"
          action={
            <button
              type="button"
              onClick={() => navigate('/tasks-goals')}
              className="text-xs font-medium text-[#159D91] dark:text-[#36D6C4] hover:underline whitespace-nowrap"
            >
              View all
            </button>
          }
        >
          {state.goals.length === 0 ? (
            <div className="py-6 text-center space-y-2">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No long-term goals created yet.
              </p>
              <button
                type="button"
                onClick={() => onQuickAdd('goal')}
                className="text-xs font-semibold text-[#159D91] dark:text-[#36D6C4] hover:underline"
              >
                + Create your first goal
              </button>
            </div>
          ) : (
            <div className="space-y-4 py-1">
              {state.goals.slice(0, 4).map((goal) => (
                <div key={goal.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-800 dark:text-slate-100 truncate">
                      {goal.title}
                    </span>
                    <span className="font-mono-tabular text-slate-600 dark:text-slate-300 shrink-0">
                      {goal.progress}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-200/80 dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#159D91] to-[#527FD1] dark:from-[#36D6C4] dark:to-[#75A7FF] transition-all duration-300"
                      style={{ width: `${goal.progress}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </ChartCard>
      </div>

      {/* Quick Complete Habit Modal */}
      <Modal
        open={habitModalOpen}
        onClose={() => setHabitModalOpen(false)}
        title="ABINOV BUILDS — Quick Habit Check-off"
        subtitle="Build your habits. Build your discipline. Build yourself."
      >
        {state.habits.length === 0 ? (
          <div className="py-6 text-center space-y-3">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              You haven&apos;t added any habits to ABINOV BUILDS yet.
            </p>
            <button
              type="button"
              onClick={() => {
                setHabitModalOpen(false);
                navigate('/abinov-builds');
              }}
              className="px-4 py-2 rounded-xl bg-[#159D91] dark:bg-[#36D6C4] text-white dark:text-[#080D18] text-xs font-semibold"
            >
              Go to ABINOV BUILDS
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-200/60 dark:divide-white/10">
            {state.habits.map((h) => {
              const done = state.habitLogs.some(
                (l) => l.habitId === h.id && l.date === today && l.completed
              );
              return (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => toggleHabitLog(h.id, today)}
                  className="w-full flex items-center justify-between gap-3 py-3 px-2 rounded-xl hover:bg-slate-200/40 dark:hover:bg-white/6 transition-colors text-left"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-900 dark:text-white">{h.title}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {h.category} · {h.reminderTime}
                    </p>
                  </div>
                  <span
                    className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 ${
                      done
                        ? 'bg-[#159D91] dark:bg-[#36D6C4] border-[#159D91] dark:border-[#36D6C4] text-white dark:text-[#080D18]'
                        : 'border-slate-300 dark:border-white/25'
                    }`}
                  >
                    {done && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </Modal>
    </div>
  );
};
