import React, { useMemo, useState } from 'react';
import { Plus, Sun, Sunset, Moon, Sunrise, CalendarCheck2 } from 'lucide-react';
import { useLifeOS } from '../context/LifeOSContext';
import { GlassCard } from '../components/GlassCard';
import { TaskCard } from '../components/TaskCard';
import { SearchBar, EmptyState } from '../components/EmptyState';
import { Modal, ConfirmDialog } from '../components/Modal';
import { COLOR_PALETTE, IconPicker, LucideDynamicIcon } from '../components/IconPicker';
import {
  RecurrenceType,
  Task,
  TaskPriority,
  TaskStatus,
  TimeBlock,
} from '../types/models';
import { formatReadableDate, todayISO } from '../utils/dateUtils';
import {
  defaultTimeForBlock,
  parseTimeHHMM,
  timeBlockFromHour,
} from '../utils/spreadsheetUtils';

const TIME_BLOCKS: { id: TimeBlock; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'Morning', label: 'Morning', icon: Sunrise },
  { id: 'Afternoon', label: 'Afternoon', icon: Sun },
  { id: 'Evening', label: 'Evening', icon: Sunset },
  { id: 'Night', label: 'Night', icon: Moon },
];

export const MyDayPage: React.FC = () => {
  const { state, addTask, updateTask, deleteTask, toggleTaskComplete } = useLifeOS();
  const tz = state.user.timezone || undefined;
  const today = todayISO(tz);

  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<string>('All');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [showCompleted, setShowCompleted] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Task | null>(null);

  // Form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('Medium');
  const [status, setStatus] = useState<TaskStatus>('Not Started');
  const [category, setCategory] = useState('Academic');
  const [dueDate, setDueDate] = useState(today);
  const [timeBlock, setTimeBlock] = useState<TimeBlock>('Morning');
  const [scheduledTime, setScheduledTime] = useState('09:00');
  const [recurring, setRecurring] = useState<RecurrenceType>('None');
  const [icon, setIcon] = useState('ListTodo');
  const [color, setColor] = useState(COLOR_PALETTE[0]);
  const [showIconPicker, setShowIconPicker] = useState(false);
  const [formError, setFormError] = useState('');

  const myDayTasks = useMemo(() => {
    return state.tasks.filter((t) => t.isMyDay || t.dueDate === today);
  }, [state.tasks, today]);

  const categories = useMemo(() => {
    const set = new Set(myDayTasks.map((t) => t.category));
    return ['All', ...Array.from(set)];
  }, [myDayTasks]);

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return myDayTasks.filter((t) => {
      if (!showCompleted && t.status === 'Completed') return false;
      if (priorityFilter !== 'All' && t.priority !== priorityFilter) return false;
      if (categoryFilter !== 'All' && t.category !== categoryFilter) return false;
      if (
        q &&
        !t.title.toLowerCase().includes(q) &&
        !t.description.toLowerCase().includes(q) &&
        !t.category.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [myDayTasks, search, priorityFilter, categoryFilter, showCompleted]);

  const completedCount = myDayTasks.filter((t) => t.status === 'Completed').length;
  const progressPct =
    myDayTasks.length > 0 ? Math.round((completedCount / myDayTasks.length) * 100) : 0;

  const openCreateModal = (defaultBlock: TimeBlock = 'Morning') => {
    setEditingTask(null);
    setTitle('');
    setDescription('');
    setNotes('');
    setPriority('Medium');
    setStatus('Not Started');
    setCategory('Academic');
    setDueDate(today);
    setTimeBlock(defaultBlock);
    setScheduledTime('09:00');
    setRecurring('None');
    setIcon('ListTodo');
    setColor(COLOR_PALETTE[0]);
    setShowIconPicker(false);
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (task: Task) => {
    setEditingTask(task);
    setTitle(task.title);
    setDescription(task.description);
    setNotes(task.notes);
    setPriority(task.priority);
    setStatus(task.status);
    setCategory(task.category);
    setDueDate(task.dueDate);
    setTimeBlock(task.timeBlock);
    setScheduledTime(task.scheduledTime || '09:00');
    setRecurring(task.recurring);
    setIcon(task.icon || 'ListTodo');
    setColor(task.color || COLOR_PALETTE[0]);
    setShowIconPicker(false);
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError('Task title is required.');
      return;
    }
    const payload = {
      title: title.trim(),
      description: description.trim(),
      notes: notes.trim(),
      priority,
      status,
      category: category.trim() || 'Personal',
      icon,
      color,
      dueDate: dueDate || today,
      timeBlock,
      scheduledTime,
      recurring,
      isMyDay: true,
    };

    if (editingTask) {
      updateTask(editingTask.id, payload);
    } else {
      addTask(payload);
    }
    setModalOpen(false);
  };

  const inputCls =
    'w-full h-10 px-3 text-sm rounded-xl bg-white/70 dark:bg-white/6 border border-slate-200 dark:border-white/14 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#159D91]/40 dark:focus:ring-[#36D6C4]/40';
  const labelCls = 'block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5';

  return (
    <div className="space-y-6">
      {/* Header & Progress Bar */}
      <GlassCard padding="lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Daily Planner · {formatReadableDate(today)}
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              My Day
            </h1>
          </div>
          <button
            type="button"
            onClick={() => openCreateModal('Morning')}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#159D91] dark:bg-[#36D6C4] text-white dark:text-[#080D18] text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Add Daily Task
          </button>
        </div>

        <div className="mt-5">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="text-slate-600 dark:text-slate-300">
              Daily Progress ({completedCount} of {myDayTasks.length} completed)
            </span>
            <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
              {progressPct}%
            </span>
          </div>
          <div className="h-2.5 rounded-full bg-slate-200/80 dark:bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#159D91] to-[#527FD1] dark:from-[#36D6C4] dark:to-[#75A7FF] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Search & Filters */}
        <div className="mt-5 pt-4 border-t border-slate-200/60 dark:border-white/10 flex flex-col lg:flex-row gap-3">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search My Day tasks or notes..."
            className="flex-1"
          />
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              aria-label="Filter by priority"
              className="h-10 px-3 text-xs rounded-xl bg-white/65 dark:bg-white/6 border border-slate-200/80 dark:border-white/12 text-slate-800 dark:text-slate-100"
            >
              <option value="All">All Priorities</option>
              <option value="Urgent">Urgent</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter by category"
              className="h-10 px-3 text-xs rounded-xl bg-white/65 dark:bg-white/6 border border-slate-200/80 dark:border-white/12 text-slate-800 dark:text-slate-100"
            >
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c === 'All' ? 'All Categories' : c}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setShowCompleted((v) => !v)}
              className={`h-10 px-3.5 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                showCompleted
                  ? 'bg-white/75 dark:bg-white/10 border-slate-200 dark:border-white/15 text-slate-800 dark:text-white'
                  : 'border-slate-200/70 dark:border-white/10 text-slate-500 dark:text-slate-400'
              }`}
            >
              {showCompleted ? 'Showing Completed' : 'Hiding Completed'}
            </button>
          </div>
        </div>
      </GlassCard>

      {/* Time Block Sections */}
      {filteredTasks.length === 0 ? (
        <GlassCard>
          <EmptyState
            icon={<CalendarCheck2 className="w-5 h-5" />}
            title={myDayTasks.length === 0 ? 'Your My Day list is empty' : 'No tasks match your filters'}
            description="Plan your morning, afternoon, evening, and night blocks with focused tasks."
            actionLabel="Schedule Task"
            onAction={() => openCreateModal('Morning')}
          />
        </GlassCard>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {TIME_BLOCKS.map((block) => {
            const Icon = block.icon;
            const blockTasks = filteredTasks
              .filter((t) => t.timeBlock === block.id)
              .sort((a, b) => (a.scheduledTime || '').localeCompare(b.scheduledTime || ''));

            return (
              <GlassCard key={block.id} padding="md" className="flex flex-col">
                <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200/60 dark:border-white/10">
                  <div className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4 text-[#159D91] dark:text-[#36D6C4]" />
                    <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                      {block.label}
                    </h2>
                    <span className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
                      ({blockTasks.length})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => openCreateModal(block.id)}
                    aria-label={`Add task to ${block.label}`}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-[#159D91] dark:text-slate-400 dark:hover:text-[#36D6C4] hover:bg-slate-200/50 dark:hover:bg-white/10 transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                {blockTasks.length === 0 ? (
                  <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                    No tasks scheduled for {block.label.toLowerCase()}.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-200/50 dark:divide-white/8 mt-1">
                    {blockTasks.map((task) => (
                      <TaskCard
                        key={task.id}
                        task={task}
                        showTimeBlock={false}
                        onToggle={toggleTaskComplete}
                        onEdit={openEditModal}
                        onDelete={(t) => setConfirmDelete(t)}
                      />
                    ))}
                  </div>
                )}
              </GlassCard>
            );
          })}
        </div>
      )}

      {/* Create/Edit Task Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingTask ? 'Edit Task' : 'New Daily Task'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="flex items-end gap-2.5">
            <button
              type="button"
              onClick={() => setShowIconPicker((v) => !v)}
              title="Choose icon & color"
              aria-label="Choose task icon and color"
              className="w-10 h-10 rounded-xl border border-slate-200 dark:border-white/14 bg-white/70 dark:bg-white/6 flex items-center justify-center shrink-0 hover:border-[#159D91] dark:hover:border-[#36D6C4]"
            >
              <LucideDynamicIcon name={icon} className="w-4 h-4" style={{ color }} />
            </button>
            <div className="flex-1">
              <label className={labelCls}>Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="What needs to be accomplished?"
                className={inputCls}
                autoFocus
              />
            </div>
          </div>

          {showIconPicker && (
            <IconPicker
              selectedIcon={icon}
              onSelectIcon={setIcon}
              selectedColor={color}
              onSelectColor={setColor}
            />
          )}

          <div>
            <label className={labelCls}>Description</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief context or outcome"
              className={inputCls}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Time Block</label>
              <select
                value={timeBlock}
                onChange={(e) => {
                  const b = e.target.value as TimeBlock;
                  setTimeBlock(b);
                  const parsed = parseTimeHHMM(scheduledTime);
                  if (!parsed || timeBlockFromHour(parsed.hour) !== b) {
                    setScheduledTime(defaultTimeForBlock(b));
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
              <label className={labelCls}>Scheduled Time</label>
              <input
                type="time"
                value={scheduledTime}
                onChange={(e) => {
                  const val = e.target.value;
                  setScheduledTime(val);
                  const parsed = parseTimeHHMM(val);
                  if (parsed) setTimeBlock(timeBlockFromHour(parsed.hour));
                }}
                className={`${inputCls} font-mono-tabular`}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className={inputCls}
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
                <option value="Urgent">Urgent</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
                className={inputCls}
              >
                <option value="Not Started">Not Started</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className={labelCls}>Category</label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Due Date</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Recurring</label>
              <select
                value={recurring}
                onChange={(e) => setRecurring(e.target.value as RecurrenceType)}
                className={inputCls}
              >
                <option value="None">None</option>
                <option value="Daily">Daily</option>
                <option value="Weekly">Weekly</option>
              </select>
            </div>
          </div>
          <div>
            <label className={labelCls}>Notes</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full p-3 text-sm rounded-xl bg-white/70 dark:bg-white/6 border border-slate-200 dark:border-white/14 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#159D91]/40 dark:focus:ring-[#36D6C4]/40"
            />
          </div>
          {formError && <p className="text-xs text-red-500 font-medium">{formError}</p>}
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-sm font-medium rounded-xl border border-slate-200 dark:border-white/14 text-slate-700 dark:text-slate-200"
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

      <ConfirmDialog
        open={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        onConfirm={() => confirmDelete && deleteTask(confirmDelete.id)}
        title="Delete Task"
        message={`Are you sure you want to remove "${confirmDelete?.title}"? This action cannot be undone.`}
      />
    </div>
  );
};
