import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { User as FirebaseUser } from 'firebase/auth';
import {
  AppDataState,
  Budget,
  Goal,
  Habit,
  HabitLog,
  StudySession,
  StudyTimerState,
  Subject,
  Task,
  Transaction,
  User,
  Workout,
} from '../types/models';
import {
  createEmptyAppState,
  createEmptyTimerState,
  createEmptyUser,
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_INCOME_CATEGORIES,
} from '../data/emptyState';
import {
  db,
  handleFirestoreError,
  isNetworkOfflineError,
  isQuotaExceededError,
  OperationType,
} from './firebase';
import { normalizeLegacyPaise, rupeesToPaise } from '../utils/currencyUtils';
import { generateId, todayISO } from '../utils/dateUtils';

export const LOCAL_STORAGE_KEY = 'life_os_state_v1';
const CLOUD_CACHE_PREFIX = 'life_os_cloud_cache_';
const PENDING_OPS_PREFIX = 'life_os_pending_ops_';

const SUBJECT_FALLBACK_COLORS = ['#36D6C4', '#75A7FF', '#9B7BFF', '#FBBF24', '#34D399'];

function ensureIsoDate(val: unknown): string {
  if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val)) return val;
  if (typeof val === 'string' && val.length >= 10 && /^\d{4}-\d{2}-\d{2}/.test(val)) {
    return val.slice(0, 10);
  }
  return todayISO();
}

function sanitizeId(raw: string, prefix: string): string {
  if (typeof raw === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(raw)) return raw;
  return generateId(prefix);
}

/**
 * Safely normalizes any stored state (including legacy USD/float or studyCategories versions)
 * without discarding user data.
 */
