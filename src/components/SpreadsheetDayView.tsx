import React, { useMemo, useState } from 'react';
import {
  Check,
  Clock,
  AlertCircle,
  Ban,
  Plus,
  Pencil,
  Copy,
  Trash2,
  Repeat,
  Sunrise,
  Sun,
  Sunset,
  Moon,
} from 'lucide-react';
import { GlassCard } from './GlassCard';
import { Habit, Task, TaskPriority, TimeBlock } from '../types/models';
import {
  SpreadsheetCellState,
  defaultTimeForBlock,
  getHabitCellState,
  getSpreadsheetCellState,
  getTaskHourSlot,
  parseTimeHHMM,
  timeBlockFromHour,
} from '../utils/spreadsheetUtils';
import { formatShortDate, getDayLabel } from '../utils/dateUtils';

interface SpreadsheetDayViewProps {
  dateIso: string;
  todayIso: string;
  nowMinutes: number;
  tasks: Task[];
  habits: Habit[];
  showHabits: boolean;
  isHabitCompleted: (habitId: string, dateIso: string) => boolean;
  categories: string[];
  onToggleTask: (taskId: string) => void;
  onUpdateTask: (id: string, patch: Partial<Task>) => void;
  onAddTask: (payload: Omit<Task, 'id' | 'createdAt'>) => void;
  onEditTask: (task: Task) => void;
  onDuplicateTask: (task: Task) => void;
  onDeleteTask: (task: Task) => void;
  onToggleHabit: (habitId: string, dateIso: string) => void;
}

const BLOCK_ICON: Record<TimeBlock, React.ComponentType<{ className?: string }>> = {
  Morning: Sunrise,
  Afternoon: Sun,
  Evening: Sunset,
  Night: Moon,
};

const ROW_BADGE_STYLES: Record<
  SpreadsheetCellState,
  { rowTint: string; badge: string; label: string }
> = {
  finished: {
    rowTint: 'bg-emerald-500/[0.06] dark:bg-emerald-500/[0.10] hover:bg-emerald-500/[0.11] dark:hover:bg-emerald-500/[0.15]',
    badge: 'bg-emerald-500/16 dark:bg-emerald-500/24 text-emerald-900 dark:text-emerald-200 border-emerald-600/35 dark:border-emerald-400/40',
    label: 'Finished',
  },
  unfinished: {
    rowTint: 'bg-rose-500/[0.07] dark:bg-rose-500/[0.11] hover:bg-rose-500/[0.12] dark:hover:bg-rose-500/[0.16]',
    badge: 'bg-rose-500/16 dark:bg-rose-500/24 text-rose-900 dark:text-rose-200 border-rose-600/35 dark:border-rose-400/45',
    label: 'Unfinished',
  },
  scheduled: {
    rowTint: 'bg-amber-400/[0.08] dark:bg-amber-400/[0.09] hover:bg-amber-400/[0.14] dark:hover:bg-amber-400/[0.14]',
    badge: 'bg-amber-400/26 dark:bg-amber-400/22 text-amber-950 dark:text-amber-100 border-amber-600/35 dark:border-amber-400/40',
    label: 'Scheduled',
  },
  cancelled: {
    rowTint: 'bg-slate-100/60 dark:bg-white/[0.02]',
    badge: 'bg-slate-200/80 dark:bg-white/10 text-slate-600 dark:text-slate-400 border-slate-300 dark:border-white/14',
    label: 'Cancelled',
  },
};

function StateGlyph({ state }: { state: SpreadsheetCellState }) {
  if (state === 'finished') return <Check className="w-3.5 h-3.5" strokeWidth={2.5} />;
  if (state === 'unfinished') return <AlertCircle className="w-3.5 h-3.5" />;
  if (state === 'cancelled') return <Ban className="w-3.5 h-3.5" />;
  return <Clock className="w-3.5 h-3.5" />;
}

