import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  ArrowRight,
  CalendarPlus,
  Trash2,
  RotateCcw,
} from 'lucide-react';
import { Modal } from './Modal';
import { COLOR_PALETTE, IconPicker, LucideDynamicIcon } from './IconPicker';
import {
  RecurrenceType,
  Task,
  TaskPriority,
  TaskStatus,
  TimeBlock,
} from '../types/models';
import { defaultTimeForBlock, timeBlockFromHour, parseTimeHHMM } from '../utils/spreadsheetUtils';
import { offsetISO } from '../utils/dateUtils';

interface SpreadsheetTaskModalProps {
  open: boolean;
  onClose: () => void;
  editingTask: Task | null;
  defaultDate: string;
  defaultTime: string;
  defaultBlock: TimeBlock;
  todayIso: string;
  timezone?: string;
  categories: string[];
  onSave: (payload: Omit<Task, 'id' | 'createdAt'>, existingId?: string) => void;
  onDelete?: (id: string) => void;
  onDuplicate?: (task: Task) => void;
}

export const SpreadsheetTaskModal: React.FC<SpreadsheetTaskModalProps> = ({
  open,
  onClose,
  editingTask,
  defaultDate,
  defaultTime,
  defaultBlock,
  todayIso,
  timezone,
  categories,
  onSave,
  onDelete,
  onDuplicate,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('Medium');
  const [status, setStatus] = useState<TaskStatus>('Not Started');
  const [category, setCategory] = useState('Personal');
  const [dueDate, setDueDate] = useState(defaultDate);
  const [timeBlock, setTimeBlock] = useState<TimeBlock>(defaultBlock);
  const [scheduledTime, setScheduledTime] = useState(defaultTime);
  const [recurring, setRecurring] = useState<RecurrenceType>('None');
  const [isMyDay, setIsMyDay] = useState(defaultDate === todayIso);
  const [icon, setIcon] = useState('ListTodo');
  const [color, setColor] = useState(COLOR_PALETTE[0]);
  const [showIconPicker, setShowIconPicker] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setShowIconPicker(false);
    if (editingTask) {
      setTitle(editingTask.title);
      setDescription(editingTask.description || '');
      setNotes(editingTask.notes || '');
      setPriority(editingTask.priority);
      setStatus(editingTask.status);
      setCategory(editingTask.category || 'Personal');
      setDueDate(editingTask.dueDate || defaultDate);
      setTimeBlock(editingTask.timeBlock || defaultBlock);
      setScheduledTime(editingTask.scheduledTime || defaultTimeForBlock(editingTask.timeBlock));
      setRecurring(editingTask.recurring || 'None');
      setIsMyDay(Boolean(editingTask.isMyDay));
      setIcon(editingTask.icon || 'ListTodo');
      setColor(editingTask.color || COLOR_PALETTE[0]);
    } else {
      setTitle('');
      setDescription('');
      setNotes('');
      setPriority('Medium');
      setStatus('Not Started');
      setCategory(categories[0] || 'Personal');
      setDueDate(defaultDate);
      setTimeBlock(defaultBlock);
      setScheduledTime(defaultTime || defaultTimeForBlock(defaultBlock));
      setRecurring('None');
      setIsMyDay(defaultDate === todayIso);
      setIcon('ListTodo');
      setColor(COLOR_PALETTE[0]);
    }
  }, [open, editingTask, defaultDate, defaultTime, defaultBlock, todayIso, categories]);

  const handleTimeChange = (val: string) => {
    setScheduledTime(val);
    const parsed = parseTimeHHMM(val);
    if (parsed) {
      setTimeBlock(timeBlockFromHour(parsed.hour));
    }
  };

  const handleBlockChange = (block: TimeBlock) => {
    setTimeBlock(block);
    if (!scheduledTime) {
      setScheduledTime(defaultTimeForBlock(block));
    } else {
      const parsed = parseTimeHHMM(scheduledTime);
      if (!parsed || timeBlockFromHour(parsed.hour) !== block) {
        setScheduledTime(defaultTimeForBlock(block));
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Task name is required.');
      return;
    }
    const finalDate = dueDate || todayIso;
    const finalCompletedAt =
      status === 'Completed'
        ? editingTask?.completedAt || new Date().toISOString()
        : '';
    onSave(
      {
        title: title.trim(),
        description: description.trim(),
        notes: notes.trim(),
        priority,
        status,
        category: category.trim() || 'Personal',
        icon,
        color,
        dueDate: finalDate,
        timeBlock,
        scheduledTime,
        recurring,
        goalId: editingTask?.goalId,
        isMyDay: finalDate === todayIso ? true : isMyDay,
        completedAt: finalCompletedAt,
      },
      editingTask?.id
    );
    onClose();
  };

  const handleQuickShift = (days: number) => {
    const base = dueDate || todayIso;
    const nextDate = offsetISO(days, new Date(`${base}T00:00:00`), timezone);
    setDueDate(nextDate);
    if (nextDate === todayIso) setIsMyDay(true);
  };

  const inputCls =
    'w-full h-10 px-3 text-sm rounded-xl bg-white dark:bg-[#101827] border border-slate-200 dark:border-white/14 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#159D91]/40 dark:focus:ring-[#36D6C4]/40';
  const labelCls = 'block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5';

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingTask ? 'Edit Scheduled Task' : 'Schedule Task'}
      subtitle="Changes sync instantly with My Day, Tasks & Goals, and your cloud workspace."
      maxWidth="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {editingTask && (
          <div className="flex flex-wrap items-center gap-2 pb-3 border-b border-slate-200/70 dark:border-white/10">
            <button
              type="button"
              onClick={() =>
                setStatus((prev) => (prev === 'Completed' ? 'Not Started' : 'Completed'))
              }
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                status === 'Completed'
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-800 dark:text-emerald-200'
                  : 'bg-white dark:bg-[#101827] border-slate-200 dark:border-white/14 text-slate-700 dark:text-slate-200 hover:bg-emerald-500/10'
              }`}
            >
              {status === 'Completed' ? (
                <>
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reopen Task
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  Mark Finished
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleQuickShift(1)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-[#101827] border border-slate-200 dark:border-white/14 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors whitespace-nowrap"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              +1 Day
            </button>

            <button
              type="button"
              onClick={() => handleQuickShift(7)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-[#101827] border border-slate-200 dark:border-white/14 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors whitespace-nowrap"
            >
              <CalendarPlus className="w-3.5 h-3.5" />
              Next Week
            </button>

            {onDuplicate && (
              <button
                type="button"
                onClick={() => {
                  onDuplicate(editingTask);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-[#101827] border border-slate-200 dark:border-white/14 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors whitespace-nowrap"
              >
                <Copy className="w-3.5 h-3.5" />
                Duplicate
              </button>
            )}
          </div>
        )}

        <div>
          <label className={labelCls}>Task Name</label>
          <input
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setError('');
            }}
            placeholder="e.g. Solve 5 LeetCode medium problems"
            autoFocus
            className={inputCls}
          />
          {error && <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{error}</p>}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className={labelCls}>Date</label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Scheduled Time</label>
            <input
              type="time"
              value={scheduledTime}
              onChange={(e) => handleTimeChange(e.target.value)}
              className={`${inputCls} font-mono-tabular`}
            />
          </div>
          <div>
            <label className={labelCls}>Time Block</label>
            <select
              value={timeBlock}
              onChange={(e) => handleBlockChange(e.target.value as TimeBlock)}
              className={inputCls}
            >
              <option value="Morning">Morning</option>
              <option value="Afternoon">Afternoon</option>
              <option value="Evening">Evening</option>
              <option value="Night">Night</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className={labelCls}>Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as TaskStatus)}
              className={inputCls}
            >
              <option value="Not Started">Not Started (Scheduled / Red if overdue)</option>
              <option value="In Progress">In Progress</option>
              <option value="Completed">Completed (Green)</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </div>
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
            <label className={labelCls}>Category</label>
            <input
              type="text"
              list="spreadsheet-task-categories"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Academic, Fitness..."
              className={inputCls}
            />
            <datalist id="spreadsheet-task-categories">
              {categories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Recurrence</label>
            <select
              value={recurring}
              onChange={(e) => setRecurring(e.target.value as RecurrenceType)}
              className={inputCls}
            >
              <option value="None">One-time</option>
              <option value="Daily">Daily</option>
              <option value="Weekly">Weekly</option>
            </select>
          </div>
          <div className="flex items-end pb-1">
            <label className="inline-flex items-center gap-2.5 cursor-pointer text-xs font-medium text-slate-700 dark:text-slate-200 select-none">
              <input
                type="checkbox"
                checked={isMyDay || dueDate === todayIso}
                onChange={(e) => setIsMyDay(e.target.checked)}
                disabled={dueDate === todayIso}
                className="w-4 h-4 rounded accent-[#159D91]"
              />
              <span>Pin to My Day</span>
            </label>
          </div>
        </div>

        <div>
          <label className={labelCls}>Description</label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short summary (optional)"
            className={inputCls}
          />
        </div>

        <div>
          <label className={labelCls}>Notes</label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            placeholder="Checklist items, links, or session notes..."
            className="w-full p-3 text-sm rounded-xl bg-white dark:bg-[#101827] border border-slate-200 dark:border-white/14 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#159D91]/40 dark:focus:ring-[#36D6C4]/40 resize-none"
          />
        </div>

        <div>
          <button
            type="button"
            onClick={() => setShowIconPicker((v) => !v)}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/14 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/8"
          >
            <span
              className="w-5 h-5 rounded-md flex items-center justify-center text-white"
              style={{ backgroundColor: color }}
            >
              <LucideDynamicIcon name={icon} className="w-3 h-3" />
            </span>
            <span>{showIconPicker ? 'Hide icon & color' : 'Customize icon & color'}</span>
          </button>
          {showIconPicker && (
            <div className="mt-3 p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/4">
              <IconPicker
                selectedIcon={icon}
                selectedColor={color}
                onSelectIcon={setIcon}
                onSelectColor={setColor}
              />
            </div>
          )}
        </div>

        <div className="pt-4 border-t border-slate-200/70 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div>
            {editingTask && onDelete && (
              <button
                type="button"
                onClick={() => {
                  onDelete(editingTask.id);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Task
              </button>
            )}
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium rounded-xl border border-slate-200 dark:border-white/14 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-sm font-semibold rounded-xl bg-[#159D91] dark:bg-[#36D6C4] text-white dark:text-[#080D18] hover:opacity-90 transition-opacity whitespace-nowrap"
            >
              {editingTask ? 'Save Changes' : 'Add to Sheet'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
};
