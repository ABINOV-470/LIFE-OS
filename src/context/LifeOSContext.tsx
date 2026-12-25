import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import {
  AppDataState,
  Budget,
  Goal,
  Habit,
  StudySession,
  StudyTimerState,
  Subject,
  SyncStatus,
  Task,
  ThemeMode,
  Transaction,
  User,
  Workout,
} from '../types/models';
import { createEmptyAppState, createEmptyTimerState } from '../data/emptyState';
import { createInitialDemoData } from '../data/demoData';
import {
  auth,
  FIREBASE_CONSOLE_DATA_URL,
  isNetworkOfflineError,
  isQuotaExceededError,
  signInWithGoogle,
  signOutFromFirebase,
  testConnection,
} from '../services/firebase';
import {
  deleteCloudDoc,
  flushPendingCloudOps,
  hasMeaningfulData,
  initializeCloudWorkspace,
  loadCloudCache,
  loadCloudWorkspace,
  loadLocalState,
  loadPendingOps,
  PendingCloudOp,
  readExistingLocalStorageRaw,
  saveCloudCache,
  saveCloudPrivateDoc,
  saveLocalState,
  savePendingOps,
  upsertCloudDoc,
} from '../services/storageService';
import { computeTimerElapsedMs } from '../utils/calculations';
import { formatTimeHHMM, generateId, todayISO } from '../utils/dateUtils';
import { COLOR_PALETTE } from '../components/IconPicker';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

export interface MigrationPromptState {
  firebaseUser: FirebaseUser;
  localSnapshot: AppDataState;
}

interface LifeOSContextValue {
  state: AppDataState;
  isLoading: boolean;
  authUser: FirebaseUser | null;
  authReady: boolean;
  syncStatus: SyncStatus;
  migrationPrompt: MigrationPromptState | null;
  toasts: ToastMessage[];
  notify: (text: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;

  // Auth & Cloud Sync
  signInGoogle: () => Promise<void>;
  signOutAccount: () => Promise<void>;
  resolveMigrationChoice: (choice: 'import' | 'clean') => Promise<void>;
  retryCloudSync: () => Promise<void>;

  // Theme & User Profile / Avatar
  toggleTheme: () => void;
  setTheme: (theme: ThemeMode) => void;
  updateUser: (patch: Partial<User>) => void;
  saveAvatar: (dataUrl: string) => void;
  removeAvatar: () => void;

  // Tasks
  addTask: (task: Omit<Task, 'id' | 'createdAt'>) => void;
  updateTask: (id: string, patch: Partial<Task>) => void;
  deleteTask: (id: string) => void;
  toggleTaskComplete: (id: string) => void;

  // Habits & Logs (ABINOV BUILDS)
  addHabit: (habit: Omit<Habit, 'id' | 'createdAt'>) => void;
  updateHabit: (id: string, patch: Partial<Habit>) => void;
  deleteHabit: (id: string) => void;
  toggleHabitLog: (habitId: string, date?: string, note?: string) => void;
  updateHabitNote: (habitId: string, date: string, note: string) => void;

  // Goals
  addGoal: (goal: Omit<Goal, 'id' | 'createdAt'>) => void;
  updateGoal: (id: string, patch: Partial<Goal>) => void;
  deleteGoal: (id: string) => void;
  toggleMilestone: (goalId: string, milestoneId: string) => void;

  // Custom Subjects
  addSubject: (subject: Omit<Subject, 'id' | 'createdAt'>) => Subject | null;
  updateSubject: (id: string, patch: Partial<Subject>) => void;
  archiveSubject: (id: string, archived: boolean) => void;
  deleteSubject: (id: string) => void;

  // Study Sessions & Timestamp Timer
  addStudySession: (session: Omit<StudySession, 'id'>) => void;
  updateStudySession: (id: string, patch: Partial<StudySession>) => void;
  deleteStudySession: (id: string) => void;
  startTimer: (opts?: { subjectId?: string; subjectName?: string; activity?: string; notes?: string }) => void;
  pauseTimer: () => void;
  resumeTimer: () => void;
  updateTimerMeta: (patch: Partial<Pick<StudyTimerState, 'subjectId' | 'subjectName' | 'activity' | 'notes'>>) => void;
  stopAndSaveTimer: () => boolean;
  cancelTimer: () => void;

  // Fitness
  addWorkout: (workout: Omit<Workout, 'id'>) => void;
  updateWorkout: (id: string, patch: Partial<Workout>) => void;
  deleteWorkout: (id: string) => void;

  // Finance (INR Integer Paise)
  addTransaction: (tx: Omit<Transaction, 'id'>) => void;
  updateTransaction: (id: string, patch: Partial<Transaction>) => void;
  deleteTransaction: (id: string) => void;
  updateBudget: (budget: Budget) => void;
  addExpenseCategory: (name: string) => void;

  // Backup / Demo Opt-In / Reset
  exportAllData: () => void;
  loadSampleDemoData: () => Promise<void>;
  clearWorkspaceData: () => Promise<void>;
}

const LifeOSContext = createContext<LifeOSContextValue | null>(null);

export const LifeOSProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AppDataState>(() => loadLocalState());
  const [isLoading, setIsLoading] = useState(true);
  const [authUser, setAuthUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [migrationPrompt, setMigrationPrompt] = useState<MigrationPromptState | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>({
    kind: 'local',
    message: 'Local Browser Storage',
    pendingCount: 0,
  });
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const stateRef = useRef(state);
  stateRef.current = state;
  const authUserRef = useRef(authUser);
  authUserRef.current = authUser;
  const timerSavingLockRef = useRef(false);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (text: string, type: ToastMessage['type'] = 'success') => {
      const id = generateId('toast');
      setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
      window.setTimeout(() => {
        dismissToast(id);
      }, 3600);
    },
    [dismissToast]
  );

  // Sync HTML .dark class and theme-color meta tag
  useEffect(() => {
    const root = document.documentElement;
    if (state.user.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', state.user.theme === 'dark' ? '#080D18' : '#F5F7FB');
    }
  }, [state.user.theme]);

