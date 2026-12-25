export type ThemeMode = 'dark' | 'light';

export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP' | 'JPY' | 'AUD';

export type WeekStartDay = 'monday' | 'sunday';

export type SyncStateKind =
  | 'local'
  | 'loading'
  | 'saving'
  | 'saved'
  | 'offline'
  | 'quota_exceeded'
  | 'error';

export interface SyncStatus {
  kind: SyncStateKind;
  message: string;
  lastSyncedAt?: string;
  pendingCount: number;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  avatarUrl: string;
  currency: CurrencyCode;
  timezone: string;
  weekStart: WeekStartDay;
  dailyStudyTargetHours: number;
  weeklyWorkoutTarget: number;
  notifications: {
    habitReminders: boolean;
    taskDeadlines: boolean;
    budgetAlerts: boolean;
    dailySummary: boolean;
  };
  privacyMode: boolean;
  theme: ThemeMode;
  createdAt?: string;
  updatedAt?: string;
}

export type TaskPriority = 'Low' | 'Medium' | 'High' | 'Urgent';
export type TaskStatus = 'Not Started' | 'In Progress' | 'Completed' | 'Cancelled';
export type TimeBlock = 'Morning' | 'Afternoon' | 'Evening' | 'Night';
export type RecurrenceType = 'None' | 'Daily' | 'Weekly';

export interface Task {
  id: string;
  title: string;
  description: string;
  notes: string;
  priority: TaskPriority;
  status: TaskStatus;
  category: string;
  icon?: string;
  color?: string;
  dueDate: string; // YYYY-MM-DD
  timeBlock: TimeBlock;
  scheduledTime?: string; // HH:mm
  recurring: RecurrenceType;
  goalId?: string;
  isMyDay: boolean;
  completedAt?: string;
  createdAt: string;
  updatedAt?: string;
}

export type HabitFrequency = 'Daily' | 'Weekly';

export interface Habit {
  id: string;
  title: string;
  description: string;
  category: 'Discipline' | 'Learning' | 'Health' | 'Mindfulness' | 'Academic';
  icon?: string;
  color?: string;
  frequency: HabitFrequency;
  targetPerWeek: number;
  reminderTime: string;
  createdAt: string;
  updatedAt?: string;
}

export interface HabitLog {
  id: string;
  habitId: string;
  date: string; // YYYY-MM-DD
  completed: boolean;
  note?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type GoalCategory =
  | 'Academic'
  | 'Career'
  | 'Fitness'
  | 'Finance'
  | 'Personal'
  | 'Learning';

export interface GoalMilestone {
  id: string;
  title: string;
  completed: boolean;
}

export interface Goal {
  id: string;
  title: string;
  description: string;
  category: GoalCategory;
  startDate: string; // YYYY-MM-DD
  targetDate: string; // YYYY-MM-DD
  progress: number; // 0 - 100
  milestones: GoalMilestone[];
  createdAt: string;
  updatedAt?: string;
}

export interface Subject {
  id: string;
  name: string;
  category: string;
  color: string;
  icon: string;
  archived: boolean;
  createdAt: string;
  updatedAt?: string;
}

export type StudyTimerStatus =
  | 'Not Started'
  | 'Running'
  | 'Paused'
  | 'Completed'
  | 'Cancelled';

export interface StudyTimerState {
  status: StudyTimerStatus;
  subjectId: string;
  subjectName: string;
  activity: string;
  notes: string;
  accumulatedMs: number;
  segmentStartMs: number | null;
  sessionId: string;
  updatedAt?: string;
}

export interface StudySession {
  id: string;
  subjectId: string;
  subject: string;
  activity: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  durationMinutes: number;
  durationSeconds?: number;
  notes: string;
  createdAt?: string;
  updatedAt?: string;
}

export type WorkoutCategory =
  | 'Gym'
  | 'Running'
  | 'Walking'
  | 'Cycling'
  | 'Sports'
  | 'Yoga'
  | 'Custom';

export interface Workout {
  id: string;
  activityName: string;
  category: WorkoutCategory;
  durationMinutes: number;
  date: string; // YYYY-MM-DD
  notes: string;
  createdAt?: string;
  updatedAt?: string;
}

export type TransactionType = 'income' | 'expense';
export type PaymentMethod = 'Card' | 'UPI' | 'Cash' | 'Bank Transfer' | 'Wallet';
export type NecessityType = 'Need' | 'Want';

export interface Transaction {
  id: string;
  type: TransactionType;
  amountPaise: number;
  title: string; // Description for expense, Source for income
  date: string; // YYYY-MM-DD
  category: string;
  paymentMethod?: PaymentMethod;
  necessity?: NecessityType;
  notes: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Budget {
  monthlyLimitPaise: number;
  categoryLimitsPaise: Record<string, number>;
}

export interface DailyLog {
  date: string; // YYYY-MM-DD
  mood: 'Focused' | 'Energised' | 'Calm' | 'Tired';
  reflection: string;
  waterLiters: number;
  sleepHours: number;
}

export interface AppDataState {
  user: User;
  tasks: Task[];
  habits: Habit[];
  habitLogs: HabitLog[];
  goals: Goal[];
  subjects: Subject[];
  studySessions: StudySession[];
  timer: StudyTimerState;
  workouts: Workout[];
  transactions: Transaction[];
  expenseCategories: string[];
  incomeCategories: string[];
  budget: Budget;
  dailyLogs: DailyLog[];
  isDemoMode: boolean;
  lastUpdated: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  isLocalAnalysis?: boolean;
}

export interface AssistantConversation {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
}