export function normalizeAppState(rawInput: unknown): AppDataState {
  const fallback = createEmptyAppState();
  if (!rawInput || typeof rawInput !== 'object') return fallback;
  const raw = rawInput as Record<string, unknown>;

  const rawUser = (raw.user && typeof raw.user === 'object' ? raw.user : {}) as Record<
    string,
    unknown
  >;
  const user: User = {
    ...fallback.user,
    id: typeof rawUser.id === 'string' ? rawUser.id : fallback.user.id,
    name: typeof rawUser.name === 'string' && rawUser.name.trim() ? rawUser.name : fallback.user.name,
    email: typeof rawUser.email === 'string' ? rawUser.email : '',
    role: typeof rawUser.role === 'string' ? rawUser.role : fallback.user.role,
    avatarUrl: typeof rawUser.avatarUrl === 'string' ? rawUser.avatarUrl : '',
    currency:
      rawUser.currency === 'INR' ||
      rawUser.currency === 'USD' ||
      rawUser.currency === 'EUR' ||
      rawUser.currency === 'GBP' ||
      rawUser.currency === 'JPY' ||
      rawUser.currency === 'AUD'
        ? rawUser.currency
        : 'INR',
    timezone: typeof rawUser.timezone === 'string' && rawUser.timezone ? rawUser.timezone : fallback.user.timezone,
    weekStart: rawUser.weekStart === 'sunday' ? 'sunday' : 'monday',
    dailyStudyTargetHours:
      typeof rawUser.dailyStudyTargetHours === 'number' &&
      rawUser.dailyStudyTargetHours >= 0.5 &&
      rawUser.dailyStudyTargetHours <= 24
        ? rawUser.dailyStudyTargetHours
        : 3,
    weeklyWorkoutTarget:
      typeof rawUser.weeklyWorkoutTarget === 'number' &&
      rawUser.weeklyWorkoutTarget >= 1 &&
      rawUser.weeklyWorkoutTarget <= 21
        ? Math.round(rawUser.weeklyWorkoutTarget)
        : 5,
    privacyMode: Boolean(rawUser.privacyMode),
    theme: rawUser.theme === 'light' ? 'light' : 'dark',
    notifications: {
      habitReminders:
        typeof (rawUser.notifications as Record<string, unknown> | undefined)?.habitReminders ===
        'boolean'
          ? Boolean((rawUser.notifications as Record<string, unknown>).habitReminders)
          : true,
      taskDeadlines:
        typeof (rawUser.notifications as Record<string, unknown> | undefined)?.taskDeadlines ===
        'boolean'
          ? Boolean((rawUser.notifications as Record<string, unknown>).taskDeadlines)
          : true,
      budgetAlerts:
        typeof (rawUser.notifications as Record<string, unknown> | undefined)?.budgetAlerts ===
        'boolean'
          ? Boolean((rawUser.notifications as Record<string, unknown>).budgetAlerts)
          : true,
      dailySummary:
        typeof (rawUser.notifications as Record<string, unknown> | undefined)?.dailySummary ===
        'boolean'
          ? Boolean((rawUser.notifications as Record<string, unknown>).dailySummary)
          : true,
    },
  };

  // Migrate subjects or legacy studyCategories
  const subjects: Subject[] = Array.isArray(raw.subjects)
    ? (raw.subjects as Record<string, unknown>[]).map((s, idx) => ({
        id: sanitizeId(String(s.id ?? ''), 'sub'),
        name: String(s.name ?? 'General Study').slice(0, 120),
        category: String(s.category ?? 'General').slice(0, 80),
        color: String(s.color ?? SUBJECT_FALLBACK_COLORS[idx % SUBJECT_FALLBACK_COLORS.length]),
        icon: String(s.icon ?? 'BookOpen'),
        archived: Boolean(s.archived),
        createdAt: ensureIsoDate(s.createdAt),
      }))
    : Array.isArray(raw.studyCategories)
      ? (raw.studyCategories as unknown[])
          .filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
          .map((name, idx) => ({
            id: `sub_legacy_${idx}`,
            name: name.trim(),
            category: 'Study',
            color: SUBJECT_FALLBACK_COLORS[idx % SUBJECT_FALLBACK_COLORS.length],
            icon: 'BookOpen',
            archived: false,
            createdAt: todayISO(),
          }))
      : [];

  const subjectByName = new Map(subjects.map((s) => [s.name.toLowerCase(), s]));

  const tasks: Task[] = Array.isArray(raw.tasks)
    ? (raw.tasks as Record<string, unknown>[]).map((t) => ({
        id: sanitizeId(String(t.id ?? ''), 'tsk'),
        title: String(t.title ?? 'Untitled Task').slice(0, 200),
        description: String(t.description ?? '').slice(0, 1000),
        notes: String(t.notes ?? '').slice(0, 2000),
        priority:
          t.priority === 'Low' ||
          t.priority === 'Medium' ||
          t.priority === 'High' ||
          t.priority === 'Urgent'
            ? t.priority
            : 'Medium',
        status:
          t.status === 'Not Started' ||
          t.status === 'In Progress' ||
          t.status === 'Completed' ||
          t.status === 'Cancelled'
            ? t.status
            : 'Not Started',
        category: String(t.category ?? 'Personal').slice(0, 80) || 'Personal',
        icon: typeof t.icon === 'string' ? t.icon : '',
        color: typeof t.color === 'string' ? t.color : '',
        dueDate: ensureIsoDate(t.dueDate),
        timeBlock:
          t.timeBlock === 'Morning' ||
          t.timeBlock === 'Afternoon' ||
          t.timeBlock === 'Evening' ||
          t.timeBlock === 'Night'
            ? t.timeBlock
            : 'Morning',
        scheduledTime: typeof t.scheduledTime === 'string' ? t.scheduledTime : '',
        recurring:
          t.recurring === 'Daily' || t.recurring === 'Weekly' ? t.recurring : 'None',
        goalId: typeof t.goalId === 'string' ? t.goalId : '',
        isMyDay: Boolean(t.isMyDay),
        completedAt: typeof t.completedAt === 'string' ? t.completedAt : '',
        createdAt: ensureIsoDate(t.createdAt),
      }))
    : [];

  const habits: Habit[] = Array.isArray(raw.habits)
    ? (raw.habits as Record<string, unknown>[]).map((h) => ({
        id: sanitizeId(String(h.id ?? ''), 'hab'),
        title: String(h.title ?? 'Habit').slice(0, 160),
        description: String(h.description ?? '').slice(0, 500),
        category:
          h.category === 'Discipline' ||
          h.category === 'Learning' ||
          h.category === 'Health' ||
          h.category === 'Mindfulness' ||
          h.category === 'Academic'
            ? h.category
            : 'Discipline',
        icon: typeof h.icon === 'string' ? h.icon : 'Flame',
        color: typeof h.color === 'string' ? h.color : '#36D6C4',
        frequency: h.frequency === 'Weekly' ? 'Weekly' : 'Daily',
        targetPerWeek:
          typeof h.targetPerWeek === 'number'
            ? Math.max(1, Math.min(7, Math.round(h.targetPerWeek)))
            : 7,
        reminderTime: typeof h.reminderTime === 'string' ? h.reminderTime : '07:00',
        createdAt: ensureIsoDate(h.createdAt),
      }))
    : [];

  const habitLogs: HabitLog[] = Array.isArray(raw.habitLogs)
    ? (raw.habitLogs as Record<string, unknown>[]).map((l) => ({
        id: sanitizeId(String(l.id ?? ''), 'hlog'),
        habitId: sanitizeId(String(l.habitId ?? ''), 'hab'),
        date: ensureIsoDate(l.date),
        completed: Boolean(l.completed),
        note: typeof l.note === 'string' ? l.note : '',
      }))
    : [];

  const goals: Goal[] = Array.isArray(raw.goals)
    ? (raw.goals as Record<string, unknown>[]).map((g) => ({
        id: sanitizeId(String(g.id ?? ''), 'gol'),
        title: String(g.title ?? 'Goal').slice(0, 200),
        description: String(g.description ?? '').slice(0, 1000),
        category:
          g.category === 'Academic' ||
          g.category === 'Career' ||
          g.category === 'Fitness' ||
          g.category === 'Finance' ||
          g.category === 'Personal' ||
          g.category === 'Learning'
            ? g.category
            : 'Personal',
        startDate: ensureIsoDate(g.startDate),
        targetDate: ensureIsoDate(g.targetDate),
        progress:
          typeof g.progress === 'number'
            ? Math.max(0, Math.min(100, Math.round(g.progress)))
            : 0,
        milestones: Array.isArray(g.milestones)
          ? (g.milestones as Record<string, unknown>[]).map((m) => ({
              id: sanitizeId(String(m.id ?? ''), 'ms'),
              title: String(m.title ?? ''),
              completed: Boolean(m.completed),
            }))
          : [],
        createdAt: ensureIsoDate(g.createdAt),
      }))
    : [];

  const studySessions: StudySession[] = Array.isArray(raw.studySessions)
    ? (raw.studySessions as Record<string, unknown>[]).map((s) => {
        const subjectName = String(s.subject ?? 'General Study').slice(0, 120);
        const matchedSubj = subjectByName.get(subjectName.toLowerCase());
        const mins = Math.max(0, Math.round(Number(s.durationMinutes) || 0));
        const secs =
          typeof s.durationSeconds === 'number' && s.durationSeconds >= 0
            ? Math.round(s.durationSeconds)
            : mins * 60;
        return {
          id: sanitizeId(String(s.id ?? ''), 'stu'),
          subjectId:
            typeof s.subjectId === 'string' && s.subjectId
              ? s.subjectId
              : (matchedSubj?.id ?? ''),
          subject: subjectName,
          activity: String(s.activity ?? 'Focus session').slice(0, 200),
          date: ensureIsoDate(s.date),
          startTime: String(s.startTime ?? '09:00').slice(0, 10),
          endTime: String(s.endTime ?? '10:00').slice(0, 10),
          durationMinutes: mins,
          durationSeconds: secs,
          notes: String(s.notes ?? '').slice(0, 1000),
        };
      })
    : [];

  const rawTimer = (raw.timer && typeof raw.timer === 'object' ? raw.timer : {}) as Record<
    string,
    unknown
  >;
  const timer: StudyTimerState = {
    status:
      rawTimer.status === 'Running' ||
      rawTimer.status === 'Paused' ||
      rawTimer.status === 'Completed' ||
      rawTimer.status === 'Cancelled'
        ? rawTimer.status
        : 'Not Started',
    subjectId: typeof rawTimer.subjectId === 'string' ? rawTimer.subjectId : '',
    subjectName: typeof rawTimer.subjectName === 'string' ? rawTimer.subjectName : '',
    activity: typeof rawTimer.activity === 'string' ? rawTimer.activity : '',
    notes: typeof rawTimer.notes === 'string' ? rawTimer.notes : '',
    accumulatedMs:
      typeof rawTimer.accumulatedMs === 'number' && rawTimer.accumulatedMs >= 0
        ? Math.round(rawTimer.accumulatedMs)
        : 0,
    segmentStartMs:
      typeof rawTimer.segmentStartMs === 'number' && rawTimer.segmentStartMs >= 0
        ? Math.round(rawTimer.segmentStartMs)
        : null,
    sessionId: typeof rawTimer.sessionId === 'string' ? rawTimer.sessionId : '',
  };

  const workouts: Workout[] = Array.isArray(raw.workouts)
    ? (raw.workouts as Record<string, unknown>[]).map((w) => ({
        id: sanitizeId(String(w.id ?? ''), 'wrk'),
        activityName: String(w.activityName ?? 'Workout').slice(0, 160),
        category:
          w.category === 'Gym' ||
          w.category === 'Running' ||
          w.category === 'Walking' ||
          w.category === 'Cycling' ||
          w.category === 'Sports' ||
          w.category === 'Yoga' ||
          w.category === 'Custom'
            ? w.category
            : 'Custom',
        durationMinutes: Math.max(1, Math.round(Number(w.durationMinutes) || 30)),
        date: ensureIsoDate(w.date),
        notes: String(w.notes ?? '').slice(0, 1000),
      }))
    : [];

  const transactions: Transaction[] = Array.isArray(raw.transactions)
    ? (raw.transactions as Record<string, unknown>[]).map((tx) => ({
        id: sanitizeId(String(tx.id ?? ''), 'trn'),
        type: tx.type === 'income' ? 'income' : 'expense',
        amountPaise: Math.max(1, normalizeLegacyPaise(tx.amountPaise, tx.amount)),
        title: String(tx.title ?? 'Transaction').slice(0, 200),
        date: ensureIsoDate(tx.date),
        category: String(tx.category ?? 'Other').slice(0, 80) || 'Other',
        paymentMethod:
          tx.paymentMethod === 'Card' ||
          tx.paymentMethod === 'UPI' ||
          tx.paymentMethod === 'Cash' ||
          tx.paymentMethod === 'Bank Transfer' ||
          tx.paymentMethod === 'Wallet'
            ? tx.paymentMethod
            : undefined,
        necessity: tx.necessity === 'Need' || tx.necessity === 'Want' ? tx.necessity : undefined,
        notes: String(tx.notes ?? '').slice(0, 500),
      }))
    : [];

  const expenseCategories =
    Array.isArray(raw.expenseCategories) && raw.expenseCategories.length > 0
      ? (raw.expenseCategories as unknown[]).filter((c): c is string => typeof c === 'string')
      : [...DEFAULT_EXPENSE_CATEGORIES];

  const incomeCategories =
    Array.isArray(raw.incomeCategories) && raw.incomeCategories.length > 0
      ? (raw.incomeCategories as unknown[]).filter((c): c is string => typeof c === 'string')
      : [...DEFAULT_INCOME_CATEGORIES];

  const rawBudget = (raw.budget && typeof raw.budget === 'object' ? raw.budget : {}) as Record<
    string,
    unknown
  >;
  const monthlyLimitPaise = normalizeLegacyPaise(
    rawBudget.monthlyLimitPaise,
    rawBudget.monthlyLimit
  );
  const categoryLimitsPaise: Record<string, number> = {};
  const rawCatLimits =
    rawBudget.categoryLimitsPaise && typeof rawBudget.categoryLimitsPaise === 'object'
      ? (rawBudget.categoryLimitsPaise as Record<string, unknown>)
      : rawBudget.categoryLimits && typeof rawBudget.categoryLimits === 'object'
        ? (rawBudget.categoryLimits as Record<string, unknown>)
        : {};
  expenseCategories.forEach((c) => {
    const rawVal = rawCatLimits[c];
    categoryLimitsPaise[c] =
      rawBudget.categoryLimitsPaise && typeof rawVal === 'number'
        ? Math.max(0, Math.round(rawVal))
        : typeof rawVal === 'number'
          ? rupeesToPaise(rawVal)
          : rupeesToPaise(5000);
  });

  const budget: Budget = {
    monthlyLimitPaise: monthlyLimitPaise > 0 ? monthlyLimitPaise : rupeesToPaise(50000),
    categoryLimitsPaise,
  };

  return {
    user,
    tasks,
    habits,
    habitLogs,
    goals,
    subjects,
    studySessions,
    timer,
    workouts,
    transactions,
    expenseCategories,
    incomeCategories,
    budget,
    dailyLogs: Array.isArray(raw.dailyLogs) ? (raw.dailyLogs as AppDataState['dailyLogs']) : [],
    isDemoMode: Boolean(raw.isDemoMode),
    lastUpdated: typeof raw.lastUpdated === 'string' ? raw.lastUpdated : new Date().toISOString(),
  };
}

