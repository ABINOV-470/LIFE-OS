import {
  AppDataState,
  Habit,
  HabitLog,
  StudySession,
  StudyTimerState,
  Subject,
  Task,
  Transaction,
  Workout,
} from '../types/models';
import { paiseToRupees, sumPaise } from './currencyUtils';
import {
  getCurrentMonthPrefix,
  getDayLabel,
  getLastNDaysISO,
  getPreviousMonthPrefix,
  isOverdue,
  offsetISO,
  todayISO,
} from './dateUtils';

function safeFinite(val: number, fallback: number = 0): number {
  return Number.isFinite(val) && !Number.isNaN(val) ? val : fallback;
}

function safeDiv(num: number, den: number): number {
  if (!Number.isFinite(num) || !Number.isFinite(den) || den === 0) return 0;
  return num / den;
}

/**
 * Computes exact elapsed milliseconds for a timestamp-based StudyTimerState.
 * Continues advancing across route changes, browser refresh, close/reopen, and devices.
 */
export function computeTimerElapsedMs(
  timer: Pick<StudyTimerState, 'status' | 'accumulatedMs' | 'segmentStartMs'>,
  nowMs: number = Date.now()
): number {
  const base = Math.max(0, safeFinite(timer.accumulatedMs));
  if (timer.status === 'Running' && typeof timer.segmentStartMs === 'number') {
    const delta = Math.max(0, safeFinite(nowMs) - safeFinite(timer.segmentStartMs, nowMs));
    return base + delta;
  }
  return base;
}

/**
 * Calculates consecutive-day streak for a habit as of `referenceDate` (defaults to today in `timeZone`).
 */
export function getHabitStreak(
  habitId: string,
  habitLogs: HabitLog[],
  referenceDate: Date = new Date(),
  timeZone?: string
): number {
  const completedDates = new Set(
    habitLogs.filter((l) => l.habitId === habitId && l.completed).map((l) => l.date)
  );
  if (completedDates.size === 0) return 0;

  let streak = 0;
  const today = todayISO(timeZone, referenceDate);
  let offset = completedDates.has(today) ? 0 : -1;
  while (offset > -3660) {
    const iso = offsetISO(offset, referenceDate, timeZone);
    if (completedDates.has(iso)) {
      streak++;
      offset--;
    } else {
      break;
    }
  }
  return streak;
}

export function getHabitCompletionRate(
  habitId: string,
  habitLogs: HabitLog[],
  days: number = 30,
  referenceDate: Date = new Date(),
  timeZone?: string
): number {
  if (days <= 0) return 0;
  const windowDates = new Set(getLastNDaysISO(days, referenceDate, timeZone));
  const count = habitLogs.filter(
    (l) => l.habitId === habitId && l.completed && windowDates.has(l.date)
  ).length;
  return Math.min(100, Math.round(safeDiv(count, days) * 100));
}

export function getOverallHabitConsistency(
  habits: Habit[],
  habitLogs: HabitLog[],
  days: number = 7,
  referenceDate: Date = new Date(),
  timeZone?: string
): number {
  if (habits.length === 0 || days <= 0) return 0;
  const windowDates = new Set(getLastNDaysISO(days, referenceDate, timeZone));
  const habitIds = new Set(habits.map((h) => h.id));
  const completedCount = habitLogs.filter(
    (l) => l.completed && habitIds.has(l.habitId) && windowDates.has(l.date)
  ).length;
  return Math.min(100, Math.round(safeDiv(completedCount, habits.length * days) * 100));
}

export function getTaskMetrics(
  tasks: Task[],
  referenceDate: Date = new Date(),
  timeZone?: string
) {
  const today = todayISO(timeZone, referenceDate);
  const todaysTasks = tasks.filter((t) => t.isMyDay || t.dueDate === today);
  const completedTodaysTasks = todaysTasks.filter((t) => t.status === 'Completed').length;
  const completedTotal = tasks.filter((t) => t.status === 'Completed').length;
  const inProgressTotal = tasks.filter((t) => t.status === 'In Progress').length;
  const overdueCount = tasks.filter((t) => isOverdue(t.dueDate, t.status, today)).length;
  const overallCompletionPct =
    tasks.length > 0 ? Math.round(safeDiv(completedTotal, tasks.length) * 100) : 0;
  const todaysCompletionPct =
    todaysTasks.length > 0
      ? Math.round(safeDiv(completedTodaysTasks, todaysTasks.length) * 100)
      : 0;

  return {
    total: tasks.length,
    completedTotal,
    inProgressTotal,
    overdueCount,
    todaysTasksCount: todaysTasks.length,
    completedTodaysTasks,
    overallCompletionPct,
    todaysCompletionPct,
  };
}

export function getStudySessionMinutes(session: StudySession): number {
  if (typeof session.durationSeconds === 'number' && session.durationSeconds > 0) {
    return safeFinite(session.durationSeconds) / 60;
  }
  return Math.max(0, safeFinite(session.durationMinutes));
}

