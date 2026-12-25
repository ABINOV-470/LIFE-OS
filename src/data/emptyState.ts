import {
  AppDataState,
  Habit,
  StudyTimerState,
  Subject,
  User,
} from '../types/models';
import { rupeesToPaise } from '../utils/currencyUtils';
import { todayISO } from '../utils/dateUtils';

export const DEFAULT_EXPENSE_CATEGORIES = [
  'Food',
  'Transport',
  'Education',
  'Shopping',
  'Entertainment',
  'Bills',
  'Health',
  'Accommodation',
  'Other',
];

export const DEFAULT_INCOME_CATEGORIES = [
  'Salary',
  'Freelance',
  'Scholarship',
  'Investments',
  'Other',
];

export function createEmptyTimerState(): StudyTimerState {
  return {
    status: 'Not Started',
    subjectId: '',
    subjectName: '',
    activity: '',
    notes: '',
    accumulatedMs: 0,
    segmentStartMs: null,
    sessionId: '',
  };
}

export function createEmptyUser(patch: Partial<User> = {}): User {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';
  return {
    id: patch.id ?? 'local_user',
    name: patch.name ?? 'User',
    email: patch.email ?? '',
    role: patch.role ?? 'Personal Productivity Workspace',
    avatarUrl: patch.avatarUrl ?? '',
    currency: patch.currency ?? 'INR',
    timezone: patch.timezone ?? tz,
    weekStart: patch.weekStart ?? 'monday',
    dailyStudyTargetHours: patch.dailyStudyTargetHours ?? 3,
    weeklyWorkoutTarget: patch.weeklyWorkoutTarget ?? 5,
    notifications: patch.notifications ?? {
      habitReminders: true,
      taskDeadlines: true,
      budgetAlerts: true,
      dailySummary: true,
    },
    privacyMode: patch.privacyMode ?? false,
    theme: patch.theme ?? 'dark',
  };
}

/**
 * Clean starting workspace for new authenticated users and fresh local resets:
 * contains zero pre-filled personal tasks, habits, goals, study sessions, workouts, or transactions.
 */
export function createEmptyAppState(userPatch: Partial<User> = {}): AppDataState {
  const categoryLimitsPaise: Record<string, number> = {};
  DEFAULT_EXPENSE_CATEGORIES.forEach((cat) => {
    categoryLimitsPaise[cat] = rupeesToPaise(5000);
  });

  return {
    user: createEmptyUser(userPatch),
    tasks: [],
    habits: [],
    habitLogs: [],
    goals: [],
    subjects: [],
    studySessions: [],
    timer: createEmptyTimerState(),
    workouts: [],
    transactions: [],
    expenseCategories: [...DEFAULT_EXPENSE_CATEGORIES],
    incomeCategories: [...DEFAULT_INCOME_CATEGORIES],
    budget: {
      monthlyLimitPaise: rupeesToPaise(50000),
      categoryLimitsPaise,
    },
    dailyLogs: [],
    isDemoMode: false,
    lastUpdated: new Date().toISOString(),
  };
}

/**
 * Optional quick-start templates that users can explicitly opt into via button clicks—never auto-seeded.
 */
export function createStarterHabits(): Omit<Habit, 'id' | 'createdAt'>[] {
  return [
    {
      title: 'Wake up on time',
      description: 'Rise consistently at your target morning hour without snoozing.',
      category: 'Discipline',
      icon: 'Sun',
      color: '#F59E0B',
      frequency: 'Daily',
      targetPerWeek: 7,
      reminderTime: '06:30',
    },
    {
      title: 'Deep study or coding block',
      description: 'Minimum 60 minutes of distraction-free learning or building.',
      category: 'Learning',
      icon: 'BookOpen',
      color: '#36D6C4',
      frequency: 'Daily',
      targetPerWeek: 6,
      reminderTime: '09:00',
    },
    {
      title: 'Daily movement',
      description: 'Structured exercise, run, walk, or mobility flow.',
      category: 'Health',
      icon: 'Dumbbell',
      color: '#34D399',
      frequency: 'Daily',
      targetPerWeek: 5,
      reminderTime: '17:30',
    },
  ];
}

export function createStarterSubjects(): Omit<Subject, 'id' | 'createdAt'>[] {
  const now = todayISO();
  void now;
  return [
    {
      name: 'Core Studies',
      category: 'Academic',
      color: '#36D6C4',
      icon: 'BookOpen',
      archived: false,
    },
    {
      name: 'Project Engineering',
      category: 'Work',
      color: '#75A7FF',
      icon: 'Code2',
      archived: false,
    },
  ];
}
