import { describe, expect, it } from 'vitest';
import {
  computeTimerElapsedMs,
  getDashboardMetrics,
  getExpenseBreakdown,
  getFinanceMetrics,
  getHabitCompletionRate,
  getHabitStreak,
  getOverallHabitConsistency,
  getStudyBySubject,
  getTaskMetrics,
} from '../calculations';
import {
  formatCompactCurrency,
  formatPaise,
  majorToPaise,
  paiseToRupees,
  rupeesToPaise,
  sumPaise,
} from '../currencyUtils';
import { createEmptyAppState } from '../../data/emptyState';
import { Habit, HabitLog, StudySession, Subject, Task, Transaction } from '../../types/models';

describe('INR Integer-Paise Currency Math & Formatting', () => {
  it('eliminates IEEE-754 floating-point drift using integer paise', () => {
    const a = rupeesToPaise(0.1);
    const b = rupeesToPaise(0.2);
    expect(a).toBe(10);
    expect(b).toBe(20);
    expect(sumPaise([a, b])).toBe(30);
    expect(paiseToRupees(sumPaise([a, b]))).toBe(0.3);
  });

  it('parses formatted strings and rejects NaN / Infinity safely', () => {
    expect(majorToPaise('1,250.50')).toBe(125050);
    expect(majorToPaise('not-a-number')).toBe(0);
    expect(majorToPaise(Number.NaN)).toBe(0);
    expect(majorToPaise(Number.POSITIVE_INFINITY)).toBe(0);
  });

  it('formats Indian Rupee grouping correctly (en-IN)', () => {
    expect(formatPaise(10000000, 'INR')).toBe('₹1,00,000');
    expect(formatPaise(125050, 'INR')).toBe('₹1,250.50');
    expect(formatPaise(125050, 'INR', true)).toBe('₹••••');
    expect(formatCompactCurrency(25000000, 'INR')).toBe('₹2.5L');
  });
});

describe('Finance Metrics & Expense Breakdown', () => {
  it('guards against zero budget limits and empty transactions', () => {
    const res = getFinanceMetrics([], 0, new Date('2025-05-15T10:00:00Z'), 'Asia/Kolkata');
    expect(res.monthlyExpensesPaise).toBe(0);
    expect(res.monthlyIncomePaise).toBe(0);
    expect(res.monthlySavingsPaise).toBe(0);
    expect(res.remainingBudgetPaise).toBe(0);
    expect(res.budgetUtilizationPct).toBe(0);
    expect(res.savingsRatePct).toBe(0);
  });

  it('computes accurate monthly expenses, income, savings, previous month delta, and breakdown', () => {
    const ref = new Date('2025-05-15T10:00:00Z');
    const tx: Transaction[] = [
      {
        id: 't1',
        type: 'income',
        amountPaise: rupeesToPaise(80000),
        title: 'Salary',
        date: '2025-05-01',
        category: 'Salary',
        notes: '',
      },
      {
        id: 't2',
        type: 'expense',
        amountPaise: rupeesToPaise(1250.75),
        title: 'Groceries',
        date: '2025-05-10',
        category: 'Food',
        notes: '',
      },
      {
        id: 't3',
        type: 'expense',
        amountPaise: rupeesToPaise(2749.25),
        title: 'Dinner',
        date: '2025-05-12',
        category: 'Food',
        notes: '',
      },
      {
        id: 't4',
        type: 'expense',
        amountPaise: rupeesToPaise(10000),
        title: 'Rent',
        date: '2025-04-05',
        category: 'Accommodation',
        notes: '',
      },
    ];

    const finance = getFinanceMetrics(tx, rupeesToPaise(20000), ref, 'Asia/Kolkata');
    expect(finance.monthlyIncomePaise).toBe(8000000);
    expect(finance.monthlyExpensesPaise).toBe(400000); // ₹4,000 exact
    expect(finance.monthlySavingsPaise).toBe(7600000);
    expect(finance.remainingBudgetPaise).toBe(1600000);
    expect(finance.budgetUtilizationPct).toBe(20);
    expect(finance.savingsRatePct).toBe(95);
    expect(finance.prevMonthExpensesPaise).toBe(1000000);

    const breakdown = getExpenseBreakdown({ transactions: tx }, '2025-05');
    expect(breakdown).toEqual([{ name: 'Food', valuePaise: 400000, value: 4000 }]);
  });
});