  // Persist active state cache safely (to local storage when unauthenticated, or cloud cache when signed in)
  useEffect(() => {
    if (isLoading) return;
    if (authUser) {
      saveCloudCache(authUser.uid, state);
    } else {
      saveLocalState(state);
    }
  }, [state, isLoading, authUser]);

  // Queue or run cloud operation cleanly
  const enqueuePendingOp = useCallback((uid: string, op: PendingCloudOp) => {
    const existing = loadPendingOps(uid);
    const filtered = existing.filter(
      (item) => !(item.kind === op.kind && 'col' in item && 'col' in op && item.col === op.col && item.docId === op.docId)
    );
    const next = [...filtered, op];
    savePendingOps(uid, next);
    setSyncStatus({
      kind: 'offline',
      message: `Offline — Cached locally (${next.length} pending)`,
      pendingCount: next.length,
    });
  }, []);

  const runCloudOp = useCallback(
    async (
      taskFn: (uid: string) => Promise<void>,
      fallbackOp?: PendingCloudOp,
      nextStateSnapshot?: AppDataState
    ) => {
      const uid = authUserRef.current?.uid;
      if (!uid) {
        setSyncStatus({
          kind: 'local',
          message: 'Saved in local browser storage',
          pendingCount: 0,
        });
        return;
      }

      setSyncStatus((prev) => ({ ...prev, kind: 'saving', message: 'Saving...' }));
      try {
        await taskFn(uid);
        const pending = loadPendingOps(uid).length;
        setSyncStatus({
          kind: pending > 0 ? 'offline' : 'saved',
          message: pending > 0 ? `Saved locally (${pending} pending)` : 'Saved to cloud',
          lastSyncedAt: new Date().toISOString(),
          pendingCount: pending,
        });
      } catch (err) {
        if (isQuotaExceededError(err)) {
          setSyncStatus({
            kind: 'quota_exceeded',
            message: `Spark free quota exceeded (${FIREBASE_CONSOLE_DATA_URL}). Data kept locally; wait for daily reset.`,
            pendingCount: loadPendingOps(uid).length,
          });
          notify('Firestore free-tier daily quota reached. Changes remain cached locally.', 'error');
          return;
        }
        if (isNetworkOfflineError(err) || !navigator.onLine) {
          if (fallbackOp) {
            if (fallbackOp.kind === 'privateSet' && nextStateSnapshot) {
              enqueuePendingOp(uid, {
                kind: 'privateSet',
                docName: fallbackOp.docName,
                payload: nextStateSnapshot as unknown as Record<string, unknown>,
              });
            } else {
              enqueuePendingOp(uid, fallbackOp);
            }
          } else {
            setSyncStatus({
              kind: 'offline',
              message: 'Offline — Cached locally',
              pendingCount: loadPendingOps(uid).length,
            });
          }
          return;
        }
        setSyncStatus({
          kind: 'error',
          message: err instanceof Error ? err.message : 'Cloud sync error',
          pendingCount: loadPendingOps(uid).length,
        });
        notify('Cloud sync failed. Check Settings for status details.', 'error');
      }
    },
    [enqueuePendingOp, notify]
  );

