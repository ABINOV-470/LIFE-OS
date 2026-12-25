import { AppDataState, AssistantConversation } from '../types/models';
import {
  getDashboardMetrics,
  getExpenseBreakdown,
  getHabitCompletionRate,
  getHabitStreak,
  getStudyBySubject,
  getTaskMetrics,
} from '../utils/calculations';
import { formatMoneyPaise } from '../utils/formatters';
import { getLastNDaysISO, isOverdue, todayISO } from '../utils/dateUtils';
import { generateId } from '../utils/dateUtils';

export interface IAIService {
  readonly modeLabel: string;
  ask(prompt: string, state: AppDataState): Promise<string>;
}

const THREADS_KEY_PREFIX = 'life_os_assistant_threads_v2_';

export function loadAssistantThreads(userId: string, userName: string): AssistantConversation[] {
  try {
    const raw = window.localStorage.getItem(`${THREADS_KEY_PREFIX}${userId}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // Ignore storage issues cleanly
  }
  return [createWelcomeConversation(userName)];
}

export function saveAssistantThreads(userId: string, threads: AssistantConversation[]): void {
  try {
    window.localStorage.setItem(`${THREADS_KEY_PREFIX}${userId}`, JSON.stringify(threads));
  } catch {
    // Ignore storage quota cleanly
  }
}

export function createWelcomeConversation(
  userName: string,
  title: string = 'Life Overview & Insights'
): AssistantConversation {
  const nowIso = new Date().toISOString();
  const timeLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return {
    id: generateId('chat'),
    title,
    createdAt: nowIso,
    updatedAt: nowIso,
    messages: [
      {
        id: generateId('msg'),
        role: 'assistant',
        content: `Hello ${userName}. I analyze your live LIFE OS records directly in your browser (₹0 local-only mode — no external AI calls or API billing).\n\nAsk about your productivity, ABINOV BUILDS habits, study hours by subject, fitness volume, or INR expenses & budget.`,
        timestamp: timeLabel,
        isLocalAnalysis: true,
      },
    ],
  };
}

/**
 * Local-Browser-Only AI Assistant Service (Zero-Billing Option A).
 * Computes real-time summaries strictly from the user's current LIFE OS state
 * without exposing API keys or invoking paid cloud proxies.
 */
class LocalWorkspaceAIService implements IAIService {
  readonly modeLabel = 'Local Browser Analysis · ₹0 Zero-Billing Mode';

  async ask(prompt: string, state: AppDataState): Promise<string> {
    await new Promise((resolve) => setTimeout(resolve, 260));

    const q = prompt.toLowerCase();
    const tz = state.user.timezone || undefined;
    const metrics = getDashboardMetrics(state);
    const taskStats = getTaskMetrics(state.tasks, new Date(), tz);
    const currency = state.user.currency;
    const privacy = state.user.privacyMode;
    const today = todayISO(tz);

    const habitStats = state.habits.map((h) => ({
      title: h.title,
      rate: getHabitCompletionRate(h.id, state.habitLogs, 30, new Date(), tz),
      streak: getHabitStreak(h.id, state.habitLogs, new Date(), tz),
    }));
    const sortedHabits = [...habitStats].sort((a, b) => b.rate - a.rate);
    const topHabit = sortedHabits[0];
    const focusHabit = sortedHabits[sortedHabits.length - 1];

    if (q.includes('habit') || q.includes('consistent')) {
      if (state.habits.length === 0) {
        return `ABINOV BUILDS Habit Summary:\n• You don't have any habits configured yet.\n• Visit ABINOV BUILDS to create your first daily protocol and start tracking streaks.`;
      }
      return [
        `ABINOV BUILDS Habit Summary:`,
        `• Today: ${metrics.completedHabitsToday} of ${metrics.totalHabits} habits logged.`,
        `• 7-day consistency: ${metrics.weeklyHabitConsistency}% | 30-day consistency: ${metrics.monthlyHabitConsistency}%.`,
        topHabit
          ? `• Most consistent habit: "${topHabit.title}" at ${topHabit.rate}% over 30 days (${topHabit.streak}-day current streak).`
          : '',
        focusHabit && focusHabit.rate < 80
          ? `• Gentle focus area: "${focusHabit.title}" (${focusHabit.rate}% over 30 days) — pairing it with an existing anchor routine can improve consistency.`
          : '',
      ]
        .filter(Boolean)
        .join('\n');
    }

    if (q.includes('study') || q.includes('hours') || q.includes('subject') || q.includes('learn')) {
      const subjects = getStudyBySubject(state, 30, new Date(), tz);
      const topSubj = subjects[0];
      const totalHrs = subjects.reduce((acc, s) => acc + s.hours, 0).toFixed(1);
      const recentSessions = state.studySessions.filter((s) =>
        new Set(getLastNDaysISO(7, new Date(), tz)).has(s.date)
      ).length;
      return [
        `Study & Deep-Work Breakdown:`,
        `• Today: ${metrics.studyHoursToday}h logged (daily target: ${state.user.dailyStudyTargetHours}h).`,
        `• Last 7 days: ${metrics.studyHoursWeek}h total across ${recentSessions} sessions.`,
        `• Last 30 days: ${totalHrs}h recorded across ${subjects.length} subjects.`,
        topSubj
          ? `• Top focus area: ${topSubj.subject} (${topSubj.hours}h${topSubj.archived ? ', archived' : ''}).`
          : '• No study sessions recorded yet. Start the Focus Timer or add a subject in Study & Work.',
      ].join('\n');
    }

    if (
      q.includes('expense') ||
      q.includes('budget') ||
      q.includes('spend') ||
      q.includes('finance') ||
      q.includes('money') ||
      q.includes('inr') ||
      q.includes('rupee')
    ) {
      const breakdown = getExpenseBreakdown(state);
      const topCats = breakdown
        .slice(0, 3)
        .map((c) => `${c.name}: ${formatMoneyPaise(c.valuePaise, currency, privacy)}`)
        .join(', ');
      return [
        `Monthly Finance Overview (${currency}):`,
        `• Income this month: ${formatMoneyPaise(metrics.monthlyIncomePaise, currency, privacy)}`,
        `• Expenses this month: ${formatMoneyPaise(metrics.monthlyExpensesPaise, currency, privacy)} (${metrics.budgetUtilizationPct}% of your ${formatMoneyPaise(state.budget.monthlyLimitPaise, currency, privacy)} budget)`,
        `• Remaining budget: ${formatMoneyPaise(metrics.remainingBudgetPaise, currency, privacy)}`,
        `• Net monthly savings: ${formatMoneyPaise(metrics.monthlySavingsPaise, currency, privacy)} (${metrics.savingsRatePct}% savings rate)`,
        topCats
          ? `• Top spending categories: ${topCats}.`
          : '• No expenses recorded this month yet.',
      ]
        .filter(Boolean)
        .join('\n');
    }

    if (q.includes('compare') || q.includes('last month')) {
      const expDiffPaise = metrics.monthlyExpensesPaise - metrics.prevMonthExpensesPaise;
      const expDirection = expDiffPaise <= 0 ? 'lower' : 'higher';
      return [
        `Month-over-Month Comparison:`,
        `• Current month expenses: ${formatMoneyPaise(metrics.monthlyExpensesPaise, currency, privacy)} vs previous month: ${formatMoneyPaise(metrics.prevMonthExpensesPaise, currency, privacy)} (${formatMoneyPaise(Math.abs(expDiffPaise), currency, privacy)} ${expDirection}).`,
        `• Current month income: ${formatMoneyPaise(metrics.monthlyIncomePaise, currency, privacy)} vs previous month: ${formatMoneyPaise(metrics.prevMonthIncomePaise, currency, privacy)}.`,
        `• Habit consistency sits at ${metrics.weeklyHabitConsistency}% this week compared to your 30-day average of ${metrics.monthlyHabitConsistency}%.`,
      ].join('\n');
    }

    if (q.includes('tomorrow') || q.includes('plan')) {
      const overdue = state.tasks.filter((t) => isOverdue(t.dueDate, t.status, today));
      const pendingToday = state.tasks.filter(
        (t) =>
          t.status !== 'Completed' &&
          t.status !== 'Cancelled' &&
          (t.isMyDay || t.dueDate === today)
      );
      return [
        `Suggested Plan for Tomorrow:`,
        overdue.length > 0
          ? `1. Clear overdue priority first: "${overdue[0].title}" (due ${overdue[0].dueDate}).`
          : `1. Protect a 90-minute Morning deep-work block for your highest-priority task.`,
        pendingToday.length > 0
          ? `2. Carry forward open items: ${pendingToday
              .slice(0, 2)
              .map((t) => `"${t.title}"`)
              .join(', ')}.`
          : `2. Schedule 1–2 focused tasks linked to your active goals.`,
        state.habits.length > 0
          ? `3. Lock in your anchor habits (${state.habits
              .slice(0, 3)
              .map((h) => h.title)
              .join(', ')}) and aim for ${state.user.dailyStudyTargetHours}h of focused study.`
          : `3. Aim for ${state.user.dailyStudyTargetHours}h of focused study and add your core habits in ABINOV BUILDS.`,
      ].join('\n');
    }

    if (q.includes('fitness') || q.includes('workout')) {
      const weekSet = new Set(getLastNDaysISO(7, new Date(), tz));
      const weeklyWorkouts = state.workouts.filter((w) => weekSet.has(w.date));
      const totalMin = weeklyWorkouts.reduce((a, w) => a + w.durationMinutes, 0);
      return [
        `Fitness Summary (Last 7 Days):`,
        `• Sessions logged: ${weeklyWorkouts.length} of ${state.user.weeklyWorkoutTarget} weekly target.`,
        `• Active training duration: ${totalMin} minutes.`,
        weeklyWorkouts[0]
          ? `• Most recent session: ${weeklyWorkouts[0].activityName} (${weeklyWorkouts[0].durationMinutes}m).`
          : '• No workouts logged this week yet.',
      ].join('\n');
    }

    if (q.includes('productivity') || q.includes('week') || q.includes('task')) {
      return [
        `Weekly Productivity Analysis:`,
        `• Today's daily completion: ${metrics.dailyCompletionPct}% (${metrics.completedTodaysTasks}/${metrics.todaysTasksCount} tasks & ${metrics.completedHabitsToday}/${metrics.totalHabits} habits).`,
        `• Task pipeline: ${taskStats.completedTotal} completed overall, ${taskStats.inProgressTotal} in progress, ${taskStats.overdueCount} overdue.`,
        `• Weekly study output: ${metrics.studyHoursWeek}h | Weekly habit consistency: ${metrics.weeklyHabitConsistency}%.`,
        `• Workouts in last 7 days: ${state.workouts.filter((w) => new Set(getLastNDaysISO(7, new Date(), tz)).has(w.date)).length} of ${state.user.weeklyWorkoutTarget} weekly target.`,
      ].join('\n');
    }

    const avgGoalProgress =
      state.goals.length > 0
        ? Math.round(state.goals.reduce((a, g) => a + g.progress, 0) / state.goals.length)
        : 0;
    return [
      `LIFE OS Progress Summary for ${state.user.name}:`,
      `• Daily Momentum: ${metrics.dailyCompletionPct}% complete today (${taskStats.completedTodaysTasks}/${taskStats.todaysTasksCount} tasks).`,
      `• ABINOV BUILDS: ${metrics.weeklyHabitConsistency}% weekly consistency (${topHabit ? `led by "${topHabit.title}" at ${topHabit.streak}d streak` : 'no habits yet'}).`,
      `• Study & Work: ${metrics.studyHoursWeek}h logged over the past 7 days.`,
      `• Goals: ${state.goals.length} active goals averaging ${avgGoalProgress}% completion.`,
      `• Finance: ${formatMoneyPaise(metrics.remainingBudgetPaise, currency, privacy)} remaining in this month's budget.`,
    ].join('\n');
  }
}

export const aiService: IAIService = new LocalWorkspaceAIService();
