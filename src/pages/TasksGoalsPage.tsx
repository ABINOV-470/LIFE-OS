import React, { useMemo, useState } from 'react';
import { Plus, CheckSquare, Target, Trash2 } from 'lucide-react';
import { useLifeOS } from '../context/LifeOSContext';
import { GlassCard } from '../components/GlassCard';
import { TaskCard } from '../components/TaskCard';
import { GoalCard } from '../components/GoalCard';
import { SearchBar, EmptyState } from '../components/EmptyState';
import { Modal, ConfirmDialog } from '../components/Modal';
import { COLOR_PALETTE, IconPicker, LucideDynamicIcon } from '../components/IconPicker';
import {
  Goal,
  GoalCategory,
  GoalMilestone,
  Task,
  TaskPriority,
  TaskStatus,
  TimeBlock,
} from '../types/models';
import { generateId, offsetISO, todayISO } from '../utils/dateUtils';
import {
  defaultTimeForBlock,
  parseTimeHHMM,
  timeBlockFromHour,
} from '../utils/spreadsheetUtils';

export const TasksGoalsPage: React.FC = () => {
  const {
    state,
    addTask,
    updateTask,
    deleteTask,
    toggleTaskComplete,
    addGoal,
    updateGoal,
    deleteGoal,
    toggleMilestone,
  } = useLifeOS();

  const tz = state.user.timezone || undefined;
  const today = todayISO(tz);
  const thirtyDaysOut = offsetISO(30, new Date(), tz);

  const [section, setSection] = useState<'tasks' | 'goals'>('tasks');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [goalCategoryFilter, setGoalCategoryFilter] = useState<string>('All');

  // Task Modal
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [confirmDeleteTask, setConfirmDeleteTask] = useState<Task | null>(null);
  const [tTitle, setTTitle] = useState('');
  const [tDesc, setTDesc] = useState('');
  const [tNotes, setTNotes] = useState('');
  const [tPriority, setTPriority] = useState<TaskPriority>('Medium');
  const [tStatus, setTStatus] = useState<TaskStatus>('Not Started');
  const [tCategory, setTCategory] = useState('Academic');
  const [tDue, setTDue] = useState(today);
  const [tBlock, setTBlock] = useState<TimeBlock>('Morning');
  const [tTime, setTTime] = useState('09:00');
  const [tGoalId, setTGoalId] = useState('');
  const [tMyDay, setTMyDay] = useState(true);
  const [tIcon, setTIcon] = useState('ListTodo');
  const [tColor, setTColor] = useState(COLOR_PALETTE[0]);
  const [showTaskIconPicker, setShowTaskIconPicker] = useState(false);
  const [taskError, setTaskError] = useState('');

  // Goal Modal
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [confirmDeleteGoal, setConfirmDeleteGoal] = useState<Goal | null>(null);
  const [gTitle, setGTitle] = useState('');
  const [gDesc, setGDesc] = useState('');
  const [gCat, setGCat] = useState<GoalCategory>('Academic');
  const [gStart, setGStart] = useState(today);
  const [gTarget, setGTarget] = useState(thirtyDaysOut);
  const [gProgress, setGProgress] = useState('0');
  const [gMilestones, setGMilestones] = useState<GoalMilestone[]>([]);
  const [newMilestoneText, setNewMilestoneText] = useState('');
  const [goalError, setGoalError] = useState('');

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.tasks.filter((t) => {
      if (statusFilter !== 'All' && t.status !== statusFilter) return false;
      if (
        q &&
        !t.title.toLowerCase().includes(q) &&
        !t.category.toLowerCase().includes(q) &&
        !t.description.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [state.tasks, search, statusFilter]);

  const filteredGoals = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.goals.filter((g) => {
      if (goalCategoryFilter !== 'All' && g.category !== goalCategoryFilter) return false;
      if (
        q &&
        !g.title.toLowerCase().includes(q) &&
        !g.description.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [state.goals, search, goalCategoryFilter]);

  const openTaskModal = (task?: Task) => {
    if (task) {
      setEditingTask(task);
      setTTitle(task.title);
      setTDesc(task.description);
      setTNotes(task.notes);
      setTPriority(task.priority);
      setTStatus(task.status);
      setTCategory(task.category);
      setTDue(task.dueDate);
      setTBlock(task.timeBlock);
      setTTime(task.scheduledTime || defaultTimeForBlock(task.timeBlock));
      setTGoalId(task.goalId || '');
      setTMyDay(task.isMyDay);
      setTIcon(task.icon || 'ListTodo');
      setTColor(task.color || COLOR_PALETTE[0]);
    } else {
      setEditingTask(null);
      setTTitle('');
      setTDesc('');
      setTNotes('');
      setTPriority('Medium');
      setTStatus('Not Started');
      setTCategory('Academic');
      setTDue(today);
      setTBlock('Morning');
      setTTime('09:00');
      setTGoalId('');
      setTMyDay(true);
      setTIcon('ListTodo');
      setTColor(COLOR_PALETTE[0]);
    }
    setShowTaskIconPicker(false);
    setTaskError('');
    setTaskModalOpen(true);
  };

  const handleSaveTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tTitle.trim()) {
      setTaskError('Task title is required.');
      return;
    }
    const payload = {
      title: tTitle.trim(),
      description: tDesc.trim(),
      notes: tNotes.trim(),
      priority: tPriority,
      status: tStatus,
      category: tCategory.trim() || 'Personal',
      icon: tIcon,
      color: tColor,
      dueDate: tDue || today,
      timeBlock: tBlock,
      scheduledTime: tTime || defaultTimeForBlock(tBlock),
      recurring: editingTask?.recurring ?? ('None' as const),
      goalId: tGoalId || undefined,
      isMyDay: tMyDay,
    };
    if (editingTask) updateTask(editingTask.id, payload);
    else addTask(payload);
    setTaskModalOpen(false);
  };

  const openGoalModal = (goal?: Goal) => {
    if (goal) {
      setEditingGoal(goal);
      setGTitle(goal.title);
      setGDesc(goal.description);
      setGCat(goal.category);
      setGStart(goal.startDate);
      setGTarget(goal.targetDate);
      setGProgress(String(goal.progress));
      setGMilestones(goal.milestones);
    } else {
      setEditingGoal(null);
      setGTitle('');
      setGDesc('');
      setGCat('Academic');
      setGStart(today);
      setGTarget(thirtyDaysOut);
      setGProgress('0');
      setGMilestones([]);
    }
    setNewMilestoneText('');
    setGoalError('');
    setGoalModalOpen(true);
  };

  const handleAddMilestoneDraft = () => {
    if (!newMilestoneText.trim()) return;
    setGMilestones((prev) => [
      ...prev,
      { id: generateId('ms'), title: newMilestoneText.trim(), completed: false },
    ]);
    setNewMilestoneText('');
  };

  const handleSaveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!gTitle.trim()) {
      setGoalError('Goal title is required.');
      return;
    }
    const autoProgress =
      gMilestones.length > 0
        ? Math.round((gMilestones.filter((m) => m.completed).length / gMilestones.length) * 100)
        : Math.max(0, Math.min(100, Number(gProgress) || 0));

    const payload = {
      title: gTitle.trim(),
      description: gDesc.trim(),
      category: gCat,
      startDate: gStart || today,
      targetDate: gTarget || thirtyDaysOut,
      progress: autoProgress,
      milestones: gMilestones,
    };
    if (editingGoal) updateGoal(editingGoal.id, payload);
    else addGoal(payload);
    setGoalModalOpen(false);
  };

  const inputCls =
    'w-full h-10 px-3 text-sm rounded-xl bg-white/70 dark:bg-white/6 border border-slate-200 dark:border-white/14 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#159D91]/40 dark:focus:ring-[#36D6C4]/40';
  const labelCls = 'block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5';

  return (
    <div className="space-y-6">
      <GlassCard padding="lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Execution & Long-Term Direction
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Tasks & Goals
            </h1>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <div className="inline-flex p-1 rounded-xl bg-slate-200/65 dark:bg-white/7">
              <button
                type="button"
                onClick={() => setSection('tasks')}
                className={`px-4 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                  section === 'tasks'
                    ? 'bg-white dark:bg-[#101827] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Tasks ({state.tasks.length})
              </button>
              <button
                type="button"
                onClick={() => setSection('goals')}
                className={`px-4 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                  section === 'goals'
                    ? 'bg-white dark:bg-[#101827] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Goals ({state.goals.length})
              </button>
            </div>

            <button
              type="button"
              onClick={() => (section === 'tasks' ? openTaskModal() : openGoalModal())}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#159D91] dark:bg-[#36D6C4] text-white dark:text-[#080D18] text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              {section === 'tasks' ? 'New Task' : 'New Goal'}
            </button>
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-slate-200/60 dark:border-white/10 flex flex-col md:flex-row gap-3">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder={section === 'tasks' ? 'Search tasks...' : 'Search goals...'}
            className="flex-1"
          />

          {section === 'tasks' ? (
            <div className="flex flex-wrap gap-1 p-1 rounded-xl bg-slate-200/60 dark:bg-white/6">
              {['All', 'Not Started', 'In Progress', 'Completed', 'Cancelled'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                    statusFilter === st
                      ? 'bg-white dark:bg-[#101827] text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          ) : (
            <div className="flex flex-wrap gap-1 p-1 rounded-xl bg-slate-200/60 dark:bg-white/6">
              {['All', 'Academic', 'Career', 'Fitness', 'Finance', 'Personal', 'Learning'].map(
                (cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setGoalCategoryFilter(cat)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                      goalCategoryFilter === cat
                        ? 'bg-white dark:bg-[#101827] text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {cat}
                  </button>
                )
              )}
            </div>
          )}
        </div>
      </GlassCard>

      {section === 'tasks' ? (
        <GlassCard padding="md">
          {filteredTasks.length === 0 ? (
            <EmptyState
              icon={<CheckSquare className="w-5 h-5" />}
              title={state.tasks.length === 0 ? 'No tasks created yet' : 'No tasks found'}
              description="Create your first task or adjust your active status filter."
              actionLabel="Create Task"
              onAction={() => openTaskModal()}
            />
          ) : (
            <div className="divide-y divide-slate-200/60 dark:divide-white/8">
              {filteredTasks.map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  onToggle={toggleTaskComplete}
                  onEdit={openTaskModal}
                  onDelete={(t) => setConfirmDeleteTask(t)}
                />
              ))}
            </div>
          )}
        </GlassCard>
      ) : filteredGoals.length === 0 ? (
        <GlassCard>
          <EmptyState
            icon={<Target className="w-5 h-5" />}
            title={state.goals.length === 0 ? 'No goals defined yet' : 'No goals match this filter'}
            description="Define measurable milestones and track progress across your personal domains."
            actionLabel="Create Goal"
            onAction={() => openGoalModal()}
          />
        </GlassCard>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredGoals.map((goal) => (
            <GoalCard
              key={goal.id}
              goal={goal}
              linkedTaskCount={state.tasks.filter((t) => t.goalId === goal.id).length}
              onToggleMilestone={toggleMilestone}
              onEdit={openGoalModal}
              onDelete={(g) => setConfirmDeleteGoal(g)}
            />
          ))}
        </div>
      )}

      {/* Task Modal */}
      <Modal
        open={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        title={editingTask ? 'Edit Task' : 'Create Task'}
      >
        <form onSubmit={handleSaveTask} className="space-y-4">
          <div className="flex items-end gap-2.5">
            <button
              type="button"
              onClick={() => setShowTaskIconPicker((v) => !v)}
              title="Choose icon & color"
              aria-label="Choose task icon and color"
              className="w-10 h-10 rounded-xl border border-slate-200 dark:border-white/14 bg-white/70 dark:bg-white/6 flex items-center justify-center shrink-0 hover:border-[#159D91] dark:hover:border-[#36D6C4]"
            >
              <LucideDynamicIcon name={tIcon} className="w-4 h-4" style={{ color: tColor }} />
            </button>
            <div className="flex-1">
              <label className={labelCls}>Title</label>
              <input
                type="text"
                value={tTitle}
                onChange={(e) => setTTitle(e.target.value)}
                className={inputCls}
                autoFocus
              />
            </div>
          </div>

          {showTaskIconPicker && (
            <IconPicker
              selectedIcon={tIcon}
              onSelectIcon={setTIcon}
              selectedColor={tColor}
              onSelectColor={setTColor}
            />
          )}

          <div>
            <label className={labelCls}>Description</label>
            <input
              type="text"
              value={tDesc}
              onChange={(e) => setTDesc(e.target.value)}
              className={inputCls}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Status</label>
              <select
                value={tStatus}
                onChange={(e) => setTStatus(e.target.value as TaskStatus)}
                className={inputCls}
              >
                <option value="Not Started">Not Started</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Priority</label>
              <select
                value={tPriority}
                onChange={(e) => setTPriority(e.target.value as TaskPriority)}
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
                value={tCategory}
                onChange={(e) => setTCategory(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Deadline</label>
              <input
                type="date"
                value={tDue}
                onChange={(e) => setTDue(e.target.value)}
                className={inputCls}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={labelCls}>Custom Time</label>
              <input
                type="time"
                value={tTime}
                onChange={(e) => {
                  const val = e.target.value;
                  setTTime(val);
                  const parsed = parseTimeHHMM(val);
                  if (parsed) setTBlock(timeBlockFromHour(parsed.hour));
                }}
                className={`${inputCls} font-mono-tabular`}
              />
            </div>
            <div>
              <label className={labelCls}>Time Block</label>
              <select
                value={tBlock}
                onChange={(e) => {
                  const b = e.target.value as TimeBlock;
                  setTBlock(b);
                  const parsed = parseTimeHHMM(tTime);
                  if (!parsed || timeBlockFromHour(parsed.hour) !== b) {
                    setTTime(defaultTimeForBlock(b));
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
            <div>
              <label className={labelCls}>Associated Goal</label>
              <select
                value={tGoalId}
                onChange={(e) => setTGoalId(e.target.value)}
                className={inputCls}
              >
                <option value="">None</option>
                {state.goals.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={tMyDay}
              onChange={(e) => setTMyDay(e.target.checked)}
              className="rounded"
            />
            Include in My Day planner
          </label>
          <div>
            <label className={labelCls}>Notes</label>
            <textarea
              rows={2}
              value={tNotes}
              onChange={(e) => setTNotes(e.target.value)}
              className="w-full p-3 text-sm rounded-xl bg-white/70 dark:bg-white/6 border border-slate-200 dark:border-white/14 text-slate-900 dark:text-white"
            />
          </div>
          {taskError && <p className="text-xs text-red-500">{taskError}</p>}
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setTaskModalOpen(false)}
              className="px-4 py-2 text-sm rounded-xl border border-slate-200 dark:border-white/14 text-slate-700 dark:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-sm font-semibold rounded-xl bg-[#159D91] dark:bg-[#36D6C4] text-white dark:text-[#080D18]"
            >
              {editingTask ? 'Save Changes' : 'Create Task'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Goal Modal */}
      <Modal
        open={goalModalOpen}
        onClose={() => setGoalModalOpen(false)}
        title={editingGoal ? 'Edit Goal' : 'Create Goal'}
      >
        <form onSubmit={handleSaveGoal} className="space-y-4">
          <div>
            <label className={labelCls}>Goal Title</label>
            <input
              type="text"
              value={gTitle}
              onChange={(e) => setGTitle(e.target.value)}
              className={inputCls}
              autoFocus
            />
          </div>
          <div>
            <label className={labelCls}>Description</label>
            <textarea
              rows={2}
              value={gDesc}
              onChange={(e) => setGDesc(e.target.value)}
              className="w-full p-3 text-sm rounded-xl bg-white/70 dark:bg-white/6 border border-slate-200 dark:border-white/14 text-slate-900 dark:text-white"
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className={labelCls}>Category</label>
              <select
                value={gCat}
                onChange={(e) => setGCat(e.target.value as GoalCategory)}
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
              <label className={labelCls}>Start Date</label>
              <input
                type="date"
                value={gStart}
                onChange={(e) => setGStart(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Target Date</label>
              <input
                type="date"
                value={gTarget}
                onChange={(e) => setGTarget(e.target.value)}
                className={inputCls}
              />
            </div>
          </div>

          {gMilestones.length === 0 && (
            <div>
              <label className={labelCls}>Manual Progress ({gProgress}%)</label>
              <input
                type="range"
                min="0"
                max="100"
                value={gProgress}
                onChange={(e) => setGProgress(e.target.value)}
                className="w-full"
              />
            </div>
          )}

          <div>
            <label className={labelCls}>Milestones</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={newMilestoneText}
                onChange={(e) => setNewMilestoneText(e.target.value)}
                placeholder="Add a milestone..."
                className={inputCls}
              />
              <button
                type="button"
                onClick={handleAddMilestoneDraft}
                className="px-3.5 h-10 text-xs font-medium rounded-xl border border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-200 whitespace-nowrap"
              >
                Add
              </button>
            </div>
            {gMilestones.length > 0 && (
              <ul className="mt-2.5 space-y-1.5">
                {gMilestones.map((m) => (
                  <li
                    key={m.id}
                    className="flex items-center justify-between text-xs px-3 py-2 rounded-xl bg-slate-200/50 dark:bg-white/6"
                  >
                    <span className="text-slate-800 dark:text-slate-100">{m.title}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setGMilestones((prev) => prev.filter((item) => item.id !== m.id))
                      }
                      aria-label="Remove milestone"
                      className="text-slate-400 hover:text-red-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {goalError && <p className="text-xs text-red-500">{goalError}</p>}
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setGoalModalOpen(false)}
              className="px-4 py-2 text-sm rounded-xl border border-slate-200 dark:border-white/14 text-slate-700 dark:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-sm font-semibold rounded-xl bg-[#159D91] dark:bg-[#36D6C4] text-white dark:text-[#080D18]"
            >
              {editingGoal ? 'Save Goal' : 'Create Goal'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!confirmDeleteTask}
        onClose={() => setConfirmDeleteTask(null)}
        onConfirm={() => confirmDeleteTask && deleteTask(confirmDeleteTask.id)}
        title="Delete Task"
        message={`Delete "${confirmDeleteTask?.title}" permanently?`}
      />

      <ConfirmDialog
        open={!!confirmDeleteGoal}
        onClose={() => setConfirmDeleteGoal(null)}
        onConfirm={() => confirmDeleteGoal && deleteGoal(confirmDeleteGoal.id)}
        title="Delete Goal"
        message={`Delete goal "${confirmDeleteGoal?.title}" and its milestones?`}
      />
    </div>
  );
};
