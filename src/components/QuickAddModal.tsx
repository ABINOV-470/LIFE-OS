import React, { useMemo, useState } from 'react';
import { useLifeOS } from '../context/LifeOSContext';
import { Modal } from './Modal';
import {
  GoalCategory,
  NecessityType,
  PaymentMethod,
  TaskPriority,
  TimeBlock,
  WorkoutCategory,
} from '../types/models';
import { CURRENCY_CONFIG, rupeesToPaise } from '../utils/currencyUtils';
import { formatTimeHHMM, todayISO } from '../utils/dateUtils';
import {
  defaultTimeForBlock,
  parseTimeHHMM,
  timeBlockFromHour,
} from '../utils/spreadsheetUtils';

export type QuickAddTab = 'task' | 'study' | 'expense' | 'workout' | 'goal';

interface QuickAddModalProps {
  open: boolean;
  onClose: () => void;
  initialTab?: QuickAddTab;
}

export const QuickAddModal: React.FC<QuickAddModalProps> = ({
  open,
  onClose,
  initialTab = 'task',
}) => {
  const { state, addTask, addStudySession, addTransaction, addWorkout, addGoal } = useLifeOS();
  const [tab, setTab] = useState<QuickAddTab>(initialTab);
  const [error, setError] = useState('');

  const activeSubjects = useMemo(
    () => state.subjects.filter((s) => !s.archived),
    [state.subjects]
  );

  const currency = state.user.currency;
  const currencySym = CURRENCY_CONFIG[currency]?.symbol ?? '₹';

  // Task fields
  const [taskTitle, setTaskTitle] = useState('');
  const [taskPriority, setTaskPriority] = useState<TaskPriority>('Medium');
  const [taskBlock, setTaskBlock] = useState<TimeBlock>('Morning');
  const [taskTime, setTaskTime] = useState('09:00');
  const [taskDueDate, setTaskDueDate] = useState(todayISO(state.user.timezone));
  const [taskCategory, setTaskCategory] = useState('Personal');

  // Study fields
  const [studySubjectId, setStudySubjectId] = useState(activeSubjects[0]?.id || '');
  const [studyActivity, setStudyActivity] = useState('');
  const [studyMinutes, setStudyMinutes] = useState('60');

  // Expense fields
  const [expenseTitle, setExpenseTitle] = useState('');
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseCategory, setExpenseCategory] = useState(state.expenseCategories[0] || 'Food');
  const [expensePayment, setExpensePayment] = useState<PaymentMethod>('UPI');
  const [expenseNecessity, setExpenseNecessity] = useState<NecessityType>('Need');

  // Workout fields
  const [workoutName, setWorkoutName] = useState('');
  const [workoutCat, setWorkoutCat] = useState<WorkoutCategory>('Gym');
  const [workoutDuration, setWorkoutDuration] = useState('45');

  // Goal fields
  const [goalTitle, setGoalTitle] = useState('');
  const [goalCat, setGoalCat] = useState<GoalCategory>('Learning');
  const [goalTarget, setGoalTarget] = useState('');

  React.useEffect(() => {
    if (open) {
      setTab(initialTab);
      setError('');
      setTaskDueDate(todayISO(state.user.timezone));
      if (activeSubjects.length > 0 && !activeSubjects.some((s) => s.id === studySubjectId)) {
        setStudySubjectId(activeSubjects[0].id);
      }
    }
  }, [open, initialTab, activeSubjects, studySubjectId, state.user.timezone]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const today = todayISO(state.user.timezone);

    if (tab === 'task') {
      if (!taskTitle.trim()) {
        setError('Please enter a task title.');
        return;
      }
      addTask({
        title: taskTitle.trim(),
        description: '',
        notes: '',
        priority: taskPriority,
        status: 'Not Started',
        category: taskCategory,
        icon: 'ListTodo',
        color: '#36D6C4',
        dueDate: taskDueDate || today,
        timeBlock: taskBlock,
        scheduledTime: taskTime || defaultTimeForBlock(taskBlock),
        recurring: 'None',
        isMyDay: (taskDueDate || today) === today,
      });
      setTaskTitle('');
      onClose();
      return;
    }

    if (tab === 'study') {
      const mins = Number(studyMinutes);
      if (!studyActivity.trim() || Number.isNaN(mins) || mins <= 0) {
        setError('Enter an activity and valid duration in minutes.');
        return;
      }
      const now = new Date();
      const end = formatTimeHHMM(now);
      const subj = activeSubjects.find((s) => s.id === studySubjectId);
      addStudySession({
        subjectId: subj?.id ?? '',
        subject: subj?.name ?? 'General Study',
        activity: studyActivity.trim(),
        date: today,
        startTime: end,
        endTime: end,
        durationMinutes: Math.round(mins),
        durationSeconds: Math.round(mins) * 60,
        notes: '',
      });
      setStudyActivity('');
      onClose();
      return;
    }

    if (tab === 'expense') {
      const paise = rupeesToPaise(expenseAmount);
      if (!expenseTitle.trim() || paise <= 0) {
        setError('Enter an expense description and positive amount.');
        return;
      }
      addTransaction({
        type: 'expense',
        title: expenseTitle.trim(),
        amountPaise: paise,
        date: today,
        category: expenseCategory,
        paymentMethod: expensePayment,
        necessity: expenseNecessity,
        notes: '',
      });
      setExpenseTitle('');
      setExpenseAmount('');
      onClose();
      return;
    }

    if (tab === 'workout') {
      const mins = Number(workoutDuration);
      if (!workoutName.trim() || Number.isNaN(mins) || mins <= 0) {
        setError('Enter a workout activity name and duration.');
        return;
      }
      addWorkout({
        activityName: workoutName.trim(),
        category: workoutCat,
        durationMinutes: Math.round(mins),
        date: today,
        notes: '',
      });
      setWorkoutName('');
      onClose();
      return;
    }

    if (tab === 'goal') {
      if (!goalTitle.trim()) {
        setError('Please enter a goal title.');
        return;
      }
      addGoal({
        title: goalTitle.trim(),
        description: '',
        category: goalCat,
        startDate: today,
        targetDate: goalTarget || today,
        progress: 0,
        milestones: [],
      });
      setGoalTitle('');
      onClose();
    }
  };

  const TABS: { id: QuickAddTab; label: string }[] = [
    { id: 'task', label: 'Task' },
    { id: 'study', label: 'Study' },
    { id: 'expense', label: 'Expense' },
    { id: 'workout', label: 'Workout' },
    { id: 'goal', label: 'Goal' },
  ];

  const inputCls =
    'w-full h-10 px-3 text-sm rounded-xl bg-white/70 dark:bg-white/6 border border-slate-200 dark:border-white/14 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#159D91]/40 dark:focus:ring-[#36D6C4]/40';
  const labelCls = 'block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5';

  return (
    <Modal open={open} onClose={onClose} title="Quick Add" subtitle="Capture anything into LIFE OS">
      <div className="flex flex-wrap gap-1 p-1 rounded-xl bg-slate-200/65 dark:bg-white/6 mb-5">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setTab(t.id);
              setError('');
            }}
            className={`flex-1 min-w-[64px] py-1.5 px-2.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              tab === t.id
                ? 'bg-white dark:bg-[#101827] text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {tab === 'task' && (
          <>
            <div>
              <label className={labelCls}>Task Title</label>
              <input
                type="text"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="e.g., Complete architecture review"
                className={inputCls}
                autoFocus
              />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <label className={labelCls}>Custom Time</label>
                <input
                  type="time"
                  value={taskTime}
                  onChange={(e) => {
                    const val = e.target.value;
                    setTaskTime(val);
                    const parsed = parseTimeHHMM(val);
                    if (parsed) setTaskBlock(timeBlockFromHour(parsed.hour));
                  }}
                  className={`${inputCls} font-mono-tabular`}
                />
              </div>
              <div>
                <label className={labelCls}>Time Block</label>
                <select
                  value={taskBlock}
                  onChange={(e) => {
                    const b = e.target.value as TimeBlock;
                    setTaskBlock(b);
                    const parsed = parseTimeHHMM(taskTime);
                    if (!parsed || timeBlockFromHour(parsed.hour) !== b) {
                      setTaskTime(defaultTimeForBlock(b));
                    }
                  }}
                  className={inputCls}
                >
                  <option value="Morning">Morning</option>
                  <option value="Afternoon">Afternoon</option>
                  <option value="Evening">Evening</option>
                  <option value="Night">Night</option>
                </select>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <label className={labelCls}>Priority</label>
                <select
                  value={taskPriority}
                  onChange={(e) => setTaskPriority(e.target.value as TaskPriority)}
                  className={inputCls}
                >
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                  <option value="Urgent">Urgent</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Category</label>
                <input
                  type="text"
                  value={taskCategory}
                  onChange={(e) => setTaskCategory(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Due Date</label>
                <input
                  type="date"
                  value={taskDueDate}
                  onChange={(e) => setTaskDueDate(e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>
          </>
        )}

        {tab === 'study' && (
          <>
            <div>
              <label className={labelCls}>Subject or Project</label>
              <select
                value={studySubjectId}
                onChange={(e) => setStudySubjectId(e.target.value)}
                className={inputCls}
              >
                {activeSubjects.length === 0 ? (
                  <option value="">General Study</option>
                ) : (
                  activeSubjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))
                )}
              </select>
            </div>
            <div>
              <label className={labelCls}>Activity</label>
              <input
                type="text"
                value={studyActivity}
                onChange={(e) => setStudyActivity(e.target.value)}
                placeholder="e.g., Graph traversal exercises"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Duration (minutes)</label>
              <input
                type="number"
                min="1"
                value={studyMinutes}
                onChange={(e) => setStudyMinutes(e.target.value)}
                className={inputCls}
              />
            </div>
          </>
        )}

        {tab === 'expense' && (
          <>
            <div>
              <label className={labelCls}>Description</label>
              <input
                type="text"
                value={expenseTitle}
                onChange={(e) => setExpenseTitle(e.target.value)}
                placeholder="e.g., Lunch & groceries"
                className={inputCls}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>
                  Amount ({currency} {currencySym})
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={expenseAmount}
                  onChange={(e) => setExpenseAmount(e.target.value)}
                  placeholder="0.00"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Category</label>
                <select
                  value={expenseCategory}
                  onChange={(e) => setExpenseCategory(e.target.value)}
                  className={inputCls}
                >
                  {state.expenseCategories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Payment Method</label>
                <select
                  value={expensePayment}
                  onChange={(e) => setExpensePayment(e.target.value as PaymentMethod)}
                  className={inputCls}
                >
                  <option value="UPI">UPI</option>
                  <option value="Card">Card</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="Cash">Cash</option>
                  <option value="Wallet">Wallet</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Type</label>
                <select
                  value={expenseNecessity}
                  onChange={(e) => setExpenseNecessity(e.target.value as NecessityType)}
                  className={inputCls}
                >
                  <option value="Need">Need</option>
                  <option value="Want">Want</option>
                </select>
              </div>
            </div>
          </>
        )}

        {tab === 'workout' && (
          <>
            <div>
              <label className={labelCls}>Activity Name</label>
              <input
                type="text"
                value={workoutName}
                onChange={(e) => setWorkoutName(e.target.value)}
                placeholder="e.g., Evening 5K Run"
                className={inputCls}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Category</label>
                <select
                  value={workoutCat}
                  onChange={(e) => setWorkoutCat(e.target.value as WorkoutCategory)}
                  className={inputCls}
                >
                  <option value="Gym">Gym</option>
                  <option value="Running">Running</option>
                  <option value="Walking">Walking</option>
                  <option value="Cycling">Cycling</option>
                  <option value="Sports">Sports</option>
                  <option value="Yoga">Yoga</option>
                  <option value="Custom">Custom</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Duration (minutes)</label>
                <input
                  type="number"
                  min="1"
                  value={workoutDuration}
                  onChange={(e) => setWorkoutDuration(e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>
          </>
        )}

        {tab === 'goal' && (
          <>
            <div>
              <label className={labelCls}>Goal Title</label>
              <input
                type="text"
                value={goalTitle}
                onChange={(e) => setGoalTitle(e.target.value)}
                placeholder="e.g., Complete 30-day systems challenge"
                className={inputCls}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Category</label>
                <select
                  value={goalCat}
                  onChange={(e) => setGoalCat(e.target.value as GoalCategory)}
                  className={inputCls}
                >
                  <option value="Academic">Academic</option>
                  <option value="Career">Career</option>
                  <option value="Fitness">Fitness</option>
                  <option value="Finance">Finance</option>
                  <option value="Personal">Personal</option>
                  <option value="Learning">Learning</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Target Date</label>
                <input
                  type="date"
                  value={goalTarget}
                  onChange={(e) => setGoalTarget(e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>
          </>
        )}

        {error && (
          <p className="text-xs font-medium text-red-600 dark:text-red-400">{error}</p>
        )}

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium rounded-xl border border-slate-200 dark:border-white/14 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/8 transition-colors whitespace-nowrap shrink-0"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-5 py-2 text-sm font-semibold rounded-xl bg-[#159D91] dark:bg-[#36D6C4] text-white dark:text-[#080D18] hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
          >
            Save Entry
          </button>
        </div>
      </form>
    </Modal>
  );
};