export function getStudyBySubject(
  state: Pick<AppDataState, 'studySessions' | 'subjects'>,
  daysWindow?: number,
  referenceDate: Date = new Date(),
  timeZone?: string
) {
  const cutoff = daysWindow
    ? new Set(getLastNDaysISO(daysWindow, referenceDate, timeZone))
    : null;
  const subjectById = new Map<string, Subject>();
  state.subjects.forEach((s) => subjectById.set(s.id, s));

  const totals = new Map<
    string,
    { subjectId: string; subject: string; minutes: number; archived: boolean; color: string }
  >();

  state.studySessions
    .filter((s) => !cutoff || cutoff.has(s.date))
    .forEach((s) => {
      const matched = s.subjectId ? subjectById.get(s.subjectId) : undefined;
      const key = matched ? matched.id : `name:${s.subject}`;
      const label = matched ? matched.name : s.subject || 'General Study';
      const archived = matched ? matched.archived : false;
      const color = matched ? matched.color : '#36D6C4';
      const mins = getStudySessionMinutes(s);

      const prev = totals.get(key);
      if (prev) {
        prev.minutes += mins;
      } else {
        totals.set(key, {
          subjectId: matched?.id ?? s.subjectId ?? '',
          subject: label,
          minutes: mins,
          archived,
          color,
        });
      }
    });

  return Array.from(totals.values())
    .map((entry) => ({
      ...entry,
      minutes: Math.round(entry.minutes),
      hours: Number((entry.minutes / 60).toFixed(1)),
    }))
    .sort((a, b) => b.minutes - a.minutes);
}

export function getFinanceMetrics(
  transactions: Transaction[],
  monthlyLimitPaise: number,
  referenceDate: Date = new Date(),
  timeZone?: string
) {
  const monthPrefix = getCurrentMonthPrefix(referenceDate, timeZone);
  const prevMonthPrefix = getPreviousMonthPrefix(referenceDate, timeZone);

  const monthlyExpensesPaise = sumPaise(
    transactions
      .filter((t) => t.type === 'expense' && t.date.startsWith(monthPrefix))
      .map((t) => t.amountPaise)
  );
  const monthlyIncomePaise = sumPaise(
    transactions
      .filter((t) => t.type === 'income' && t.date.startsWith(monthPrefix))
      .map((t) => t.amountPaise)
  );
  const prevMonthExpensesPaise = sumPaise(
    transactions
      .filter((t) => t.type === 'expense' && t.date.startsWith(prevMonthPrefix))
      .map((t) => t.amountPaise)
  );
  const prevMonthIncomePaise = sumPaise(
    transactions
      .filter((t) => t.type === 'income' && t.date.startsWith(prevMonthPrefix))
      .map((t) => t.amountPaise)
  );

  const monthlySavingsPaise = monthlyIncomePaise - monthlyExpensesPaise;
  const safeLimitPaise = Math.max(0, Math.round(safeFinite(monthlyLimitPaise)));
  const remainingBudgetPaise = safeLimitPaise - monthlyExpensesPaise;
  const budgetUtilizationPct =
    safeLimitPaise > 0 ? Math.round(safeDiv(monthlyExpensesPaise, safeLimitPaise) * 100) : 0;
  const savingsRatePct =
    monthlyIncomePaise > 0
      ? Math.round(safeDiv(monthlySavingsPaise, monthlyIncomePaise) * 100)
      : 0;

  return {
    monthlyExpensesPaise,
    monthlyIncomePaise,
    monthlySavingsPaise,
    prevMonthExpensesPaise,
    prevMonthIncomePaise,
    remainingBudgetPaise,
    budgetUtilizationPct,
    savingsRatePct,
  };
}

export function getExpenseBreakdown(
  state: Pick<AppDataState, 'transactions'>,
  monthPrefix: string = getCurrentMonthPrefix()
) {
  const byCategoryPaise: Record<string, number> = {};
  state.transactions
    .filter((t) => t.type === 'expense' && t.date.startsWith(monthPrefix))
    .forEach((t) => {
      const cat = t.category || 'Other';
      byCategoryPaise[cat] = (byCategoryPaise[cat] ?? 0) + Math.max(0, Math.round(safeFinite(t.amountPaise)));
    });

  return Object.entries(byCategoryPaise)
    .map(([name, valuePaise]) => ({
      name,
      valuePaise,
      value: paiseToRupees(valuePaise),
    }))
    .sort((a, b) => b.valuePaise - a.valuePaise);
}