export const SpreadsheetDayView: React.FC<SpreadsheetDayViewProps> = ({
  dateIso,
  todayIso,
  nowMinutes,
  tasks,
  habits,
  showHabits,
  isHabitCompleted,
  categories,
  onToggleTask,
  onUpdateTask,
  onAddTask,
  onEditTask,
  onDuplicateTask,
  onDeleteTask,
  onToggleHabit,
}) => {
  const [newTitle, setNewTitle] = useState('');
  const [newTime, setNewTime] = useState('09:00');
  const [newPriority, setNewPriority] = useState<TaskPriority>('Medium');
  const [newCategory, setNewCategory] = useState(categories[0] || 'Personal');

  const sortedTasks = useMemo(() => {
    return [...tasks].sort((a, b) => {
      const ta = a.scheduledTime || defaultTimeForBlock(a.timeBlock);
      const tb = b.scheduledTime || defaultTimeForBlock(b.timeBlock);
      if (ta !== tb) return ta.localeCompare(tb);
      return getTaskHourSlot(a) - getTaskHourSlot(b);
    });
  }, [tasks]);

  const sortedHabits = useMemo(() => {
    if (!showHabits) return [];
    return [...habits].sort((a, b) => (a.reminderTime || '07:00').localeCompare(b.reminderTime || '07:00'));
  }, [showHabits, habits]);

  const handleQuickCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title) return;
    const parsed = parseTimeHHMM(newTime);
    const block: TimeBlock = parsed ? timeBlockFromHour(parsed.hour) : 'Morning';
    onAddTask({
      title,
      description: '',
      notes: '',
      priority: newPriority,
      status: 'Not Started',
      category: newCategory.trim() || 'Personal',
      icon: 'ListTodo',
      color: '#36D6C4',
      dueDate: dateIso,
      timeBlock: block,
      scheduledTime: newTime || defaultTimeForBlock(block),
      recurring: 'None',
      isMyDay: dateIso === todayIso,
    });
    setNewTitle('');
  };

  return (
    <GlassCard padding="none" className="overflow-hidden spreadsheet-print-card">
      <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200/80 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 bg-gradient-to-r from-[#159D91]/[0.07] via-transparent to-[#527FD1]/[0.06] dark:from-[#36D6C4]/[0.10] dark:via-transparent dark:to-[#75A7FF]/[0.08]">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span>
              {getDayLabel(dateIso)}, {formatShortDate(dateIso)}
            </span>
            {dateIso === todayIso && (
              <span className="text-xs font-semibold text-[#0F766E] dark:text-[#36D6C4]">
                · Today
              </span>
            )}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Edit any task timing inline — changes replicate live across weekly spreadsheet, My Day, and cloud storage.
          </p>
        </div>
        <span className="text-xs font-mono-tabular font-semibold text-slate-600 dark:text-slate-300">
          {sortedTasks.length} task{sortedTasks.length === 1 ? '' : 's'}
        </span>
      </div>

      {/* Quick Inline Add Row with Custom Time Picker */}
      <form
        onSubmit={handleQuickCreate}
        className="no-print px-4 sm:px-5 py-3 border-b border-slate-200/80 dark:border-white/10 bg-slate-50/80 dark:bg-white/[0.025] grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center"
      >
        <div className="sm:col-span-2">
          <input
            type="time"
            value={newTime}
            onChange={(e) => setNewTime(e.target.value)}
            aria-label="Custom task time"
            className="w-full h-9 px-2.5 text-xs font-mono-tabular font-medium rounded-xl bg-white dark:bg-[#101827] border border-slate-200 dark:border-white/14 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#159D91]/40"
          />
        </div>
        <div className="sm:col-span-4">
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Add a task for this day..."
            className="w-full h-9 px-3 text-xs rounded-xl bg-white dark:bg-[#101827] border border-slate-200 dark:border-white/14 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#159D91]/40"
          />
        </div>
        <div className="sm:col-span-2">
          <input
            type="text"
            list="day-sheet-categories"
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            placeholder="Category"
            className="w-full h-9 px-2.5 text-xs rounded-xl bg-white dark:bg-[#101827] border border-slate-200 dark:border-white/14 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#159D91]/40"
          />
          <datalist id="day-sheet-categories">
            {categories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </div>
        <div className="sm:col-span-2">
          <select
            value={newPriority}
            onChange={(e) => setNewPriority(e.target.value as TaskPriority)}
            aria-label="Priority"
            className="w-full h-9 px-2.5 text-xs font-medium rounded-xl bg-white dark:bg-[#101827] border border-slate-200 dark:border-white/14 text-slate-900 dark:text-slate-100"
          >
            <option value="Low">Low</option>
            <option value="Medium">Medium</option>
            <option value="High">High</option>
            <option value="Urgent">Urgent</option>
          </select>
        </div>
        <div className="sm:col-span-2">
          <button
            type="submit"
            className="w-full h-9 px-3 rounded-xl bg-[#159D91] dark:bg-[#36D6C4] text-white dark:text-[#080D18] text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:opacity-90 active:scale-[0.98] transition-all whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Row
          </button>
        </div>
      </form>

      {/* Single Day Spreadsheet Table */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] border-separate border-spacing-0">
          <thead>
            <tr className="bg-slate-100/90 dark:bg-[#0D1526]/95 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              <th className="px-4 py-2.5 text-left border-b border-r border-slate-200/80 dark:border-white/10 w-[128px]">
                Timing
              </th>
              <th className="px-3 py-2.5 text-left border-b border-r border-slate-200/80 dark:border-white/10 w-[120px]">
                Time Block
              </th>
              <th className="px-4 py-2.5 text-left border-b border-r border-slate-200/80 dark:border-white/10">
                Task Name
              </th>
              <th className="px-3 py-2.5 text-left border-b border-r border-slate-200/80 dark:border-white/10 w-[132px]">
                Status
              </th>
              <th className="px-3 py-2.5 text-left border-b border-r border-slate-200/80 dark:border-white/10 w-[96px]">
                Priority
              </th>
              <th className="px-3 py-2.5 text-left border-b border-r border-slate-200/80 dark:border-white/10 w-[124px]">
                Category
              </th>
              <th className="no-print px-3 py-2.5 text-right border-b border-slate-200/80 dark:border-white/10 w-[112px]">
                Actions
              </th>
            </tr>
          </thead>

          <tbody>
            {sortedTasks.length === 0 && sortedHabits.length === 0 ? (
              <tr>
                <td
                  colSpan={7}
                  className="px-6 py-12 text-center text-sm text-slate-500 dark:text-slate-400"
                >
                  No tasks scheduled for {formatShortDate(dateIso)}. Use the quick-add row above with your custom time to build your day sheet.
                </td>
              </tr>
            ) : (
              sortedTasks.map((task) => {
                const cs = getSpreadsheetCellState(task, todayIso, nowMinutes);
                const styles = ROW_BADGE_STYLES[cs];
                const BlockIcon = BLOCK_ICON[task.timeBlock];
                return (
                  <tr
                    key={task.id}
                    className={`transition-colors duration-150 ${styles.rowTint}`}
                  >
                    <td className="px-3 py-2 border-b border-r border-slate-200/70 dark:border-white/[0.08]">
                      <input
                        type="time"
                        value={task.scheduledTime || defaultTimeForBlock(task.timeBlock)}
                        onChange={(e) => {
                          const val = e.target.value;
                          const parsed = parseTimeHHMM(val);
                          onUpdateTask(task.id, {
                            scheduledTime: val,
                            timeBlock: parsed ? timeBlockFromHour(parsed.hour) : task.timeBlock,
                          });
                        }}
                        aria-label={`Change timing for ${task.title}`}
                        className="w-full h-8 px-2 text-xs font-mono-tabular font-semibold rounded-lg bg-white/80 dark:bg-[#0B1221]/80 border border-slate-200/90 dark:border-white/12 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#159D91]/40"
                      />
                    </td>

                    <td className="px-3 py-2 border-b border-r border-slate-200/70 dark:border-white/[0.08]">
                      <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200">
                        <BlockIcon className="w-3.5 h-3.5 text-[#159D91] dark:text-[#36D6C4] shrink-0" />
                        <span>{task.timeBlock}</span>
                      </div>
                    </td>

                    <td className="px-4 py-2 border-b border-r border-slate-200/70 dark:border-white/[0.08]">
                      <button
                        type="button"
                        onClick={() => onEditTask(task)}
                        className="text-left group focus:outline-none w-full"
                      >
                        <p
                          className={`text-sm font-semibold text-slate-900 dark:text-white group-hover:text-[#0F766E] dark:group-hover:text-[#36D6C4] transition-colors ${
                            cs === 'finished' || cs === 'cancelled'
                              ? 'line-through opacity-75'
                              : ''
                          }`}
                        >
                          {task.title}
                        </p>
                        {(task.description || task.notes) && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-md">
                            {task.description || task.notes}
                          </p>
                        )}
                      </button>
                    </td>

                    <td className="px-3 py-2 border-b border-r border-slate-200/70 dark:border-white/[0.08]">
                      <button
                        type="button"
                        onClick={() => onToggleTask(task.id)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold transition-all duration-150 active:scale-95 whitespace-nowrap ${styles.badge}`}
                      >
                        <StateGlyph state={cs} />
                        <span>{styles.label}</span>
                      </button>
                    </td>

                    <td className="px-3 py-2 border-b border-r border-slate-200/70 dark:border-white/[0.08] text-xs font-medium text-slate-700 dark:text-slate-200">
                      {task.priority}
                    </td>

                    <td className="px-3 py-2 border-b border-r border-slate-200/70 dark:border-white/[0.08] text-xs text-slate-600 dark:text-slate-300 truncate">
                      {task.category}
                    </td>

                    <td className="no-print px-3 py-2 border-b border-slate-200/70 dark:border-white/[0.08]">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => onEditTask(task)}
                          aria-label={`Edit ${task.title}`}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-white/10 transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDuplicateTask(task)}
                          aria-label={`Duplicate ${task.title}`}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-white/10 transition-colors"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTask(task)}
                          aria-label={`Delete ${task.title}`}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}

            {/* Optional ABINOV BUILDS Habit Rows */}
            {sortedHabits.map((h) => {
              const done = isHabitCompleted(h.id, dateIso);
              const cs = getHabitCellState(done, dateIso, todayIso, h.reminderTime, nowMinutes);
              const styles = ROW_BADGE_STYLES[cs];
              return (
                <tr
                  key={`habit-day-${h.id}`}
                  className={`transition-colors duration-150 ${styles.rowTint}`}
                >
                  <td className="px-4 py-2 border-b border-r border-slate-200/70 dark:border-white/[0.08] font-mono-tabular text-xs text-slate-600 dark:text-slate-300">
                    {h.reminderTime || '07:00'}
                  </td>
                  <td className="px-3 py-2 border-b border-r border-slate-200/70 dark:border-white/[0.08] text-xs text-slate-600 dark:text-slate-300">
                    <span className="inline-flex items-center gap-1.5">
                      <Repeat className="w-3 h-3 text-[#159D91] dark:text-[#36D6C4]" />
                      Habit
                    </span>
                  </td>
                  <td className="px-4 py-2 border-b border-r border-slate-200/70 dark:border-white/[0.08] text-sm font-medium text-slate-900 dark:text-white">
                    {h.title}
                  </td>
                  <td className="px-3 py-2 border-b border-r border-slate-200/70 dark:border-white/[0.08]">
                    <button
                      type="button"
                      onClick={() => onToggleHabit(h.id, dateIso)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-dashed text-xs font-semibold transition-all duration-150 active:scale-95 whitespace-nowrap ${styles.badge}`}
                    >
                      <StateGlyph state={cs} />
                      <span>{styles.label}</span>
                    </button>
                  </td>
                  <td className="px-3 py-2 border-b border-r border-slate-200/70 dark:border-white/[0.08] text-xs text-slate-500 dark:text-slate-400">
                    Daily
                  </td>
                  <td className="px-3 py-2 border-b border-r border-slate-200/70 dark:border-white/[0.08] text-xs text-slate-500 dark:text-slate-400">
                    {h.category}
                  </td>
                  <td className="no-print px-3 py-2 border-b border-slate-200/70 dark:border-white/[0.08] text-right text-[11px] text-slate-400">
                    ABINOV BUILDS
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </GlassCard>
  );
};