  // Boot Firestore connection check & Auth Readiness Gate
  useEffect(() => {
    testConnection();

    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setAuthUser(fbUser);
      setAuthReady(true);

      if (!fbUser) {
        setMigrationPrompt(null);
        const local = loadLocalState();
        setState(local);
        setSyncStatus({
          kind: 'local',
          message: 'Local Browser Mode · Sign in with Google to sync',
          pendingCount: 0,
        });
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setSyncStatus({ kind: 'loading', message: 'Loading cloud workspace...', pendingCount: 0 });
      try {
        // Flush any queued offline ops first if online
        if (navigator.onLine) {
          try {
            await flushPendingCloudOps(fbUser.uid);
          } catch {
            // Continue load with cache fallback if offline
          }
        }

        const { state: cloudState, isNewCloudAccount } = await loadCloudWorkspace(fbUser);

        if (isNewCloudAccount) {
          const existingLocal = readExistingLocalStorageRaw();
          if (existingLocal && hasMeaningfulData(existingLocal)) {
            // Preserve localStorage completely intact and ask user before importing or starting fresh
            setMigrationPrompt({ firebaseUser: fbUser, localSnapshot: existingLocal });
            setState(cloudState);
            setSyncStatus({
              kind: 'saved',
              message: 'Review local data migration',
              pendingCount: 0,
            });
          } else {
            await initializeCloudWorkspace(fbUser.uid, cloudState);
            setState(cloudState);
            setSyncStatus({
              kind: 'saved',
              message: 'Saved to cloud',
              lastSyncedAt: new Date().toISOString(),
              pendingCount: 0,
            });
          }
        } else {
          setState(cloudState);
          setSyncStatus({
            kind: 'saved',
            message: 'Saved to cloud',
            lastSyncedAt: new Date().toISOString(),
            pendingCount: loadPendingOps(fbUser.uid).length,
          });
        }
      } catch (err) {
        const cached = loadCloudCache(fbUser.uid);
        if (cached) {
          setState(cached);
        }
        if (isQuotaExceededError(err)) {
          setSyncStatus({
            kind: 'quota_exceeded',
            message: 'Spark free quota reached — using local cache until quota resets.',
            pendingCount: loadPendingOps(fbUser.uid).length,
          });
        } else if (isNetworkOfflineError(err) || !navigator.onLine) {
          setSyncStatus({
            kind: 'offline',
            message: 'Offline — Cached locally',
            pendingCount: loadPendingOps(fbUser.uid).length,
          });
        } else {
          setSyncStatus({
            kind: 'error',
            message: 'Cloud sync permission error — using local cache',
            pendingCount: loadPendingOps(fbUser.uid).length,
          });
        }
      } finally {
        setIsLoading(false);
      }
    });

    return () => unsub();
  }, []);

  const retryCloudSync = useCallback(async () => {
    const fbUser = authUserRef.current;
    if (!fbUser) return;
    setSyncStatus((p) => ({ ...p, kind: 'saving', message: 'Syncing pending changes...' }));
    try {
      const flushed = await flushPendingCloudOps(fbUser.uid);
      const { state: refreshed } = await loadCloudWorkspace(fbUser);
      setState(refreshed);
      setSyncStatus({
        kind: 'saved',
        message: flushed > 0 ? `Synced ${flushed} pending change(s)` : 'Saved to cloud',
        lastSyncedAt: new Date().toISOString(),
        pendingCount: 0,
      });
      notify('Cloud workspace synchronized');
    } catch (err) {
      if (isQuotaExceededError(err)) {
        setSyncStatus({
          kind: 'quota_exceeded',
          message: 'Firestore Spark free quota exceeded — wait for daily reset.',
          pendingCount: loadPendingOps(fbUser.uid).length,
        });
      } else if (isNetworkOfflineError(err) || !navigator.onLine) {
        setSyncStatus({
          kind: 'offline',
          message: 'Still offline — changes remain cached locally',
          pendingCount: loadPendingOps(fbUser.uid).length,
        });
      } else {
        setSyncStatus({
          kind: 'error',
          message: 'Cloud sync failed — changes remain cached locally',
          pendingCount: loadPendingOps(fbUser.uid).length,
        });
      }
    }
  }, [notify]);

  // Automatically sync pending ops when connectivity returns
  useEffect(() => {
    const onOnline = () => {
      if (authUserRef.current) {
        retryCloudSync();
      }
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [retryCloudSync]);

  const signInGoogle = useCallback(async () => {
    try {
      await signInWithGoogle();
      notify('Signed in with Google');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Google Sign-In failed or was cancelled.', 'error');
    }
  }, [notify]);

  const signOutAccount = useCallback(async () => {
    try {
      await signOutFromFirebase();
      notify('Signed out. Local workspace remains untouched.', 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Sign-out failed', 'error');
    }
  }, [notify]);

  const resolveMigrationChoice = useCallback(
    async (choice: 'import' | 'clean') => {
      const pending = migrationPrompt;
      if (!pending) return;
      const { firebaseUser, localSnapshot } = pending;
      setSyncStatus({ kind: 'saving', message: 'Initializing cloud workspace...', pendingCount: 0 });
      try {
        const targetState: AppDataState =
          choice === 'import'
            ? {
                ...localSnapshot,
                user: {
                  ...localSnapshot.user,
                  id: firebaseUser.uid,
                  name: localSnapshot.user.name === 'User' && firebaseUser.displayName
                    ? firebaseUser.displayName
                    : localSnapshot.user.name,
                  email: firebaseUser.email || localSnapshot.user.email,
                },
                isDemoMode: false,
              }
            : createEmptyAppState({
                id: firebaseUser.uid,
                name: firebaseUser.displayName || 'User',
                email: firebaseUser.email || '',
              });

        await initializeCloudWorkspace(firebaseUser.uid, targetState);
        setState(targetState);
        setMigrationPrompt(null);
        setSyncStatus({
          kind: 'saved',
          message: 'Saved to cloud',
          lastSyncedAt: new Date().toISOString(),
          pendingCount: 0,
        });
        notify(
          choice === 'import'
            ? 'Local records imported to your private cloud account.'
            : 'Clean cloud workspace created. Local backup preserved in browser.'
        );
      } catch (err) {
        if (isQuotaExceededError(err)) {
          setSyncStatus({
            kind: 'quota_exceeded',
            message: 'Spark free quota reached during migration.',
            pendingCount: 0,
          });
          notify('Spark daily quota exceeded. Download your JSON backup and retry after reset.', 'error');
        } else {
          notify('Could not initialize cloud account. Check connection and try again.', 'error');
        }
      }
    },
    [migrationPrompt, notify]
  );

  // ==========================================================================
  // Theme & User Profile / Avatar
  // ==========================================================================

  const updateUser = useCallback(
    (patch: Partial<User>) => {
      const nextUser = { ...stateRef.current.user, ...patch };
      const nextState = { ...stateRef.current, user: nextUser };
      setState(nextState);
      runCloudOp(
        (uid) => saveCloudPrivateDoc(uid, 'profile', nextState),
        { kind: 'privateSet', docName: 'profile', payload: nextState as unknown as Record<string, unknown> },
        nextState
      );
      notify('Preferences updated');
    },
    [notify, runCloudOp]
  );

  const setTheme = useCallback(
    (theme: ThemeMode) => {
      const nextState = { ...stateRef.current, user: { ...stateRef.current.user, theme } };
      setState(nextState);
      runCloudOp(
        (uid) => saveCloudPrivateDoc(uid, 'profile', nextState),
        { kind: 'privateSet', docName: 'profile', payload: nextState as unknown as Record<string, unknown> },
        nextState
      );
    },
    [runCloudOp]
  );

  const toggleTheme = useCallback(() => {
    setTheme(stateRef.current.user.theme === 'dark' ? 'light' : 'dark');
  }, [setTheme]);

  const saveAvatar = useCallback(
    (dataUrl: string) => {
      const nextState = { ...stateRef.current, user: { ...stateRef.current.user, avatarUrl: dataUrl } };
      setState(nextState);
      runCloudOp(
        (uid) => saveCloudPrivateDoc(uid, 'avatar', nextState),
        { kind: 'privateSet', docName: 'avatar', payload: nextState as unknown as Record<string, unknown> },
        nextState
      );
      notify('Profile picture updated');
    },
    [notify, runCloudOp]
  );

  const removeAvatar = useCallback(() => {
    const nextState = { ...stateRef.current, user: { ...stateRef.current.user, avatarUrl: '' } };
    setState(nextState);
    runCloudOp(
      (uid) => saveCloudPrivateDoc(uid, 'avatar', nextState),
      { kind: 'privateDelete', docName: 'avatar' }
    );
    notify('Profile picture removed', 'info');
  }, [notify, runCloudOp]);

  // ==========================================================================
  // Tasks
  // ==========================================================================

  const addTask = useCallback(
    (task: Omit<Task, 'id' | 'createdAt'>) => {
      const created: Task = {
        ...task,
        id: generateId('tsk'),
        createdAt: todayISO(stateRef.current.user.timezone),
      };
      setState((prev) => ({ ...prev, tasks: [created, ...prev.tasks] }));
      runCloudOp(
        (uid) => upsertCloudDoc(uid, 'tasks', created.id, created as unknown as Record<string, unknown>, true),
        { kind: 'upsert', col: 'tasks', docId: created.id, payload: created as unknown as Record<string, unknown> }
      );
      notify(`Task "${created.title}" added`);
    },
    [notify, runCloudOp]
  );

  const updateTask = useCallback(
    (id: string, patch: Partial<Task>) => {
      const target = stateRef.current.tasks.find((t) => t.id === id);
      if (!target) return;
      const updated: Task = { ...target, ...patch };
      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === id ? updated : t)),
      }));
      runCloudOp(
        (uid) => upsertCloudDoc(uid, 'tasks', id, updated as unknown as Record<string, unknown>, false),
        { kind: 'upsert', col: 'tasks', docId: id, payload: updated as unknown as Record<string, unknown> }
      );
      notify('Task updated');
    },
    [notify, runCloudOp]
  );

  const deleteTask = useCallback(
    (id: string) => {
      setState((prev) => ({ ...prev, tasks: prev.tasks.filter((t) => t.id !== id) }));
      runCloudOp(
        (uid) => deleteCloudDoc(uid, 'tasks', id),
        { kind: 'delete', col: 'tasks', docId: id }
      );
      notify('Task deleted', 'info');
    },
    [notify, runCloudOp]
  );

  const toggleTaskComplete = useCallback(
    (id: string) => {
      const target = stateRef.current.tasks.find((t) => t.id === id);
      if (!target) return;
      const completing = target.status !== 'Completed';
      const updated: Task = {
        ...target,
        status: completing ? 'Completed' : 'Not Started',
        completedAt: completing ? new Date().toISOString() : '',
      };
      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === id ? updated : t)),
      }));
      runCloudOp(
        (uid) => upsertCloudDoc(uid, 'tasks', id, updated as unknown as Record<string, unknown>, false),
        { kind: 'upsert', col: 'tasks', docId: id, payload: updated as unknown as Record<string, unknown> }
      );
    },
    [runCloudOp]
  );

  // ==========================================================================
  // Habits & Habit Logs (ABINOV BUILDS)
  // ==========================================================================

  const addHabit = useCallback(
    (habit: Omit<Habit, 'id' | 'createdAt'>) => {
      const created: Habit = {
        ...habit,
        id: generateId('hab'),
        createdAt: todayISO(stateRef.current.user.timezone),
      };
      setState((prev) => ({ ...prev, habits: [...prev.habits, created] }));
      runCloudOp(
        (uid) => upsertCloudDoc(uid, 'habits', created.id, created as unknown as Record<string, unknown>, true),
        { kind: 'upsert', col: 'habits', docId: created.id, payload: created as unknown as Record<string, unknown> }
      );
      notify(`Habit "${created.title}" added to ABINOV BUILDS`);
    },
    [notify, runCloudOp]
  );

  const updateHabit = useCallback(
    (id: string, patch: Partial<Habit>) => {
      const target = stateRef.current.habits.find((h) => h.id === id);
      if (!target) return;
      const updated: Habit = { ...target, ...patch };
      setState((prev) => ({
        ...prev,
        habits: prev.habits.map((h) => (h.id === id ? updated : h)),
      }));
      runCloudOp(
        (uid) => upsertCloudDoc(uid, 'habits', id, updated as unknown as Record<string, unknown>, false),
        { kind: 'upsert', col: 'habits', docId: id, payload: updated as unknown as Record<string, unknown> }
      );
      notify('Habit updated');
    },
    [notify, runCloudOp]
  );

  const deleteHabit = useCallback(
    (id: string) => {
      const logsToDelete = stateRef.current.habitLogs.filter((l) => l.habitId === id);
      setState((prev) => ({
        ...prev,
        habits: prev.habits.filter((h) => h.id !== id),
        habitLogs: prev.habitLogs.filter((l) => l.habitId !== id),
      }));
      runCloudOp(
        async (uid) => {
          await deleteCloudDoc(uid, 'habits', id);
          await Promise.all(logsToDelete.map((l) => deleteCloudDoc(uid, 'habitLogs', l.id)));
        },
        { kind: 'delete', col: 'habits', docId: id }
      );
      notify('Habit deleted', 'info');
    },
    [notify, runCloudOp]
  );

  const toggleHabitLog = useCallback(
    (habitId: string, date?: string, note?: string) => {
      const targetDate = date || todayISO(stateRef.current.user.timezone);
      const existing = stateRef.current.habitLogs.find(
        (l) => l.habitId === habitId && l.date === targetDate
      );
      if (existing) {
        const updated: typeof existing = {
          ...existing,
          completed: !existing.completed,
          note: note !== undefined ? note : existing.note,
        };
        setState((prev) => ({
          ...prev,
          habitLogs: prev.habitLogs.map((l) => (l.id === existing.id ? updated : l)),
        }));
        runCloudOp(
          (uid) => upsertCloudDoc(uid, 'habitLogs', existing.id, updated as unknown as Record<string, unknown>, false),
          { kind: 'upsert', col: 'habitLogs', docId: existing.id, payload: updated as unknown as Record<string, unknown> }
        );
      } else {
        const created = {
          id: `hlog_${habitId}_${targetDate}`,
          habitId,
          date: targetDate,
          completed: true,
          note: note ?? '',
        };
        setState((prev) => ({ ...prev, habitLogs: [...prev.habitLogs, created] }));
        runCloudOp(
          (uid) => upsertCloudDoc(uid, 'habitLogs', created.id, created as unknown as Record<string, unknown>, true),
          { kind: 'upsert', col: 'habitLogs', docId: created.id, payload: created as unknown as Record<string, unknown> }
        );
      }
    },
    [runCloudOp]
  );

  const updateHabitNote = useCallback(
    (habitId: string, date: string, note: string) => {
      const existing = stateRef.current.habitLogs.find(
        (l) => l.habitId === habitId && l.date === date
      );
      if (existing) {
        const updated = { ...existing, note };
        setState((prev) => ({
          ...prev,
          habitLogs: prev.habitLogs.map((l) => (l.id === existing.id ? updated : l)),
        }));
        runCloudOp(
          (uid) => upsertCloudDoc(uid, 'habitLogs', existing.id, updated as unknown as Record<string, unknown>, false),
          { kind: 'upsert', col: 'habitLogs', docId: existing.id, payload: updated as unknown as Record<string, unknown> }
        );
      } else {
        const created = {
          id: `hlog_${habitId}_${date}`,
          habitId,
          date,
          completed: false,
          note,
        };
        setState((prev) => ({ ...prev, habitLogs: [...prev.habitLogs, created] }));
        runCloudOp(
          (uid) => upsertCloudDoc(uid, 'habitLogs', created.id, created as unknown as Record<string, unknown>, true),
          { kind: 'upsert', col: 'habitLogs', docId: created.id, payload: created as unknown as Record<string, unknown> }
        );
      }
      notify('Habit note saved');
    },
    [notify, runCloudOp]
  );

  // ==========================================================================
  // Goals
  // ==========================================================================

  const addGoal = useCallback(
    (goal: Omit<Goal, 'id' | 'createdAt'>) => {
      const created: Goal = {
        ...goal,
        id: generateId('gol'),
        createdAt: todayISO(stateRef.current.user.timezone),
      };
      setState((prev) => ({ ...prev, goals: [created, ...prev.goals] }));
      runCloudOp(
        (uid) => upsertCloudDoc(uid, 'goals', created.id, created as unknown as Record<string, unknown>, true),
        { kind: 'upsert', col: 'goals', docId: created.id, payload: created as unknown as Record<string, unknown> }
      );
      notify(`Goal "${created.title}" created`);
    },
    [notify, runCloudOp]
  );

  const updateGoal = useCallback(
    (id: string, patch: Partial<Goal>) => {
      const target = stateRef.current.goals.find((g) => g.id === id);
      if (!target) return;
      const updated = { ...target, ...patch };
      setState((prev) => ({
        ...prev,
        goals: prev.goals.map((g) => (g.id === id ? updated : g)),
      }));
      runCloudOp(
        (uid) => upsertCloudDoc(uid, 'goals', id, updated as unknown as Record<string, unknown>, false),
        { kind: 'upsert', col: 'goals', docId: id, payload: updated as unknown as Record<string, unknown> }
      );
      notify('Goal updated');
    },
    [notify, runCloudOp]
  );

  const deleteGoal = useCallback(
    (id: string) => {
      setState((prev) => ({ ...prev, goals: prev.goals.filter((g) => g.id !== id) }));
      runCloudOp(
        (uid) => deleteCloudDoc(uid, 'goals', id),
        { kind: 'delete', col: 'goals', docId: id }
      );
      notify('Goal deleted', 'info');
    },
    [notify, runCloudOp]
  );

  const toggleMilestone = useCallback(
    (goalId: string, milestoneId: string) => {
      const target = stateRef.current.goals.find((g) => g.id === goalId);
      if (!target) return;
      const milestones = target.milestones.map((m) =>
        m.id === milestoneId ? { ...m, completed: !m.completed } : m
      );
      const progress =
        milestones.length > 0
          ? Math.round((milestones.filter((m) => m.completed).length / milestones.length) * 100)
          : target.progress;
      const updated = { ...target, milestones, progress };
      setState((prev) => ({
        ...prev,
        goals: prev.goals.map((g) => (g.id === goalId ? updated : g)),
      }));
      runCloudOp(
        (uid) => upsertCloudDoc(uid, 'goals', goalId, updated as unknown as Record<string, unknown>, false),
        { kind: 'upsert', col: 'goals', docId: goalId, payload: updated as unknown as Record<string, unknown> }
      );
    },
    [runCloudOp]
  );

  // ==========================================================================
  // Custom Subjects Management (CRUD + Archive + Safe Delete)
  // ==========================================================================

  const addSubject = useCallback(
    (subjectInput: Omit<Subject, 'id' | 'createdAt'>): Subject | null => {
      const cleanName = subjectInput.name.trim();
      if (!cleanName) return null;
      const dup = stateRef.current.subjects.find(
        (s) => s.name.toLowerCase() === cleanName.toLowerCase()
      );
      if (dup) {
        notify(`Subject "${cleanName}" already exists`, 'info');
        return dup;
      }
      const created: Subject = {
        ...subjectInput,
        name: cleanName,
        category: subjectInput.category.trim() || 'General',
        color:
          subjectInput.color ||
          COLOR_PALETTE[stateRef.current.subjects.length % COLOR_PALETTE.length],
        icon: subjectInput.icon || 'BookOpen',
        archived: Boolean(subjectInput.archived),
        id: generateId('sub'),
        createdAt: todayISO(stateRef.current.user.timezone),
      };
      setState((prev) => ({ ...prev, subjects: [...prev.subjects, created] }));
      runCloudOp(
        (uid) => upsertCloudDoc(uid, 'subjects', created.id, created as unknown as Record<string, unknown>, true),
        { kind: 'upsert', col: 'subjects', docId: created.id, payload: created as unknown as Record<string, unknown> }
      );
      notify(`Subject "${created.name}" created`);
      return created;
    },
    [notify, runCloudOp]
  );

  const updateSubject = useCallback(
    (id: string, patch: Partial<Subject>) => {
      const target = stateRef.current.subjects.find((s) => s.id === id);
      if (!target) return;
      const updated: Subject = { ...target, ...patch };
      setState((prev) => ({
        ...prev,
        subjects: prev.subjects.map((s) => (s.id === id ? updated : s)),
        // Keep session labels synchronized if subject was renamed
        studySessions:
          patch.name && patch.name !== target.name
            ? prev.studySessions.map((ss) =>
                ss.subjectId === id ? { ...ss, subject: patch.name! } : ss
              )
            : prev.studySessions,
      }));
      runCloudOp(
        (uid) => upsertCloudDoc(uid, 'subjects', id, updated as unknown as Record<string, unknown>, false),
        { kind: 'upsert', col: 'subjects', docId: id, payload: updated as unknown as Record<string, unknown> }
      );
      notify('Subject updated');
    },
    [notify, runCloudOp]
  );

  const archiveSubject = useCallback(
    (id: string, archived: boolean) => {
      const target = stateRef.current.subjects.find((s) => s.id === id);
      if (!target) return;
      const updated: Subject = { ...target, archived };
      setState((prev) => ({
        ...prev,
        subjects: prev.subjects.map((s) => (s.id === id ? updated : s)),
      }));
      runCloudOp(
        (uid) => upsertCloudDoc(uid, 'subjects', id, updated as unknown as Record<string, unknown>, false),
        { kind: 'upsert', col: 'subjects', docId: id, payload: updated as unknown as Record<string, unknown> }
      );
      notify(archived ? `Archived "${target.name}" (history preserved)` : `Restored "${target.name}"`, 'info');
    },
    [notify, runCloudOp]
  );

  const deleteSubject = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        subjects: prev.subjects.filter((s) => s.id !== id),
      }));
      runCloudOp(
        (uid) => deleteCloudDoc(uid, 'subjects', id),
        { kind: 'delete', col: 'subjects', docId: id }
      );
      notify('Subject deleted (past session records retained)', 'info');
    },
    [notify, runCloudOp]
  );

  // ==========================================================================
  // Study Sessions & Timestamp-Based Persistent Timer
  // ==========================================================================

  const addStudySession = useCallback(
    (session: Omit<StudySession, 'id'>) => {
      const created: StudySession = {
        ...session,
        durationSeconds: session.durationSeconds ?? session.durationMinutes * 60,
        id: generateId('stu'),
      };
      setState((prev) => ({
        ...prev,
        studySessions: [created, ...prev.studySessions],
      }));
      runCloudOp(
        (uid) => upsertCloudDoc(uid, 'studySessions', created.id, created as unknown as Record<string, unknown>, true),
        { kind: 'upsert', col: 'studySessions', docId: created.id, payload: created as unknown as Record<string, unknown> }
      );
      notify(`Logged ${created.durationMinutes}m for ${created.subject}`);
    },
    [notify, runCloudOp]
  );

  const updateStudySession = useCallback(
    (id: string, patch: Partial<StudySession>) => {
      const target = stateRef.current.studySessions.find((s) => s.id === id);
      if (!target) return;
      const updated: StudySession = { ...target, ...patch };
      setState((prev) => ({
        ...prev,
        studySessions: prev.studySessions.map((s) => (s.id === id ? updated : s)),
      }));
      runCloudOp(
        (uid) => upsertCloudDoc(uid, 'studySessions', id, updated as unknown as Record<string, unknown>, false),
        { kind: 'upsert', col: 'studySessions', docId: id, payload: updated as unknown as Record<string, unknown> }
      );
      notify('Study session updated');
    },
    [notify, runCloudOp]
  );

  const deleteStudySession = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        studySessions: prev.studySessions.filter((s) => s.id !== id),
      }));
      runCloudOp(
        (uid) => deleteCloudDoc(uid, 'studySessions', id),
        { kind: 'delete', col: 'studySessions', docId: id }
      );
      notify('Study session deleted', 'info');
    },
    [notify, runCloudOp]
  );

  const persistTimer = useCallback(
    (nextTimer: StudyTimerState) => {
      const nextState = { ...stateRef.current, timer: nextTimer };
      setState(nextState);
      runCloudOp(
        (uid) => saveCloudPrivateDoc(uid, 'timer', nextState),
        { kind: 'privateSet', docName: 'timer', payload: nextState as unknown as Record<string, unknown> },
        nextState
      );
    },
    [runCloudOp]
  );

  const startTimer = useCallback(
    (opts?: { subjectId?: string; subjectName?: string; activity?: string; notes?: string }) => {
      const activeSubjects = stateRef.current.subjects.filter((s) => !s.archived);
      const fallbackSubj = activeSubjects[0];
      const subjectId = opts?.subjectId ?? stateRef.current.timer.subjectId ?? fallbackSubj?.id ?? '';
      const subjectName =
        opts?.subjectName ??
        stateRef.current.timer.subjectName ??
        fallbackSubj?.name ??
        'General Study';

      const now = Date.now();
      const nextTimer: StudyTimerState = {
        status: 'Running',
        subjectId,
        subjectName,
        activity: opts?.activity ?? stateRef.current.timer.activity,
        notes: opts?.notes ?? stateRef.current.timer.notes,
        accumulatedMs: 0,
        segmentStartMs: now,
        sessionId: generateId('tsess'),
      };
      persistTimer(nextTimer);
    },
    [persistTimer]
  );

  const pauseTimer = useCallback(() => {
    const curr = stateRef.current.timer;
    if (curr.status !== 'Running') return;
    const elapsed = computeTimerElapsedMs(curr, Date.now());
    persistTimer({
      ...curr,
      status: 'Paused',
      accumulatedMs: elapsed,
      segmentStartMs: null,
    });
  }, [persistTimer]);

  const resumeTimer = useCallback(() => {
    const curr = stateRef.current.timer;
    if (curr.status !== 'Paused') return;
    persistTimer({
      ...curr,
      status: 'Running',
      segmentStartMs: Date.now(),
    });
  }, [persistTimer]);

  const updateTimerMeta = useCallback(
    (patch: Partial<Pick<StudyTimerState, 'subjectId' | 'subjectName' | 'activity' | 'notes'>>) => {
      const curr = stateRef.current.timer;
      const nextTimer: StudyTimerState = { ...curr, ...patch };
      persistTimer(nextTimer);
    },
    [persistTimer]
  );

  const stopAndSaveTimer = useCallback((): boolean => {
    if (timerSavingLockRef.current) return false;
    const curr = stateRef.current.timer;
    if (curr.status !== 'Running' && curr.status !== 'Paused') return false;

    const elapsedMs = computeTimerElapsedMs(curr, Date.now());
    const totalSeconds = Math.floor(elapsedMs / 1000);
    if (totalSeconds < 5) {
      notify('Run the timer for at least 5 seconds before saving, or use manual entry.', 'info');
      return false;
    }

    timerSavingLockRef.current = true;
    try {
      const now = new Date();
      const startedApprox = new Date(now.getTime() - elapsedMs);
      const durationMinutes = Math.max(1, Math.round(totalSeconds / 60));
      const subjectLabel = curr.subjectName.trim() || 'General Study';

      const created: StudySession = {
        id: curr.sessionId && /^[a-zA-Z0-9_-]+$/.test(curr.sessionId) ? curr.sessionId : generateId('stu'),
        subjectId: curr.subjectId,
        subject: subjectLabel,
        activity: curr.activity.trim() || `${subjectLabel} focus block`,
        date: todayISO(stateRef.current.user.timezone, now),
        startTime: formatTimeHHMM(startedApprox),
        endTime: formatTimeHHMM(now),
        durationMinutes,
        durationSeconds: totalSeconds,
        notes: curr.notes.trim(),
      };

      const resetTimer = createEmptyTimerState();
      const nextState: AppDataState = {
        ...stateRef.current,
        studySessions: [created, ...stateRef.current.studySessions],
        timer: resetTimer,
      };
      setState(nextState);

      runCloudOp(
        async (uid) => {
          await upsertCloudDoc(
            uid,
            'studySessions',
            created.id,
            created as unknown as Record<string, unknown>,
            true
          );
          await saveCloudPrivateDoc(uid, 'timer', nextState);
        },
        { kind: 'upsert', col: 'studySessions', docId: created.id, payload: created as unknown as Record<string, unknown> }
      );

      notify(`Saved ${durationMinutes}m session for ${subjectLabel}`);
      return true;
    } finally {
      timerSavingLockRef.current = false;
    }
  }, [notify, runCloudOp]);

  const cancelTimer = useCallback(() => {
    persistTimer(createEmptyTimerState());
    notify('Study timer cancelled', 'info');
  }, [notify, persistTimer]);

  // ==========================================================================
  // Fitness
  // ==========================================================================

  const addWorkout = useCallback(
    (workout: Omit<Workout, 'id'>) => {
      const created: Workout = { ...workout, id: generateId('wrk') };
      setState((prev) => ({ ...prev, workouts: [created, ...prev.workouts] }));
      runCloudOp(
        (uid) => upsertCloudDoc(uid, 'workouts', created.id, created as unknown as Record<string, unknown>, true),
        { kind: 'upsert', col: 'workouts', docId: created.id, payload: created as unknown as Record<string, unknown> }
      );
      notify(`Workout "${created.activityName}" logged`);
    },
    [notify, runCloudOp]
  );

  const updateWorkout = useCallback(
    (id: string, patch: Partial<Workout>) => {
      const target = stateRef.current.workouts.find((w) => w.id === id);
      if (!target) return;
      const updated = { ...target, ...patch };
      setState((prev) => ({
        ...prev,
        workouts: prev.workouts.map((w) => (w.id === id ? updated : w)),
      }));
      runCloudOp(
        (uid) => upsertCloudDoc(uid, 'workouts', id, updated as unknown as Record<string, unknown>, false),
        { kind: 'upsert', col: 'workouts', docId: id, payload: updated as unknown as Record<string, unknown> }
      );
      notify('Workout updated');
    },
    [notify, runCloudOp]
  );

  const deleteWorkout = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        workouts: prev.workouts.filter((w) => w.id !== id),
      }));
      runCloudOp(
        (uid) => deleteCloudDoc(uid, 'workouts', id),
        { kind: 'delete', col: 'workouts', docId: id }
      );
      notify('Workout removed', 'info');
    },
    [notify, runCloudOp]
  );

  // ==========================================================================
  // Finance (Integer Paise)
  // ==========================================================================

  const addTransaction = useCallback(
    (tx: Omit<Transaction, 'id'>) => {
      const created: Transaction = {
        ...tx,
        amountPaise: Math.max(1, Math.round(tx.amountPaise)),
        id: generateId('trn'),
      };
      setState((prev) => ({ ...prev, transactions: [created, ...prev.transactions] }));
      runCloudOp(
        (uid) => upsertCloudDoc(uid, 'transactions', created.id, created as unknown as Record<string, unknown>, true),
        { kind: 'upsert', col: 'transactions', docId: created.id, payload: created as unknown as Record<string, unknown> }
      );
      notify(`${tx.type === 'income' ? 'Income' : 'Expense'} "${created.title}" recorded`);
    },
    [notify, runCloudOp]
  );

  const updateTransaction = useCallback(
    (id: string, patch: Partial<Transaction>) => {
      const target = stateRef.current.transactions.find((t) => t.id === id);
      if (!target) return;
      const updated = { ...target, ...patch };
      setState((prev) => ({
        ...prev,
        transactions: prev.transactions.map((t) => (t.id === id ? updated : t)),
      }));
      runCloudOp(
        (uid) => upsertCloudDoc(uid, 'transactions', id, updated as unknown as Record<string, unknown>, false),
        { kind: 'upsert', col: 'transactions', docId: id, payload: updated as unknown as Record<string, unknown> }
      );
      notify('Transaction updated');
    },
    [notify, runCloudOp]
  );

  const deleteTransaction = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        transactions: prev.transactions.filter((t) => t.id !== id),
      }));
      runCloudOp(
        (uid) => deleteCloudDoc(uid, 'transactions', id),
        { kind: 'delete', col: 'transactions', docId: id }
      );
      notify('Transaction deleted', 'info');
    },
    [notify, runCloudOp]
  );

  const updateBudget = useCallback(
    (budget: Budget) => {
      const nextState = { ...stateRef.current, budget };
      setState(nextState);
      runCloudOp(
        (uid) => saveCloudPrivateDoc(uid, 'budget', nextState),
        { kind: 'privateSet', docName: 'budget', payload: nextState as unknown as Record<string, unknown> },
        nextState
      );
      notify('Budget limits saved');
    },
    [notify, runCloudOp]
  );

  const addExpenseCategory = useCallback(
    (name: string) => {
      const clean = name.trim();
      if (!clean || stateRef.current.expenseCategories.includes(clean)) return;
      const nextCats = [...stateRef.current.expenseCategories, clean];
      const nextBudget: Budget = {
        ...stateRef.current.budget,
        categoryLimitsPaise: {
          ...stateRef.current.budget.categoryLimitsPaise,
          [clean]: 500000, // ₹5,000 default category limit
        },
      };
      const nextState: AppDataState = {
        ...stateRef.current,
        expenseCategories: nextCats,
        budget: nextBudget,
      };
      setState(nextState);
      runCloudOp(
        async (uid) => {
          await saveCloudPrivateDoc(uid, 'categories', nextState);
          await saveCloudPrivateDoc(uid, 'budget', nextState);
        },
        { kind: 'privateSet', docName: 'categories', payload: nextState as unknown as Record<string, unknown> },
        nextState
      );
      notify(`Added expense category "${clean}"`);
    },
    [notify, runCloudOp]
  );

  // ==========================================================================
  // Export, Opt-In Sample Demo & Clear Workspace
  // ==========================================================================

  const exportAllData = useCallback(() => {
    const payload = migrationPrompt ? migrationPrompt.localSnapshot : stateRef.current;
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `life-os-backup-${todayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('LIFE OS JSON backup downloaded');
  }, [migrationPrompt, notify]);

  const loadSampleDemoData = useCallback(async () => {
    const demo = createInitialDemoData();
    const uid = authUserRef.current?.uid;
    if (uid) {
      const merged: AppDataState = {
        ...demo,
        user: {
          ...demo.user,
          id: uid,
          email: authUserRef.current?.email || demo.user.email,
          avatarUrl: stateRef.current.user.avatarUrl || '',
        },
        isDemoMode: true,
      };
      await initializeCloudWorkspace(uid, merged);
      setState(merged);
    } else {
      saveLocalState(demo);
      setState(demo);
    }
    notify('Sample demo dataset loaded', 'info');
  }, [notify]);

  const clearWorkspaceData = useCallback(async () => {
    const uid = authUserRef.current?.uid;
    const empty = createEmptyAppState({
      id: uid || 'local_user',
      name: stateRef.current.user.name,
      email: stateRef.current.user.email,
      theme: stateRef.current.user.theme,
      currency: stateRef.current.user.currency,
    });
    if (uid) {
      const prev = stateRef.current;
      await Promise.all([
        ...prev.tasks.map((t) => deleteCloudDoc(uid, 'tasks', t.id)),
        ...prev.habits.map((h) => deleteCloudDoc(uid, 'habits', h.id)),
        ...prev.habitLogs.map((l) => deleteCloudDoc(uid, 'habitLogs', l.id)),
        ...prev.goals.map((g) => deleteCloudDoc(uid, 'goals', g.id)),
        ...prev.subjects.map((s) => deleteCloudDoc(uid, 'subjects', s.id)),
        ...prev.studySessions.map((s) => deleteCloudDoc(uid, 'studySessions', s.id)),
        ...prev.workouts.map((w) => deleteCloudDoc(uid, 'workouts', w.id)),
        ...prev.transactions.map((t) => deleteCloudDoc(uid, 'transactions', t.id)),
      ]);
      await initializeCloudWorkspace(uid, empty);
    } else {
      saveLocalState(empty);
    }
    setState(empty);
    notify('Workspace cleared cleanly', 'info');
  }, [notify]);

  return (
    <LifeOSContext.Provider
      value={{
        state,
        isLoading,
        authUser,
        authReady,
        syncStatus,
        migrationPrompt,
        toasts,
        notify,
        dismissToast,
        signInGoogle,
        signOutAccount,
        resolveMigrationChoice,
        retryCloudSync,
        toggleTheme,
        setTheme,
        updateUser,
        saveAvatar,
        removeAvatar,
        addTask,
        updateTask,
        deleteTask,
        toggleTaskComplete,
        addHabit,
        updateHabit,
        deleteHabit,
        toggleHabitLog,
        updateHabitNote,
        addGoal,
        updateGoal,
        deleteGoal,
        toggleMilestone,
        addSubject,
        updateSubject,
        archiveSubject,
        deleteSubject,
        addStudySession,
        updateStudySession,
        deleteStudySession,
        startTimer,
        pauseTimer,
        resumeTimer,
        updateTimerMeta,
        stopAndSaveTimer,
        cancelTimer,
        addWorkout,
        updateWorkout,
        deleteWorkout,
        addTransaction,
        updateTransaction,
        deleteTransaction,
        updateBudget,
        addExpenseCategory,
        exportAllData,
        loadSampleDemoData,
        clearWorkspaceData,
      }}
    >
      {children}
    </LifeOSContext.Provider>
  );
};

export function useLifeOS() {
  const ctx = useContext(LifeOSContext);
  if (!ctx) throw new Error('useLifeOS must be used inside LifeOSProvider');
  return ctx;
}