describe('Timestamp-Based Study Timer Calculations', () => {
  it('computes elapsed milliseconds cleanly across Not Started, Running, Paused, and close/reopen gaps', () => {
    expect(
      computeTimerElapsedMs({ status: 'Not Started', accumulatedMs: 0, segmentStartMs: null }, 10000)
    ).toBe(0);

    // Started at t=1000, checked at t=61000 (simulating browser closed for 60s)
    expect(
      computeTimerElapsedMs({ status: 'Running', accumulatedMs: 0, segmentStartMs: 1000 }, 61000)
    ).toBe(60000);

    // Paused with 60s accumulated, 5 minutes later should remain 60s
    expect(
      computeTimerElapsedMs({ status: 'Paused', accumulatedMs: 60000, segmentStartMs: null }, 361000)
    ).toBe(60000);

    // Resumed at t=400000, checked at t=430000 => 60s + 30s = 90s
    expect(
      computeTimerElapsedMs({ status: 'Running', accumulatedMs: 60000, segmentStartMs: 400000 }, 430000)
    ).toBe(90000);
  });

  it('guards against negative clock skew or NaN timestamps', () => {
    expect(
      computeTimerElapsedMs({ status: 'Running', accumulatedMs: -500, segmentStartMs: 50000 }, 10000)
    ).toBe(0);
    expect(
      computeTimerElapsedMs({ status: 'Paused', accumulatedMs: Number.NaN, segmentStartMs: null }, 10000)
    ).toBe(0);
  });
});

describe('Habit Streaks & Consistency Across Month / Leap-Year Boundaries', () => {
  it('handles zero habits without NaN or division by zero', () => {
    expect(getOverallHabitConsistency([], [], 7)).toBe(0);
    expect(getHabitCompletionRate('missing', [], 0)).toBe(0);
    expect(getHabitStreak('missing', [])).toBe(0);
  });

  it('counts consecutive streaks accurately across leap-year boundary 2024-02-28 -> 2024-02-29 -> 2024-03-01', () => {
    const ref = new Date('2024-03-01T12:00:00Z');
    const logs: HabitLog[] = [
      { id: '1', habitId: 'h1', date: '2024-02-28', completed: true },
      { id: '2', habitId: 'h1', date: '2024-02-29', completed: true },
      { id: '3', habitId: 'h1', date: '2024-03-01', completed: true },
    ];
    expect(getHabitStreak('h1', logs, ref, 'UTC')).toBe(3);

    const habits: Habit[] = [
      {
        id: 'h1',
        title: 'Code',
        description: '',
        category: 'Learning',
        frequency: 'Daily',
        targetPerWeek: 7,
        reminderTime: '09:00',
        createdAt: '2024-01-01',
      },
    ];
    expect(getHabitCompletionRate('h1', logs, 3, ref, 'UTC')).toBe(100);
    expect(getOverallHabitConsistency(habits, logs, 6, ref, 'UTC')).toBe(50);
  });
});

describe('Task Metrics & Archived Subject Retention', () => {
  it('handles completely empty workspace cleanly with zero NaN', () => {
    const empty = createEmptyAppState();
    const metrics = getDashboardMetrics(empty);
    expect(metrics.dailyCompletionPct).toBe(0);
    expect(metrics.monthlyExpensesPaise).toBe(0);
    expect(metrics.weeklyHabitConsistency).toBe(0);
  });

  it('computes overdue tasks and today completion accurately', () => {
    const ref = new Date('2025-05-15T09:00:00Z');
    const tasks: Task[] = [
      {
        id: '1',
        title: 'Done today',
        description: '',
        notes: '',
        priority: 'High',
        status: 'Completed',
        category: 'Study',
        dueDate: '2025-05-15',
        timeBlock: 'Morning',
        recurring: 'None',
        isMyDay: true,
        createdAt: '2025-05-15',
      },
      {
        id: '2',
        title: 'Overdue item',
        description: '',
        notes: '',
        priority: 'Urgent',
        status: 'In Progress',
        category: 'Work',
        dueDate: '2025-05-12',
        timeBlock: 'Afternoon',
        recurring: 'None',
        isMyDay: false,
        createdAt: '2025-05-10',
      },
    ];
    const m = getTaskMetrics(tasks, ref, 'UTC');
    expect(m.total).toBe(2);
    expect(m.completedTotal).toBe(1);
    expect(m.inProgressTotal).toBe(1);
    expect(m.overdueCount).toBe(1);
    expect(m.todaysCompletionPct).toBe(100);
    expect(m.overallCompletionPct).toBe(50);
  });

  it('preserves historical study hours when a subject is archived', () => {
    const ref = new Date('2025-05-15T12:00:00Z');
    const subjects: Subject[] = [
      {
        id: 'sub_arch',
        name: 'Linear Algebra',
        category: 'Academic',
        color: '#36D6C4',
        icon: 'BookOpen',
        archived: true,
        createdAt: '2025-01-01',
      },
    ];
    const studySessions: StudySession[] = [
      {
        id: 's1',
        subjectId: 'sub_arch',
        subject: 'Linear Algebra',
        activity: 'Eigenvalues review',
        date: '2025-05-14',
        startTime: '09:00',
        endTime: '10:30',
        durationMinutes: 90,
        durationSeconds: 5400,
        notes: '',
      },
    ];

    const grouped = getStudyBySubject({ subjects, studySessions }, 30, ref, 'UTC');
    expect(grouped).toHaveLength(1);
    expect(grouped[0].subject).toBe('Linear Algebra');
    expect(grouped[0].archived).toBe(true);
    expect(grouped[0].minutes).toBe(90);
    expect(grouped[0].hours).toBe(1.5);
  });
});