export function hasMeaningfulData(state: AppDataState): boolean {
  return (
    state.tasks.length > 0 ||
    state.habits.length > 0 ||
    state.goals.length > 0 ||
    state.subjects.length > 0 ||
    state.studySessions.length > 0 ||
    state.workouts.length > 0 ||
    state.transactions.length > 0
  );
}

export function readExistingLocalStorageRaw(): AppDataState | null {
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return normalizeAppState(parsed);
  } catch {
    return null;
  }
}

export function loadLocalState(): AppDataState {
  const existing = readExistingLocalStorageRaw();
  if (existing) return existing;
  // New local user starts with a clean empty workspace (never auto-seeded with predefined tasks)
  const fresh = createEmptyAppState();
  saveLocalState(fresh);
  return fresh;
}

export function saveLocalState(state: AppDataState): void {
  try {
    const payload: AppDataState = {
      ...state,
      lastUpdated: new Date().toISOString(),
    };
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Handle storage quota errors cleanly without crashing UI
  }
}

export function saveCloudCache(uid: string, state: AppDataState): void {
  try {
    window.localStorage.setItem(`${CLOUD_CACHE_PREFIX}${uid}`, JSON.stringify(state));
  } catch {
    // Ignore quota issues cleanly
  }
}

export function loadCloudCache(uid: string): AppDataState | null {
  try {
    const raw = window.localStorage.getItem(`${CLOUD_CACHE_PREFIX}${uid}`);
    if (!raw) return null;
    return normalizeAppState(JSON.parse(raw));
  } catch {
    return null;
  }
}