export function getDashboardMetrics(
  state: AppDataState,
  referenceDate: Date = new Date()
) {
  const tz = state.user.timezone || undefined;
  const today = todayISO(tz, referenceDate);
  const taskStats = getTaskMetrics(state.tasks, referenceDate, tz);

  const totalHabits = state.habits.length;
  const completedHabitsToday = state.habits.filter((h) =>
    state.habitLogs.some((l) => l.habitId === h.id && l.date === today && l.completed)
  ).length;

  const totalDailyItems = taskStats.todaysTasksCount + totalHabits;
  const completedDailyItems = taskStats.completedTodaysTasks + completedHabitsToday;
  const dailyCompletionPct =
    totalDailyItems > 0 ? Math.round(safeDiv(completedDailyItems, totalDailyItems) * 100) : 0;

  const last7Days = new Set(getLastNDaysISO(7, referenceDate, tz));
  const studyMinutesToday = state.studySessions
    .filter((s) => s.date === today)
    .reduce((acc, s) => acc + getStudySessionMinutes(s), 0);

  const studyMinutesWeek = state.studySessions
    .filter((s) => last7Days.has(s.date))
    .reduce((acc, s) => acc + getStudySessionMinutes(s), 0);

  const weeklyHabitConsistency = getOverallHabitConsistency(
    state.habits,
    state.habitLogs,
    7,
    referenceDate,
    tz
  );
  const monthlyHabitConsistency = getOverallHabitConsistency(
    state.habits,
    state.habitLogs,
    30,
    referenceDate,
    tz
  );

  const finance = getFinanceMetrics(
    state.transactions,
    state.budget.monthlyLimitPaise,
    referenceDate,
    tz
  );

  return {
    todaysTasksCount: taskStats.todaysTasksCount,
    completedTodaysTasks: taskStats.completedTodaysTasks,
    overdueTasksCount: taskStats.overdueCount,
    totalHabits,
    completedHabitsToday,
    dailyCompletionPct,
    studyHoursToday: Number((studyMinutesToday / 60).toFixed(1)),
    studyHoursWeek: Number((studyMinutesWeek / 60).toFixed(1)),
    weeklyHabitConsistency,
    monthlyHabitConsistency,
    monthlyExpensesPaise: finance.monthlyExpensesPaise,
    monthlyIncomePaise: finance.monthlyIncomePaise,
    monthlySavingsPaise: finance.monthlySavingsPaise,
    prevMonthExpensesPaise: finance.prevMonthExpensesPaise,
    prevMonthIncomePaise: finance.prevMonthIncomePaise,
    remainingBudgetPaise: finance.remainingBudgetPaise,
    budgetUtilizationPct: finance.budgetUtilizationPct,
    savingsRatePct: finance.savingsRatePct,
  };
}

export function getWeeklySeries(
  state: AppDataState,
  referenceDate: Date = new Date()
) {
  const tz = state.user.timezone || undefined;
  const days = getLastNDaysISO(7, referenceDate, tz);
  const habitCount = state.habits.length;

  return days.map((iso) => {
    const habitsDone = state.habitLogs.filter((l) => l.date === iso && l.completed).length;
    const habitRate =
      habitCount > 0 ? Math.min(100, Math.round(safeDiv(habitsDone, habitCount) * 100)) : 0;

    const studyMinutes = state.studySessions
      .filter((s) => s.date === iso)
      .reduce((acc, s) => acc + getStudySessionMinutes(s), 0);
    const studyHours = Number((studyMinutes / 60).toFixed(1));

    const tasksDone = state.tasks.filter(
      (t) =>
        t.status === 'Completed' &&
        (t.dueDate === iso || (t.completedAt && t.completedAt.startsWith(iso)))
    ).length;

    const workoutMinutes = state.workouts
      .filter((w) => w.date === iso)
      .reduce((acc, w) => acc + Math.max(0, safeFinite(w.durationMinutes)), 0);

    const expensesPaise = sumPaise(
      state.transactions
        .filter((t) => t.type === 'expense' && t.date === iso)
        .map((t) => t.amountPaise)
    );

    const studyTarget = Math.max(safeFinite(state.user.dailyStudyTargetHours, 1), 0.5);
    const studyScore = Math.min(100, Math.round(safeDiv(studyHours, studyTarget) * 100));
    const hasAnyActivity = habitsDone > 0 || studyMinutes > 0 || tasksDone > 0;
    const productivity = hasAnyActivity
      ? Math.min(
          100,
          Math.round(habitRate * 0.5 + studyScore * 0.35 + Math.min(tasksDone * 15, 30) * 0.5)
        )
      : 0;

    return {
      date: iso,
      label: getDayLabel(iso),
      habitRate,
      habitsDone,
      studyHours,
      tasksDone,
      workoutMinutes,
      expensesPaise,
      expenses: paiseToRupees(expensesPaise),
      productivity,
    };
  });
}

export function getFitnessMetrics(
  workouts: Workout[],
  weeklyTarget: number,
  referenceDate: Date = new Date(),
  timeZone?: string
) {
  const last7 = new Set(getLastNDaysISO(7, referenceDate, timeZone));
  const last30 = new Set(getLastNDaysISO(30, referenceDate, timeZone));

  const weeklySessions = workouts.filter((w) => last7.has(w.date));
  const monthlySessions = workouts.filter((w) => last30.has(w.date));
  const totalMonthlyMinutes = monthlySessions.reduce(
    (a, w) => a + Math.max(0, safeFinite(w.durationMinutes)),
    0
  );
  const safeTarget = Math.max(1, safeFinite(weeklyTarget, 5));
  const weeklyGoalPct = Math.min(100, Math.round(safeDiv(weeklySessions.length, safeTarget) * 100));

  return {
    weeklyCount: weeklySessions.length,
    monthlyCount: monthlySessions.length,
    totalMonthlyMinutes,
    weeklyGoalPct,
  };
}