// ============================================================================
// Offline Pending Operations Queue (replayed automatically when online returns)
// ============================================================================

export type PendingCloudOp =
  | { kind: 'upsert'; col: string; docId: string; payload: Record<string, unknown> }
  | { kind: 'delete'; col: string; docId: string }
  | { kind: 'privateSet'; docName: 'profile' | 'avatar' | 'budget' | 'categories' | 'timer'; payload: Record<string, unknown> }
  | { kind: 'privateDelete'; docName: 'avatar' };

export function loadPendingOps(uid: string): PendingCloudOp[] {
  try {
    const raw = window.localStorage.getItem(`${PENDING_OPS_PREFIX}${uid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function savePendingOps(uid: string, ops: PendingCloudOp[]): void {
  try {
    window.localStorage.setItem(`${PENDING_OPS_PREFIX}${uid}`, JSON.stringify(ops));
  } catch {
    // Ignore
  }
}

// ============================================================================
// Strict Schema Serializers Matching /firestore.rules 100%
// ============================================================================

export function buildProfilePayload(uid: string, user: User, isCreate: boolean) {
  return {
    uid,
    name: (user.name || 'User').slice(0, 100),
    email: (user.email || '').slice(0, 200),
    role: (user.role || '').slice(0, 120),
    currency: user.currency,
    timezone: (user.timezone || 'Asia/Kolkata').slice(0, 80),
    weekStart: user.weekStart,
    dailyStudyTargetHours: Math.max(0.5, Math.min(24, Number(user.dailyStudyTargetHours) || 3)),
    weeklyWorkoutTarget: Math.max(1, Math.min(21, Math.round(Number(user.weeklyWorkoutTarget) || 5))),
    privacyMode: Boolean(user.privacyMode),
    theme: user.theme,
    notifications: {
      habitReminders: Boolean(user.notifications.habitReminders),
      taskDeadlines: Boolean(user.notifications.taskDeadlines),
      budgetAlerts: Boolean(user.notifications.budgetAlerts),
      dailySummary: Boolean(user.notifications.dailySummary),
    },
    ...(isCreate ? { createdAt: serverTimestamp() } : {}),
    updatedAt: serverTimestamp(),
  };
}

export function buildBudgetPayload(uid: string, budget: Budget) {
  const categoryLimitsPaise: Record<string, number> = {};
  Object.entries(budget.categoryLimitsPaise || {}).forEach(([k, v]) => {
    categoryLimitsPaise[k] = Math.max(0, Math.round(Number(v) || 0));
  });
  return {
    uid,
    monthlyLimitPaise: Math.max(0, Math.round(Number(budget.monthlyLimitPaise) || 0)),
    categoryLimitsPaise,
    updatedAt: serverTimestamp(),
  };
}

export function buildCategoriesPayload(
  uid: string,
  expenseCategories: string[],
  incomeCategories: string[]
) {
  const cleanExp =
    expenseCategories.length > 0 ? expenseCategories.slice(0, 50) : [...DEFAULT_EXPENSE_CATEGORIES];
  const cleanInc =
    incomeCategories.length > 0 ? incomeCategories.slice(0, 50) : [...DEFAULT_INCOME_CATEGORIES];
  return {
    uid,
    expenseCategories: cleanExp,
    incomeCategories: cleanInc,
    updatedAt: serverTimestamp(),
  };
}

export function buildTimerPayload(uid: string, timer: StudyTimerState) {
  return {
    uid,
    status: timer.status,
    subjectId: (timer.subjectId || '').slice(0, 128),
    subjectName: (timer.subjectName || '').slice(0, 120),
    activity: (timer.activity || '').slice(0, 200),
    notes: (timer.notes || '').slice(0, 1000),
    accumulatedMs: Math.max(0, Math.round(Number(timer.accumulatedMs) || 0)),
    segmentStartMs:
      typeof timer.segmentStartMs === 'number' && timer.segmentStartMs >= 0
        ? Math.round(timer.segmentStartMs)
        : 0,
    sessionId: (timer.sessionId || '').slice(0, 128),
    updatedAt: serverTimestamp(),
  };
}

export function buildCollectionDocPayload(
  col: string,
  uid: string,
  item: Record<string, unknown>,
  isCreate: boolean
): Record<string, unknown> {
  const timestamps = isCreate
    ? { createdAt: serverTimestamp(), updatedAt: serverTimestamp() }
    : { updatedAt: serverTimestamp() };

  switch (col) {
    case 'tasks': {
      const t = item as unknown as Task;
      return {
        ...(isCreate ? { uid } : {}),
        title: (t.title || 'Task').slice(0, 200),
        description: (t.description || '').slice(0, 1000),
        notes: (t.notes || '').slice(0, 2000),
        priority: t.priority,
        status: t.status,
        category: (t.category || 'Personal').slice(0, 80),
        icon: (t.icon || '').slice(0, 60),
        color: (t.color || '').slice(0, 30),
        dueDate: ensureIsoDate(t.dueDate),
        timeBlock: t.timeBlock,
        scheduledTime: (t.scheduledTime || '').slice(0, 10),
        recurring: t.recurring,
        goalId: (t.goalId || '').slice(0, 128),
        isMyDay: Boolean(t.isMyDay),
        completedAt: (t.completedAt || '').slice(0, 40),
        ...timestamps,
      };
    }
    case 'habits': {
      const h = item as unknown as Habit;
      return {
        ...(isCreate ? { uid } : {}),
        title: (h.title || 'Habit').slice(0, 160),
        description: (h.description || '').slice(0, 500),
        category: h.category,
        icon: (h.icon || 'Flame').slice(0, 60),
        color: (h.color || '#36D6C4').slice(0, 30),
        frequency: h.frequency,
        targetPerWeek: Math.max(1, Math.min(7, Math.round(Number(h.targetPerWeek) || 7))),
        reminderTime: (h.reminderTime || '07:00').slice(0, 10),
        ...timestamps,
      };
    }
    case 'habitLogs': {
      const l = item as unknown as HabitLog;
      if (isCreate) {
        return {
          uid,
          habitId: l.habitId,
          date: ensureIsoDate(l.date),
          completed: Boolean(l.completed),
          note: (l.note || '').slice(0, 500),
          ...timestamps,
        };
      }
      return {
        completed: Boolean(l.completed),
        note: (l.note || '').slice(0, 500),
        updatedAt: serverTimestamp(),
      };
    }
    case 'goals': {
      const g = item as unknown as Goal;
      return {
        ...(isCreate ? { uid } : {}),
        title: (g.title || 'Goal').slice(0, 200),
        description: (g.description || '').slice(0, 1000),
        category: g.category,
        startDate: ensureIsoDate(g.startDate),
        targetDate: ensureIsoDate(g.targetDate),
        progress: Math.max(0, Math.min(100, Math.round(Number(g.progress) || 0))),
        milestones: (g.milestones || []).slice(0, 50),
        ...timestamps,
      };
    }
    case 'subjects': {
      const s = item as unknown as Subject;
      return {
        ...(isCreate ? { uid } : {}),
        name: (s.name || 'Subject').slice(0, 120),
        category: (s.category || 'General').slice(0, 80),
        color: (s.color || '#36D6C4').slice(0, 30),
        icon: (s.icon || 'BookOpen').slice(0, 60),
        archived: Boolean(s.archived),
        ...timestamps,
      };
    }
    case 'studySessions': {
      const s = item as unknown as StudySession;
      const secs = Math.max(0, Math.round(Number(s.durationSeconds ?? s.durationMinutes * 60) || 0));
      const mins = Math.max(0, Math.round(Number(s.durationMinutes) || 0));
      return {
        ...(isCreate ? { uid } : {}),
        subjectId: (s.subjectId || '').slice(0, 128),
        subject: (s.subject || 'General Study').slice(0, 120),
        activity: (s.activity || 'Focus session').slice(0, 200),
        date: ensureIsoDate(s.date),
        startTime: (s.startTime || '09:00').slice(0, 10),
        endTime: (s.endTime || '09:00').slice(0, 10),
        durationMinutes: mins === 0 && secs === 0 ? 1 : mins,
        durationSeconds: secs === 0 && mins === 0 ? 60 : secs,
        notes: (s.notes || '').slice(0, 1000),
        ...timestamps,
      };
    }
    case 'workouts': {
      const w = item as unknown as Workout;
      return {
        ...(isCreate ? { uid } : {}),
        activityName: (w.activityName || 'Workout').slice(0, 160),
        category: w.category,
        durationMinutes: Math.max(1, Math.min(1440, Math.round(Number(w.durationMinutes) || 30))),
        date: ensureIsoDate(w.date),
        notes: (w.notes || '').slice(0, 1000),
        ...timestamps,
      };
    }
    case 'transactions': {
      const tx = item as unknown as Transaction;
      return {
        ...(isCreate ? { uid } : {}),
        type: tx.type,
        amountPaise: Math.max(1, Math.round(Number(tx.amountPaise) || 100)),
        title: (tx.title || 'Transaction').slice(0, 200),
        date: ensureIsoDate(tx.date),
        category: (tx.category || 'Other').slice(0, 80),
        paymentMethod: (tx.paymentMethod || '').slice(0, 40),
        necessity: tx.necessity === 'Need' || tx.necessity === 'Want' ? tx.necessity : '',
        notes: (tx.notes || '').slice(0, 500),
        ...timestamps,
      };
    }
    default:
      return { ...item, ...timestamps };
  }
}

// ============================================================================
// Firestore Cloud Operations (Spark Free Plan — Auth + Firestore Only)
// ============================================================================

export async function loadCloudWorkspace(
  fbUser: FirebaseUser
): Promise<{ state: AppDataState; isNewCloudAccount: boolean }> {
  const uid = fbUser.uid;
  const profilePath = `users/${uid}/private/profile`;

  const readDocWithContext = async (path: string, segments: [string, string, string, string]) => {
    try {
      return await getDoc(doc(db, ...segments));
    } catch (error) {
      if (isQuotaExceededError(error) || isNetworkOfflineError(error)) {
        throw error;
      }
      handleFirestoreError(error, OperationType.GET, path);
    }
  };

  const listCollectionWithContext = async (col: string, maxDocs: number) => {
    const colPath = `users/${uid}/${col}`;
    try {
      return await getDocs(
        query(collection(db, 'users', uid, col), where('uid', '==', uid), limit(maxDocs))
      );
    } catch (error) {
      if (isQuotaExceededError(error) || isNetworkOfflineError(error)) {
        throw error;
      }
      handleFirestoreError(error, OperationType.LIST, colPath);
    }
  };

  const profileSnap = await readDocWithContext(profilePath, [
    'users',
    uid,
    'private',
    'profile',
  ]);
  if (!profileSnap.exists()) {
    const clean = createEmptyAppState({
      id: uid,
      name: fbUser.displayName || 'User',
      email: fbUser.email || '',
      avatarUrl: '',
    });
    return { state: clean, isNewCloudAccount: true };
  }

  const [
    avatarSnap,
    budgetSnap,
    categoriesSnap,
    timerSnap,
    tasksSnap,
    habitsSnap,
    habitLogsSnap,
    goalsSnap,
    subjectsSnap,
    studySnap,
    workoutsSnap,
    txSnap,
  ] = await Promise.all([
    readDocWithContext(`users/${uid}/private/avatar`, ['users', uid, 'private', 'avatar']),
    readDocWithContext(`users/${uid}/private/budget`, ['users', uid, 'private', 'budget']),
    readDocWithContext(`users/${uid}/private/categories`, ['users', uid, 'private', 'categories']),
    readDocWithContext(`users/${uid}/private/timer`, ['users', uid, 'private', 'timer']),
    listCollectionWithContext('tasks', 500),
    listCollectionWithContext('habits', 200),
    listCollectionWithContext('habitLogs', 500),
    listCollectionWithContext('goals', 200),
    listCollectionWithContext('subjects', 200),
    listCollectionWithContext('studySessions', 500),
    listCollectionWithContext('workouts', 500),
    listCollectionWithContext('transactions', 500),
  ]);

  const rawProfile = profileSnap.data();
  const rawAvatar = avatarSnap.exists() ? avatarSnap.data() : null;
  const rawBudget = budgetSnap.exists() ? budgetSnap.data() : null;
  const rawCategories = categoriesSnap.exists() ? categoriesSnap.data() : null;
  const rawTimer = timerSnap.exists() ? timerSnap.data() : null;

  const assembled = normalizeAppState({
    user: {
      ...rawProfile,
      id: uid,
      avatarUrl: typeof rawAvatar?.dataUrl === 'string' ? rawAvatar.dataUrl : '',
    },
    budget: rawBudget ?? undefined,
    expenseCategories: rawCategories?.expenseCategories,
    incomeCategories: rawCategories?.incomeCategories,
    timer: rawTimer
      ? {
          ...rawTimer,
          segmentStartMs:
            rawTimer.status === 'Running' && typeof rawTimer.segmentStartMs === 'number' && rawTimer.segmentStartMs > 0
              ? rawTimer.segmentStartMs
              : null,
        }
      : undefined,
    tasks: tasksSnap.docs.map((d) => ({ ...d.data(), id: d.id })),
    habits: habitsSnap.docs.map((d) => ({ ...d.data(), id: d.id })),
    habitLogs: habitLogsSnap.docs.map((d) => ({ ...d.data(), id: d.id })),
    goals: goalsSnap.docs.map((d) => ({ ...d.data(), id: d.id })),
    subjects: subjectsSnap.docs.map((d) => ({ ...d.data(), id: d.id })),
    studySessions: studySnap.docs.map((d) => ({ ...d.data(), id: d.id })),
    workouts: workoutsSnap.docs.map((d) => ({ ...d.data(), id: d.id })),
    transactions: txSnap.docs.map((d) => ({ ...d.data(), id: d.id })),
    isDemoMode: false,
  });

  saveCloudCache(uid, assembled);
  return { state: assembled, isNewCloudAccount: false };
}

export async function initializeCloudWorkspace(
  uid: string,
  state: AppDataState
): Promise<void> {
  const path = `users/${uid}/private/profile`;
  try {
    // Write private core documents first
    const coreBatch = writeBatch(db);
    coreBatch.set(
      doc(db, 'users', uid, 'private', 'profile'),
      buildProfilePayload(uid, state.user, true)
    );
    coreBatch.set(
      doc(db, 'users', uid, 'private', 'budget'),
      buildBudgetPayload(uid, state.budget)
    );
    coreBatch.set(
      doc(db, 'users', uid, 'private', 'categories'),
      buildCategoriesPayload(uid, state.expenseCategories, state.incomeCategories)
    );
    coreBatch.set(
      doc(db, 'users', uid, 'private', 'timer'),
      buildTimerPayload(uid, state.timer)
    );
    if (state.user.avatarUrl && state.user.avatarUrl.startsWith('data:image/')) {
      coreBatch.set(doc(db, 'users', uid, 'private', 'avatar'), {
        uid,
        dataUrl: state.user.avatarUrl.slice(0, 200000),
        updatedAt: serverTimestamp(),
      });
    }
    await coreBatch.commit();

    // Chunked collection writes (max 400 ops per batch, well under Firestore 500 batch limit)
    const pairs: { col: string; id: string; item: Record<string, unknown> }[] = [];
    const pushList = (col: string, arr: { id: string }[]) => {
      arr.forEach((item) =>
        pairs.push({ col, id: item.id, item: item as unknown as Record<string, unknown> })
      );
    };
    pushList('subjects', state.subjects);
    pushList('goals', state.goals);
    pushList('tasks', state.tasks);
    pushList('habits', state.habits);
    pushList('habitLogs', state.habitLogs);
    pushList('studySessions', state.studySessions);
    pushList('workouts', state.workouts);
    pushList('transactions', state.transactions);

    for (let i = 0; i < pairs.length; i += 400) {
      const chunk = pairs.slice(i, i + 400);
      const batch = writeBatch(db);
      chunk.forEach(({ col, id, item }) => {
        batch.set(
          doc(db, 'users', uid, col, id),
          buildCollectionDocPayload(col, uid, item, true)
        );
      });
      await batch.commit();
    }

    saveCloudCache(uid, state);
  } catch (error) {
    if (isQuotaExceededError(error) || isNetworkOfflineError(error)) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertCloudDoc(
  uid: string,
  col: string,
  docId: string,
  item: Record<string, unknown>,
  isNew: boolean
): Promise<void> {
  const path = `users/${uid}/${col}/${docId}`;
  try {
    const ref = doc(db, 'users', uid, col, docId);
    if (isNew) {
      await setDoc(ref, buildCollectionDocPayload(col, uid, item, true));
    } else {
      try {
        await updateDoc(ref, buildCollectionDocPayload(col, uid, item, false));
      } catch (err) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: unknown }).code)
            : '';
        if (code === 'not-found') {
          await setDoc(ref, buildCollectionDocPayload(col, uid, item, true));
        } else {
          throw err;
        }
      }
    }
  } catch (error) {
    if (isQuotaExceededError(error) || isNetworkOfflineError(error)) {
      throw error;
    }
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteCloudDoc(uid: string, col: string, docId: string): Promise<void> {
  const path = `users/${uid}/${col}/${docId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, col, docId));
  } catch (error) {
    if (isQuotaExceededError(error) || isNetworkOfflineError(error)) {
      throw error;
    }
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveCloudPrivateDoc(
  uid: string,
  docName: 'profile' | 'avatar' | 'budget' | 'categories' | 'timer',
  state: AppDataState
): Promise<void> {
  const path = `users/${uid}/private/${docName}`;
  try {
    const ref = doc(db, 'users', uid, 'private', docName);
    if (docName === 'profile') {
      try {
        await updateDoc(ref, buildProfilePayload(uid, state.user, false));
      } catch (err) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: unknown }).code)
            : '';
        if (code === 'not-found') {
          await setDoc(ref, buildProfilePayload(uid, state.user, true));
        } else {
          throw err;
        }
      }
      return;
    }
    if (docName === 'avatar') {
      if (!state.user.avatarUrl) {
        await deleteDoc(ref);
      } else {
        await setDoc(ref, {
          uid,
          dataUrl: state.user.avatarUrl.slice(0, 200000),
          updatedAt: serverTimestamp(),
        });
      }
      return;
    }
    if (docName === 'budget') {
      await setDoc(ref, buildBudgetPayload(uid, state.budget));
      return;
    }
    if (docName === 'categories') {
      await setDoc(
        ref,
        buildCategoriesPayload(uid, state.expenseCategories, state.incomeCategories)
      );
      return;
    }
    if (docName === 'timer') {
      await setDoc(ref, buildTimerPayload(uid, state.timer));
    }
  } catch (error) {
    if (isQuotaExceededError(error) || isNetworkOfflineError(error)) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function flushPendingCloudOps(uid: string): Promise<number> {
  const ops = loadPendingOps(uid);
  if (ops.length === 0) return 0;
  const remaining: PendingCloudOp[] = [];
  for (let i = 0; i < ops.length; i++) {
    const op = ops[i];
    try {
      if (op.kind === 'upsert') {
        const ref = doc(db, 'users', uid, op.col, op.docId);
        await setDoc(ref, buildCollectionDocPayload(op.col, uid, op.payload, true));
      } else if (op.kind === 'delete') {
        await deleteDoc(doc(db, 'users', uid, op.col, op.docId));
      } else if (op.kind === 'privateDelete') {
        await deleteDoc(doc(db, 'users', uid, 'private', op.docName));
      } else if (op.kind === 'privateSet') {
        const stateLike = normalizeAppState(op.payload);
        await saveCloudPrivateDoc(uid, op.docName, stateLike);
      }
    } catch (error) {
      if (isNetworkOfflineError(error) || isQuotaExceededError(error)) {
        remaining.push(...ops.slice(i));
        savePendingOps(uid, remaining);
        throw error;
      }
      // Drop corrupt pending op while reporting
      console.error('Failed to replay pending op:', op, error);
    }
  }
  savePendingOps(uid, []);
  return ops.length;
}
