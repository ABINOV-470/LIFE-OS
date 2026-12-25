import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
  Download,
  Printer,
  CopyPlus,
  CalendarSync,
  Check,
  Clock,
  AlertCircle,
  X,
  Repeat,
  GripVertical,
  Sunrise,
  Sun,
  Sunset,
  Moon,
  LayoutGrid,
  Rows3,
  Ban,
  CalendarDays,
  CalendarRange,
} from 'lucide-react';
import { useLifeOS } from '../context/LifeOSContext';
import { GlassCard } from '../components/GlassCard';
import { ConfirmDialog } from '../components/Modal';
import { SpreadsheetTaskModal } from '../components/SpreadsheetTaskModal';
import { SpreadsheetDayView } from '../components/SpreadsheetDayView';
import { SpreadsheetCharts } from '../components/SpreadsheetCharts';
import { Habit, Task, TimeBlock } from '../types/models';
import {
  formatReadableDate,
  formatShortDate,
  getDayLabel,
  offsetISO,
  todayISO,
} from '../utils/dateUtils';
import {
  SPREADSHEET_HOURS,
  TIME_BLOCK_META,
  SpreadsheetCellState,
  SpreadsheetDensity,
  SpreadsheetViewMode,
  buildWeeklySpreadsheetCSV,
  defaultTimeForBlock,
  formatWeekRangeLabel,
  getHabitCellState,
  getNowClockMinutes,
  getSpreadsheetCellState,
  getTaskHourSlot,
  getWeekDatesISO,
  parseTimeHHMM,
  timeBlockFromHour,
} from '../utils/spreadsheetUtils';

const DEFAULT_CATEGORIES = [
  'Academic',
  'Personal',
  'Fitness',
  'Finance',
  'Career',
  'Learning',
  'Health',
];

const BLOCK_ICONS: Record<TimeBlock, React.ComponentType<{ className?: string }>> = {
  Morning: Sunrise,
  Afternoon: Sun,
  Evening: Sunset,
  Night: Moon,
};

// Elevated jewel-toned semantic color system with strong WCAG AA contrast
const STATE_STYLES: Record<
  SpreadsheetCellState,
  { card: string; iconBtn: string; label: string }
> = {
  finished: {
    card: 'bg-gradient-to-br from-emerald-500/18 to-emerald-600/10 dark:from-emerald-500/24 dark:to-teal-500/12 border-emerald-600/35 dark:border-emerald-400/45 text-emerald-950 dark:text-emerald-50 shadow-[0_1px_4px_rgba(16,185,129,0.12)] hover:shadow-[0_4px_12px_rgba(16,185,129,0.2)] hover:-translate-y-[1px]',
    iconBtn: 'text-emerald-700 dark:text-emerald-300 hover:bg-emerald-600/20 dark:hover:bg-emerald-400/25',
    label: 'Finished',
  },
  unfinished: {
    card: 'bg-gradient-to-br from-rose-500/18 to-red-600/10 dark:from-rose-500/26 dark:to-red-500/14 border-rose-600/35 dark:border-rose-400/45 text-rose-950 dark:text-rose-50 shadow-[0_1px_4px_rgba(244,63,94,0.12)] hover:shadow-[0_4px_12px_rgba(244,63,94,0.22)] hover:-translate-y-[1px]',
    iconBtn: 'text-rose-700 dark:text-rose-300 hover:bg-rose-600/20 dark:hover:bg-rose-400/25',
    label: 'Unfinished',
  },
  scheduled: {
    card: 'bg-gradient-to-br from-amber-400/28 to-yellow-500/14 dark:from-amber-400/22 dark:to-yellow-500/12 border-amber-600/35 dark:border-amber-400/45 text-amber-950 dark:text-amber-50 shadow-[0_1px_4px_rgba(245,158,11,0.14)] hover:shadow-[0_4px_12px_rgba(245,158,11,0.24)] hover:-translate-y-[1px]',
    iconBtn: 'text-amber-800 dark:text-amber-300 hover:bg-amber-600/20 dark:hover:bg-amber-400/25',
    label: 'Scheduled',
  },
  cancelled: {
    card: 'bg-slate-200/70 dark:bg-white/6 border-slate-300/80 dark:border-white/14 text-slate-500 dark:text-slate-400 line-through',
    iconBtn: 'text-slate-500 dark:text-slate-400',
    label: 'Cancelled',
  },
};

function StateIcon({
  state,
  className = 'w-3.5 h-3.5',
}: {
  state: SpreadsheetCellState;
  className?: string;
}) {
  if (state === 'finished') return <Check className={className} strokeWidth={2.5} />;
  if (state === 'unfinished') return <AlertCircle className={className} />;
  if (state === 'cancelled') return <Ban className={className} />;
  return <Clock className={className} />;
}

export const SpreadsheetPage: React.FC = () => {
  const {
    state,
    addTask,
    updateTask,
    deleteTask,
    toggleTaskComplete,
    toggleHabitLog,
    notify,
  } = useLifeOS();

  const tz = state.user.timezone || undefined;
  const weekStart = state.user.weekStart || 'monday';
  const isDark = state.user.theme === 'dark';
  const today = todayISO(tz);

  const [nowMinutes, setNowMinutes] = useState(() => getNowClockMinutes(tz));
  useEffect(() => {
    setNowMinutes(getNowClockMinutes(tz));
    const id = window.setInterval(() => setNowMinutes(getNowClockMinutes(tz)), 60000);
    return () => window.clearInterval(id);
  }, [tz]);

  // Scope: 'week' | 'day' (works on BOTH desktop and mobile!)
  const [scope, setScope] = useState<'week' | 'day'>('week');
  const [anchorDate, setAnchorDate] = useState(today);
  const [viewMode, setViewMode] = useState<SpreadsheetViewMode>('hourly');
  const [density, setDensity] = useState<SpreadsheetDensity>('comfortable');
  const [showHabits, setShowHabits] = useState(false);
  const [mobileMode, setMobileMode] = useState<'day' | 'matrix'>('day');

  // Filters
  const [search, setSearch] = useState('');
  const [stateFilter, setStateFilter] = useState<'all' | 'finished' | 'unfinished' | 'scheduled'>('all');
  const [priorityFilter, setPriorityFilter] = useState<string>('All');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');

  // Inline Quick-Add (with custom time!) & Keyboard Cell Navigation
  const [selectedCell, setSelectedCell] = useState<{ date: string; rowKey: string } | null>(null);
  const [inlineCell, setInlineCell] = useState<{ date: string; rowKey: string } | null>(null);
  const [inlineText, setInlineText] = useState('');
  const [inlineTime, setInlineTime] = useState('09:00');
  const inlineInputRef = useRef<HTMLInputElement>(null);
  const inlineBoxRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const committingInlineRef = useRef(false);

  // Drag & Drop state
  const [draggingTaskId, setDraggingTaskId] = useState<string | null>(null);
  const [dragOverCell, setDragOverCell] = useState<string | null>(null);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [modalDefaultDate, setModalDefaultDate] = useState(today);
  const [modalDefaultTime, setModalDefaultTime] = useState('09:00');
  const [modalDefaultBlock, setModalDefaultBlock] = useState<TimeBlock>('Morning');
  const [confirmDelete, setConfirmDelete] = useState<Task | null>(null);

  const weekDates = useMemo(
    () => getWeekDatesISO(anchorDate, weekStart),
    [anchorDate, weekStart]
  );

  useEffect(() => {
    if (inlineCell && inlineInputRef.current) {
      inlineInputRef.current.focus();
    }
  }, [inlineCell]);

  // '/' focuses search, Escape cancels inline editor
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;
      if (e.key === '/' && !inInput && !modalOpen) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      if (e.key === 'Escape' && inlineCell) {
        setInlineCell(null);
        setInlineText('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [inlineCell, modalOpen]);

  const categories = useMemo(() => {
    const set = new Set([...DEFAULT_CATEGORIES, ...state.tasks.map((t) => t.category).filter(Boolean)]);
    return Array.from(set).sort();
  }, [state.tasks]);

  const weekDateSet = useMemo(() => new Set(weekDates), [weekDates]);

  const weekTasksAll = useMemo(
    () => state.tasks.filter((t) => weekDateSet.has(t.dueDate)),
    [state.tasks, weekDateSet]
  );

  const dayTasksAll = useMemo(() => {
    return state.tasks.filter((t) =>
      anchorDate === today ? t.dueDate === anchorDate || t.isMyDay : t.dueDate === anchorDate
    );
  }, [state.tasks, anchorDate, today]);

  const scopedTasksAll = scope === 'day' ? dayTasksAll : weekTasksAll;

  const summary = useMemo(() => {
    let finished = 0;
    let unfinished = 0;
    let scheduled = 0;
    let totalActive = 0;
    const byDay: Record<string, { total: number; finished: number; unfinished: number; scheduled: number }> = {};
    weekDates.forEach((d) => {
      byDay[d] = { total: 0, finished: 0, unfinished: 0, scheduled: 0 };
    });

    weekTasksAll.forEach((t) => {
      const cs = getSpreadsheetCellState(t, today, nowMinutes);
      if (cs === 'cancelled') return;
      byDay[t.dueDate].total += 1;
      if (cs === 'finished') byDay[t.dueDate].finished += 1;
      else if (cs === 'unfinished') byDay[t.dueDate].unfinished += 1;
      else byDay[t.dueDate].scheduled += 1;
    });

    scopedTasksAll.forEach((t) => {
      const cs = getSpreadsheetCellState(t, today, nowMinutes);
      if (cs === 'cancelled') return;
      totalActive += 1;
      if (cs === 'finished') finished += 1;
      else if (cs === 'unfinished') unfinished += 1;
      else scheduled += 1;
    });

    let bestDayIso = '';
    let bestDayScore = -1;
    weekDates.forEach((d) => {
      const entry = byDay[d];
      if (entry.finished > bestDayScore && entry.finished > 0) {
        bestDayScore = entry.finished;
        bestDayIso = d;
      }
    });

    return {
      total: totalActive,
      finished,
      unfinished,
      scheduled,
      completionPct: totalActive > 0 ? Math.round((finished / totalActive) * 100) : 0,
      byDay,
      bestDayIso,
      bestDayScore,
    };
  }, [weekTasksAll, scopedTasksAll, weekDates, today, nowMinutes]);

  const filterPredicate = (t: Task) => {
    const q = search.trim().toLowerCase();
    const cs = getSpreadsheetCellState(t, today, nowMinutes);
    if (stateFilter !== 'all' && cs !== stateFilter) return false;
    if (priorityFilter !== 'All' && t.priority !== priorityFilter) return false;
    if (categoryFilter !== 'All' && t.category !== categoryFilter) return false;
    if (
      q &&
      !t.title.toLowerCase().includes(q) &&
      !(t.category || '').toLowerCase().includes(q) &&
      !(t.notes || '').toLowerCase().includes(q) &&
      !(t.description || '').toLowerCase().includes(q)
    ) {
      return false;
    }
    return true;
  };

  const filteredWeekTasks = useMemo(
    () => weekTasksAll.filter(filterPredicate),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [weekTasksAll, search, stateFilter, priorityFilter, categoryFilter, today, nowMinutes]
  );

  const filteredDayTasks = useMemo(
    () => dayTasksAll.filter(filterPredicate),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dayTasksAll, search, stateFilter, priorityFilter, categoryFilter, today, nowMinutes]
  );

  const rows = useMemo(() => {
    if (viewMode === 'blocks') {
      return TIME_BLOCK_META.map((b) => ({
        rowKey: b.id,
        label: b.label,
        subLabel: b.rangeLabel,
        block: b.id,
        defaultTime: b.defaultTime,
        hour: null as number | null,
        isBlockStart: true,
      }));
    }
    return SPREADSHEET_HOURS.map((h) => ({
      rowKey: h.key,
      label: h.label,
      subLabel: h.shortLabel,
      block: h.block,
      defaultTime: h.key,
      hour: h.hour,
      isBlockStart: h.isBlockStart,
    }));
  }, [viewMode]);

  const taskCellMap = useMemo(() => {
    const map = new Map<string, Task[]>();
    filteredWeekTasks.forEach((t) => {
      const rowKey =
        viewMode === 'blocks'
          ? t.timeBlock
          : `${String(getTaskHourSlot(t)).padStart(2, '0')}:00`;
      const key = `${t.dueDate}|${rowKey}`;
      const existing = map.get(key) || [];
      existing.push(t);
      map.set(key, existing);
    });
    map.forEach((arr) => {
      arr.sort((a, b) => (a.scheduledTime || '').localeCompare(b.scheduledTime || ''));
    });
    return map;
  }, [filteredWeekTasks, viewMode]);

  const habitRowMap = useMemo(() => {
    const map = new Map<string, Habit[]>();
    if (!showHabits) return map;
    const q = search.trim().toLowerCase();
    state.habits.forEach((h) => {
      if (q && !h.title.toLowerCase().includes(q) && !h.category.toLowerCase().includes(q)) return;
      const parsed = parseTimeHHMM(h.reminderTime);
      const hour = parsed ? Math.max(6, Math.min(22, parsed.hour)) : 7;
      const rowKey =
        viewMode === 'blocks'
          ? timeBlockFromHour(hour)
          : `${String(hour).padStart(2, '0')}:00`;
      const list = map.get(rowKey) || [];
      list.push(h);
      map.set(rowKey, list);
    });
    return map;
  }, [showHabits, state.habits, viewMode, search]);

  const isCurrentWeek = weekDates.includes(today);
  const currentHour = Math.floor(nowMinutes / 60);
  const currentMinuteRatio = (nowMinutes % 60) / 60;

  const shiftPeriod = (delta: number) => {
    const base = new Date(`${anchorDate}T00:00:00`);
    const days = scope === 'day' ? delta : delta * 7;
    setAnchorDate(offsetISO(days, base, tz));
    setInlineCell(null);
  };

  const openCreateModal = (date: string, rowKey: string) => {
    const matched = rows.find((r) => r.rowKey === rowKey);
    setEditingTask(null);
    setModalDefaultDate(date);
    setModalDefaultBlock(matched?.block || 'Morning');
    setModalDefaultTime(matched?.defaultTime || '09:00');
    setModalOpen(true);
  };

  const openEditModal = (task: Task) => {
    setEditingTask(task);
    setModalDefaultDate(task.dueDate);
    setModalDefaultBlock(task.timeBlock);
    setModalDefaultTime(task.scheduledTime || defaultTimeForBlock(task.timeBlock));
    setModalOpen(true);
  };

  const handleSaveTaskModal = (
    payload: Omit<Task, 'id' | 'createdAt'>,
    existingId?: string
  ) => {
    if (existingId) updateTask(existingId, payload);
    else addTask(payload);
  };

  const handleDuplicateTask = (task: Task) => {
    addTask({
      title: `${task.title} (Copy)`,
      description: task.description,
      notes: task.notes,
      priority: task.priority,
      status: 'Not Started',
      category: task.category,
      icon: task.icon,
      color: task.color,
      dueDate: task.dueDate,
      timeBlock: task.timeBlock,
      scheduledTime: task.scheduledTime,
      recurring: task.recurring,
      goalId: task.goalId,
      isMyDay: task.dueDate === today ? true : task.isMyDay,
      completedAt: '',
    });
  };

  const startInlineAdd = (date: string, rowKey: string) => {
    const matched = rows.find((r) => r.rowKey === rowKey);
    committingInlineRef.current = false;
    setSelectedCell({ date, rowKey });
    setInlineCell({ date, rowKey });
    setInlineTime(matched?.defaultTime || '09:00');
    setInlineText('');
  };

  const commitInlineAdd = () => {
    if (!inlineCell || committingInlineRef.current) return;
    committingInlineRef.current = true;
    const trimmed = inlineText.trim();
    if (!trimmed) {
      setInlineCell(null);
      setInlineText('');
      committingInlineRef.current = false;
      return;
    }
    const parsed = parseTimeHHMM(inlineTime);
    const matched = rows.find((r) => r.rowKey === inlineCell.rowKey);
    const block: TimeBlock = parsed
      ? timeBlockFromHour(parsed.hour)
      : matched?.block || 'Morning';
    addTask({
      title: trimmed,
      description: '',
      notes: '',
      priority: 'Medium',
      status: 'Not Started',
      category: 'Personal',
      icon: 'ListTodo',
      color: '#36D6C4',
      dueDate: inlineCell.date,
      timeBlock: block,
      scheduledTime: inlineTime || matched?.defaultTime || '09:00',
      recurring: 'None',
      isMyDay: inlineCell.date === today,
    });
    setInlineText('');
    setInlineCell(null);
    committingInlineRef.current = false;
  };

  const handleCellDrop = (targetDate: string, targetRowKey: string) => {
    setDragOverCell(null);
    if (!draggingTaskId) return;
    const target = state.tasks.find((t) => t.id === draggingTaskId);
    setDraggingTaskId(null);
    if (!target) return;
    const matched = rows.find((r) => r.rowKey === targetRowKey);
    if (!matched) return;
    const nextTime =
      viewMode === 'hourly'
        ? matched.defaultTime
        : target.scheduledTime &&
            timeBlockFromHour(parseTimeHHMM(target.scheduledTime)?.hour ?? 9) === matched.block
          ? target.scheduledTime
          : matched.defaultTime;
    updateTask(target.id, {
      dueDate: targetDate,
      timeBlock: matched.block,
      scheduledTime: nextTime,
      isMyDay: targetDate === today ? true : target.isMyDay,
    });
  };

  const handleRollOverUnfinished = () => {
    const overdueInWeek = weekTasksAll.filter(
      (t) => t.dueDate < today && t.status !== 'Completed' && t.status !== 'Cancelled'
    );
    if (overdueInWeek.length === 0) {
      notify('No unfinished past tasks to roll over in this week.', 'info');
      return;
    }
    overdueInWeek.forEach((t) => updateTask(t.id, { dueDate: today, isMyDay: true }));
    notify(`Moved ${overdueInWeek.length} unfinished task${overdueInWeek.length > 1 ? 's' : ''} to today.`);
  };

  const handleCopyPreviousWeek = () => {
    const prevWeekDates = weekDates.map((d) => offsetISO(-7, new Date(`${d}T00:00:00`), tz));
    const prevSet = new Set(prevWeekDates);
    const sourceTasks = state.tasks.filter(
      (t) => prevSet.has(t.dueDate) && t.status !== 'Cancelled'
    );
    if (sourceTasks.length === 0) {
      notify('No tasks found in the previous week to copy.', 'info');
      return;
    }
    let copied = 0;
    sourceTasks.forEach((t) => {
      const targetDate = offsetISO(7, new Date(`${t.dueDate}T00:00:00`), tz);
      const alreadyExists = state.tasks.some(
        (cur) =>
          cur.dueDate === targetDate &&
          cur.title.toLowerCase() === t.title.toLowerCase() &&
          (cur.scheduledTime || '') === (t.scheduledTime || '')
      );
      if (alreadyExists) return;
      addTask({
        title: t.title,
        description: t.description,
        notes: t.notes,
        priority: t.priority,
        status: 'Not Started',
        category: t.category,
        icon: t.icon,
        color: t.color,
        dueDate: targetDate,
        timeBlock: t.timeBlock,
        scheduledTime: t.scheduledTime,
        recurring: t.recurring,
        goalId: t.goalId,
        isMyDay: targetDate === today,
        completedAt: '',
      });
      copied += 1;
    });
    notify(
      copied > 0
        ? `Copied ${copied} scheduled task${copied > 1 ? 's' : ''} from last week.`
        : 'All tasks from last week are already scheduled here.',
      copied > 0 ? 'success' : 'info'
    );
  };

  const handleExportCSV = () => {
    const exportDates = scope === 'day' ? [anchorDate] : weekDates;
    const csv = buildWeeklySpreadsheetCSV(state.tasks, exportDates, today, nowMinutes);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download =
      scope === 'day'
        ? `life-os-day-${anchorDate}.csv`
        : `life-os-week-${weekDates[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    notify(`Spreadsheet exported as CSV (${scope === 'day' ? 'single day' : 'weekly'}).`);
  };

  const handleCellKeyNav = (
    e: React.KeyboardEvent,
    rowIdx: number,
    colIdx: number,
    date: string,
    rowKey: string
  ) => {
    if (inlineCell) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      startInlineAdd(date, rowKey);
      return;
    }
    let nextRow = rowIdx;
    let nextCol = colIdx;
    if (e.key === 'ArrowDown') nextRow = Math.min(rows.length - 1, rowIdx + 1);
    else if (e.key === 'ArrowUp') nextRow = Math.max(0, rowIdx - 1);
    else if (e.key === 'ArrowRight') nextCol = Math.min(weekDates.length - 1, colIdx + 1);
    else if (e.key === 'ArrowLeft') nextCol = Math.max(0, colIdx - 1);
    else return;
    e.preventDefault();
    setSelectedCell({ date: weekDates[nextCol], rowKey: rows[nextRow].rowKey });
  };

  const overduePastCount = weekTasksAll.filter(
    (t) => t.dueDate < today && t.status !== 'Completed' && t.status !== 'Cancelled'
  ).length;

  const isCellCompact = density === 'compact';

  const renderTaskChip = (task: Task, compactMode = false) => {
    const cs = getSpreadsheetCellState(task, today, nowMinutes);
    const style = STATE_STYLES[cs];
    const isDragging = draggingTaskId === task.id;
    return (
      <div
        key={task.id}
        draggable
        onDragStart={(e) => {
          setDraggingTaskId(task.id);
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', task.id);
        }}
        onDragEnd={() => {
          setDraggingTaskId(null);
          setDragOverCell(null);
        }}
        className={`group/task relative rounded-xl border transition-all duration-200 ease-out ${style.card} ${
          isDragging ? 'opacity-40 scale-[0.97]' : ''
        } ${compactMode ? 'px-1.5 py-1' : 'px-2 py-1.5'}`}
      >
        <div className="flex items-start gap-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleTaskComplete(task.id);
            }}
            aria-label={
              cs === 'finished' ? `Mark ${task.title} unfinished` : `Mark ${task.title} finished`
            }
            title={`${style.label} — click to toggle`}
            className={`mt-0.5 w-4 h-4 rounded shrink-0 flex items-center justify-center transition-all duration-150 active:scale-90 ${style.iconBtn}`}
          >
            <StateIcon state={cs} className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              openEditModal(task);
            }}
            className="min-w-0 flex-1 text-left focus:outline-none"
          >
            <p
              className={`text-xs font-semibold leading-tight break-words ${
                cs === 'finished' ? 'line-through opacity-80' : ''
              }`}
            >
              {task.title}
            </p>
            {!compactMode && (
              <p className="mt-0.5 text-[10px] opacity-75 flex items-center gap-1 truncate font-mono-tabular">
                <span>{task.scheduledTime || defaultTimeForBlock(task.timeBlock)}</span>
                <span aria-hidden="true">·</span>
                <span className="font-sans truncate">{task.category}</span>
                {task.priority === 'Urgent' || task.priority === 'High' ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-sans font-semibold">{task.priority}</span>
                  </>
                ) : null}
              </p>
            )}
          </button>

          <GripVertical className="w-3 h-3 opacity-0 group-hover/task:opacity-45 shrink-0 mt-0.5 cursor-grab active:cursor-grabbing hidden sm:block transition-opacity" />
        </div>
      </div>
    );
  };

  const renderHabitChip = (habit: Habit, dateIso: string, compactMode = false) => {
    const completed = state.habitLogs.some(
      (l) => l.habitId === habit.id && l.date === dateIso && l.completed
    );
    const cs = getHabitCellState(completed, dateIso, today, habit.reminderTime, nowMinutes);
    const style = STATE_STYLES[cs];
    return (
      <button
        key={`habit-${habit.id}-${dateIso}`}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          toggleHabitLog(habit.id, dateIso);
        }}
        title={`ABINOV BUILDS habit (${style.label}) — click to toggle`}
        className={`w-full text-left rounded-xl border border-dashed transition-all duration-150 ${style.card} ${
          compactMode ? 'px-1.5 py-0.5' : 'px-2 py-1'
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <Repeat className="w-3 h-3 shrink-0 opacity-80" />
          <span className="text-[11px] font-medium truncate">{habit.title}</span>
          {completed && <Check className="w-3 h-3 shrink-0 ml-auto" />}
        </div>
      </button>
    );
  };

  const renderActiveCellContent = (date: string, rowKey: string, compactMode = false) => {
    const cellKey = `${date}|${rowKey}`;
    const cellTasks = taskCellMap.get(cellKey) || [];
    const cellHabits = habitRowMap.get(rowKey) || [];
    const isEditingHere = inlineCell?.date === date && inlineCell?.rowKey === rowKey;

    return (
      <div className={`space-y-1.5 ${compactMode ? 'min-h-[34px]' : 'min-h-[50px]'}`}>
        {cellTasks.map((t) => renderTaskChip(t, compactMode))}
        {cellHabits.map((h) => renderHabitChip(h, date, compactMode))}

        {isEditingHere ? (
          <div
            ref={inlineBoxRef}
            className="space-y-1 p-1.5 rounded-xl bg-white dark:bg-[#0B1221] border border-[#159D91] dark:border-[#36D6C4] shadow-md"
            onClick={(e) => e.stopPropagation()}
            onBlur={(e) => {
              const nextFocus = e.relatedTarget as Node | null;
              if (inlineBoxRef.current && nextFocus && inlineBoxRef.current.contains(nextFocus)) {
                return;
              }
              commitInlineAdd();
            }}
          >
            <input
              ref={inlineInputRef}
              type="text"
              value={inlineText}
              onChange={(e) => setInlineText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  commitInlineAdd();
                } else if (e.key === 'Escape') {
                  setInlineCell(null);
                  setInlineText('');
                }
              }}
              placeholder="Task name..."
              className="w-full min-w-0 bg-transparent text-xs font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none px-1 py-0.5"
            />
            <div className="flex items-center justify-between gap-1 pt-1 border-t border-slate-200/70 dark:border-white/10">
              <input
                type="time"
                value={inlineTime}
                onChange={(e) => setInlineTime(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    commitInlineAdd();
                  }
                }}
                aria-label="Custom time"
                className="bg-slate-100 dark:bg-white/8 text-[10px] font-mono-tabular rounded px-1 py-0.5 text-slate-800 dark:text-slate-200 focus:outline-none"
              />
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={commitInlineAdd}
                className="px-1.5 py-0.5 rounded bg-[#159D91] dark:bg-[#36D6C4] text-white dark:text-[#080D18] text-[10px] font-semibold"
              >
                Save
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              startInlineAdd(date, rowKey);
            }}
            aria-label={`Add task on ${date} at ${rowKey}`}
            className="no-print w-full flex items-center justify-center gap-1 rounded-lg py-0.5 text-[10px] font-medium text-slate-400 dark:text-slate-500 opacity-0 group-hover/cell:opacity-100 focus:opacity-100 hover:bg-slate-200/70 dark:hover:bg-white/8 hover:text-slate-800 dark:hover:text-slate-100 transition-all duration-150"
          >
            <Plus className="w-3 h-3" />
            <span>Add</span>
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5 spreadsheet-page">
      {/* Elevated Header Band */}
      <GlassCard
        padding="lg"
        className="no-print bg-gradient-to-br from-[#159D91]/[0.07] via-transparent to-[#7C5CFA]/[0.05] dark:from-[#36D6C4]/[0.10] dark:via-transparent dark:to-[#75A7FF]/[0.07]"
      >
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-2">
              <span>{scope === 'day' ? 'Single-Day Task Spreadsheet' : 'Weekly Task Spreadsheet'}</span>
              <span aria-hidden="true">·</span>
              <span>Custom Timings</span>
              <span aria-hidden="true">·</span>
              <span>Live Sync with My Day & Tasks</span>
            </p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
              {scope === 'day'
                ? formatReadableDate(anchorDate)
                : formatWeekRangeLabel(weekDates)}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Day / Week Scope Switcher */}
            <div className="inline-flex p-0.5 rounded-xl bg-slate-200/80 dark:bg-white/10 border border-slate-200/80 dark:border-white/12">
              <button
                type="button"
                onClick={() => setScope('day')}
                className={`inline-flex items-center gap-1.5 px-3 h-9 text-xs font-semibold rounded-lg transition-all duration-200 whitespace-nowrap ${
                  scope === 'day'
                    ? 'bg-white dark:bg-[#101827] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <CalendarDays className="w-3.5 h-3.5" />
                Day
              </button>
              <button
                type="button"
                onClick={() => setScope('week')}
                className={`inline-flex items-center gap-1.5 px-3 h-9 text-xs font-semibold rounded-lg transition-all duration-200 whitespace-nowrap ${
                  scope === 'week'
                    ? 'bg-white dark:bg-[#101827] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <CalendarRange className="w-3.5 h-3.5" />
                Week
              </button>
            </div>

            {/* Period Navigation Stepper */}
            <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-white/14 bg-white dark:bg-[#101827] overflow-hidden">
              <button
                type="button"
                onClick={() => shiftPeriod(-1)}
                aria-label={scope === 'day' ? 'Previous day' : 'Previous week'}
                className="h-10 w-9 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setAnchorDate(today)}
                className="h-10 px-3 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-white/10 border-x border-slate-200 dark:border-white/12 transition-colors whitespace-nowrap"
              >
                {scope === 'day' ? 'Today' : 'This Week'}
              </button>
              <button
                type="button"
                onClick={() => shiftPeriod(1)}
                aria-label={scope === 'day' ? 'Next day' : 'Next week'}
                className="h-10 w-9 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <input
              type="date"
              value={anchorDate}
              onChange={(e) => {
                if (e.target.value) setAnchorDate(e.target.value);
              }}
              aria-label="Jump to date"
              className="h-10 px-3 text-xs font-medium rounded-xl bg-white dark:bg-[#101827] border border-slate-200 dark:border-white/14 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#159D91]/40"
            />

            <button
              type="button"
              onClick={() =>
                openCreateModal(
                  scope === 'day' ? anchorDate : isCurrentWeek ? today : weekDates[0],
                  '09:00'
                )
              }
              className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-[#159D91] dark:bg-[#36D6C4] text-white dark:text-[#080D18] text-xs font-semibold hover:opacity-90 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 shadow-sm"
            >
              <Plus className="w-4 h-4" />
              Add Task
            </button>
          </div>
        </div>

        {/* Summary & Interactive Color Legend Strip */}
        <div className="mt-5 pt-4 border-t border-slate-200/70 dark:border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setStateFilter('all')}
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all duration-150 whitespace-nowrap ${
                stateFilter === 'all'
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white shadow-sm'
                  : 'bg-white/80 dark:bg-white/5 border-slate-200 dark:border-white/12 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10'
              }`}
            >
              <span>All</span>
              <span className="font-mono-tabular opacity-80">{summary.total}</span>
            </button>

            <button
              type="button"
              onClick={() => setStateFilter((f) => (f === 'finished' ? 'all' : 'finished'))}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all duration-150 whitespace-nowrap ${
                stateFilter === 'finished'
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                  : 'bg-emerald-500/14 dark:bg-emerald-500/20 border-emerald-600/35 dark:border-emerald-400/40 text-emerald-900 dark:text-emerald-100 hover:bg-emerald-500/24'
              }`}
            >
              <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
              <span>Finished</span>
              <span className="font-mono-tabular">{summary.finished}</span>
            </button>

            <button
              type="button"
              onClick={() => setStateFilter((f) => (f === 'unfinished' ? 'all' : 'unfinished'))}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all duration-150 whitespace-nowrap ${
                stateFilter === 'unfinished'
                  ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                  : 'bg-rose-500/14 dark:bg-rose-500/22 border-rose-600/35 dark:border-rose-400/45 text-rose-900 dark:text-rose-100 hover:bg-rose-500/24'
              }`}
            >
              <AlertCircle className="w-3.5 h-3.5" />
              <span>Unfinished</span>
              <span className="font-mono-tabular">{summary.unfinished}</span>
            </button>

            <button
              type="button"
              onClick={() => setStateFilter((f) => (f === 'scheduled' ? 'all' : 'scheduled'))}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all duration-150 whitespace-nowrap ${
                stateFilter === 'scheduled'
                  ? 'bg-amber-500 text-slate-950 border-amber-500 shadow-sm'
                  : 'bg-amber-400/26 dark:bg-amber-400/20 border-amber-600/35 dark:border-amber-400/40 text-amber-950 dark:text-amber-100 hover:bg-amber-400/36'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Scheduled</span>
              <span className="font-mono-tabular">{summary.scheduled}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
            <div className="flex items-center gap-2.5">
              <span className="font-medium whitespace-nowrap">
                {scope === 'day' ? 'Day Progress' : 'Week Progress'}
              </span>
              <div className="w-28 h-2 rounded-full bg-slate-200 dark:bg-white/12 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-500 ease-out"
                  style={{ width: `${summary.completionPct}%` }}
                />
              </div>
              <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                {summary.completionPct}%
              </span>
            </div>

            {scope === 'week' && summary.bestDayIso && (
              <span className="hidden sm:inline whitespace-nowrap text-slate-500 dark:text-slate-400">
                Top day:{' '}
                <strong className="text-slate-800 dark:text-slate-100">
                  {getDayLabel(summary.bestDayIso)}
                </strong>{' '}
                ({summary.bestDayScore} done)
              </span>
            )}
          </div>
        </div>
      </GlassCard>

      {/* Toolbar: Search, Filters, View Controls & Utilities */}
      <div className="no-print flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks... ( / )"
              aria-label="Search spreadsheet tasks"
              className="w-full h-9 pl-9 pr-8 text-xs rounded-xl bg-white dark:bg-[#101827] border border-slate-200 dark:border-white/14 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#159D91]/40"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="h-9 px-3 text-xs font-medium rounded-xl bg-white dark:bg-[#101827] border border-slate-200 dark:border-white/14 text-slate-800 dark:text-slate-100"
          >
            <option value="All">All Categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            aria-label="Filter by priority"
            className="h-9 px-3 text-xs font-medium rounded-xl bg-white dark:bg-[#101827] border border-slate-200 dark:border-white/14 text-slate-800 dark:text-slate-100"
          >
            <option value="All">All Priorities</option>
            <option value="Urgent">Urgent</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>

          {scope === 'week' && (
            <>
              <div className="inline-flex p-0.5 rounded-xl bg-slate-200/70 dark:bg-white/8 border border-slate-200/80 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setViewMode('hourly')}
                  className={`inline-flex items-center gap-1.5 px-2.5 h-8 text-xs font-medium rounded-lg transition-all duration-150 whitespace-nowrap ${
                    viewMode === 'hourly'
                      ? 'bg-white dark:bg-[#101827] text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Rows3 className="w-3.5 h-3.5" />
                  Hourly
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('blocks')}
                  className={`inline-flex items-center gap-1.5 px-2.5 h-8 text-xs font-medium rounded-lg transition-all duration-150 whitespace-nowrap ${
                    viewMode === 'blocks'
                      ? 'bg-white dark:bg-[#101827] text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  Blocks
                </button>
              </div>

              <button
                type="button"
                onClick={() => setDensity((d) => (d === 'compact' ? 'comfortable' : 'compact'))}
                className="hidden sm:inline-flex items-center h-9 px-3 rounded-xl border border-slate-200 dark:border-white/14 bg-white dark:bg-[#101827] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors whitespace-nowrap"
              >
                {density === 'compact' ? 'Compact' : 'Comfortable'}
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setShowHabits((v) => !v)}
            className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border text-xs font-medium transition-all duration-150 whitespace-nowrap ${
              showHabits
                ? 'bg-[#159D91]/14 dark:bg-[#36D6C4]/18 border-[#159D91]/40 dark:border-[#36D6C4]/40 text-[#0F766E] dark:text-[#36D6C4]'
                : 'bg-white dark:bg-[#101827] border-slate-200 dark:border-white/14 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10'
            }`}
          >
            <Repeat className="w-3.5 h-3.5" />
            <span>{showHabits ? 'Habits Shown' : 'Show Habits'}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {overduePastCount > 0 && (
            <button
              type="button"
              onClick={handleRollOverUnfinished}
              title="Move unfinished tasks from earlier this week to today"
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-rose-500/35 bg-rose-500/12 text-rose-700 dark:text-rose-300 text-xs font-medium hover:bg-rose-500/20 transition-colors whitespace-nowrap"
            >
              <CalendarSync className="w-3.5 h-3.5" />
              Roll Over ({overduePastCount})
            </button>
          )}
          {scope === 'week' && (
            <button
              type="button"
              onClick={handleCopyPreviousWeek}
              title="Duplicate last week's schedule into this week as Scheduled tasks"
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-slate-200 dark:border-white/14 bg-white dark:bg-[#101827] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors whitespace-nowrap"
            >
              <CopyPlus className="w-3.5 h-3.5" />
              Copy Prev Week
            </button>
          )}
          <button
            type="button"
            onClick={handleExportCSV}
            aria-label="Export spreadsheet as CSV"
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-slate-200 dark:border-white/14 bg-white dark:bg-[#101827] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            aria-label="Print spreadsheet"
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-slate-200 dark:border-white/14 bg-white dark:bg-[#101827] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            Print
          </button>
        </div>
      </div>

      {/* Print-only Heading */}
      <div className="hidden print:block mb-3">
        <h1 className="text-lg font-bold text-slate-900">
          LIFE OS — {scope === 'day' ? `Daily Sheet (${formatReadableDate(anchorDate)})` : `Weekly Spreadsheet (${formatWeekRangeLabel(weekDates)})`}
        </h1>
        <p className="text-xs text-slate-600">
          Green: Finished · Red: Unfinished · Yellow: Scheduled
        </p>
      </div>

      {/* SINGLE DAY SPREADSHEET VIEW */}
      {scope === 'day' && (
        <div className="space-y-4">
          {/* Quick 7-Day Ribbon inside Single Day mode */}
          <div className="no-print grid grid-cols-7 gap-1.5">
            {weekDates.map((d) => {
              const isToday = d === today;
              const isSelected = d === anchorDate;
              const dayStat = summary.byDay[d];
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => setAnchorDate(d)}
                  className={`py-2 px-1.5 rounded-xl border text-center transition-all duration-200 ${
                    isSelected
                      ? 'bg-[#159D91] dark:bg-[#36D6C4] border-[#159D91] dark:border-[#36D6C4] text-white dark:text-[#080D18] shadow-sm'
                      : isToday
                        ? 'bg-[#159D91]/12 border-[#159D91]/35 text-[#0F766E] dark:text-[#36D6C4]'
                        : 'bg-white/75 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10'
                  }`}
                >
                  <div className="text-[10px] font-medium">{getDayLabel(d)}</div>
                  <div className="text-sm font-bold font-mono-tabular">
                    {Number(d.slice(8, 10))}
                  </div>
                  <div className="text-[10px] font-mono-tabular opacity-80">
                    {dayStat.total > 0 ? `${dayStat.finished}/${dayStat.total}` : '—'}
                  </div>
                </button>
              );
            })}
          </div>

          <SpreadsheetDayView
            dateIso={anchorDate}
            todayIso={today}
            nowMinutes={nowMinutes}
            tasks={filteredDayTasks}
            habits={state.habits}
            showHabits={showHabits}
            isHabitCompleted={(habitId, d) =>
              state.habitLogs.some((l) => l.habitId === habitId && l.date === d && l.completed)
            }
            categories={categories}
            onToggleTask={toggleTaskComplete}
            onUpdateTask={updateTask}
            onAddTask={addTask}
            onEditTask={openEditModal}
            onDuplicateTask={handleDuplicateTask}
            onDeleteTask={(task) => setConfirmDelete(task)}
            onToggleHabit={(habitId, d) => toggleHabitLog(habitId, d)}
          />
        </div>
      )}

      {/* WEEKLY SPREADSHEET VIEW */}
      {scope === 'week' && (
        <>
          {/* Mobile quick toggle between stacked Day view & Full Matrix */}
          <div className="md:hidden no-print flex items-center justify-between gap-2">
            <div className="inline-flex p-0.5 rounded-xl bg-slate-200/70 dark:bg-white/8">
              <button
                type="button"
                onClick={() => setMobileMode('day')}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap ${
                  mobileMode === 'day'
                    ? 'bg-white dark:bg-[#101827] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Single Day
              </button>
              <button
                type="button"
                onClick={() => setMobileMode('matrix')}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap ${
                  mobileMode === 'matrix'
                    ? 'bg-white dark:bg-[#101827] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                7-Day Matrix
              </button>
            </div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-tabular">
              {summary.finished}/{summary.total} done
            </span>
          </div>

          {mobileMode === 'day' && (
            <div className="md:hidden no-print space-y-3">
              <div className="grid grid-cols-7 gap-1">
                {weekDates.map((d) => {
                  const isToday = d === today;
                  const isSelected = d === anchorDate;
                  const dayStat = summary.byDay[d];
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setAnchorDate(d)}
                      className={`py-2 px-1 rounded-xl border text-center transition-colors ${
                        isSelected
                          ? 'bg-[#159D91] dark:bg-[#36D6C4] border-[#159D91] dark:border-[#36D6C4] text-white dark:text-[#080D18]'
                          : isToday
                            ? 'bg-[#159D91]/12 border-[#159D91]/35 text-[#159D91] dark:text-[#36D6C4]'
                            : 'bg-white/70 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <div className="text-[10px] font-medium">{getDayLabel(d).slice(0, 3)}</div>
                      <div className="text-sm font-bold font-mono-tabular">
                        {Number(d.slice(8, 10))}
                      </div>
                      <div className="text-[9px] font-mono-tabular opacity-80">
                        {dayStat.total > 0 ? `${dayStat.finished}/${dayStat.total}` : '—'}
                      </div>
                    </button>
                  );
                })}
              </div>

              <SpreadsheetDayView
                dateIso={anchorDate}
                todayIso={today}
                nowMinutes={nowMinutes}
                tasks={filteredDayTasks}
                habits={state.habits}
                showHabits={showHabits}
                isHabitCompleted={(habitId, d) =>
                  state.habitLogs.some((l) => l.habitId === habitId && l.date === d && l.completed)
                }
                categories={categories}
                onToggleTask={toggleTaskComplete}
                onUpdateTask={updateTask}
                onAddTask={addTask}
                onEditTask={openEditModal}
                onDuplicateTask={handleDuplicateTask}
                onDeleteTask={(task) => setConfirmDelete(task)}
                onToggleHabit={(habitId, d) => toggleHabitLog(habitId, d)}
              />
            </div>
          )}

          {/* Desktop & Full-Week Matrix */}
          <div className={`${mobileMode === 'day' ? 'hidden md:block' : 'block'}`}>
            <GlassCard padding="none" className="overflow-hidden spreadsheet-print-card">
              <div className="overflow-x-auto max-h-[calc(100vh-280px)] min-h-[420px] spreadsheet-scroll">
                <table className="w-full min-w-[980px] border-separate border-spacing-0 table-fixed">
                  <thead className="sticky top-0 z-20">
                    <tr>
                      <th className="sticky left-0 z-30 w-[98px] sm:w-[110px] px-3 py-3 text-left text-[11px] font-semibold text-slate-600 dark:text-slate-300 bg-slate-100/95 dark:bg-[#0D1526]/95 backdrop-blur-md border-b border-r border-slate-200 dark:border-white/12">
                        Time
                      </th>
                      {weekDates.map((d) => {
                        const isToday = d === today;
                        const stat = summary.byDay[d];
                        const pct = stat.total > 0 ? Math.round((stat.finished / stat.total) * 100) : 0;
                        return (
                          <th
                            key={d}
                            className={`px-2.5 py-2.5 text-left align-top border-b border-r last:border-r-0 border-slate-200 dark:border-white/12 backdrop-blur-md transition-colors ${
                              isToday
                                ? 'bg-[#159D91]/16 dark:bg-[#36D6C4]/18'
                                : 'bg-slate-100/95 dark:bg-[#0D1526]/95'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setAnchorDate(d);
                                  setScope('day');
                                }}
                                title={`Open ${formatShortDate(d)} single-day sheet`}
                                className="min-w-0 text-left group focus:outline-none"
                              >
                                <p
                                  className={`text-[11px] font-medium truncate ${
                                    isToday
                                      ? 'text-[#0F766E] dark:text-[#36D6C4]'
                                      : 'text-slate-500 dark:text-slate-400'
                                  }`}
                                >
                                  {getDayLabel(d)}
                                  {isToday ? ' · Today' : ''}
                                </p>
                                <p
                                  className={`text-sm font-bold font-mono-tabular group-hover:underline ${
                                    isToday
                                      ? 'text-[#0F766E] dark:text-white'
                                      : 'text-slate-900 dark:text-white'
                                  }`}
                                >
                                  {formatShortDate(d)}
                                </p>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  openCreateModal(d, viewMode === 'blocks' ? 'Morning' : '09:00')
                                }
                                aria-label={`Add task on ${formatShortDate(d)}`}
                                className="no-print w-6 h-6 rounded-md flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-200/80 dark:hover:bg-white/12 hover:text-slate-900 dark:hover:text-white transition-colors shrink-0"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <div className="mt-1.5 flex items-center gap-1.5">
                              <div className="flex-1 h-1.5 rounded-full bg-slate-300/70 dark:bg-white/14 overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-500 ease-out"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              <span className="text-[10px] font-mono-tabular text-slate-600 dark:text-slate-300 shrink-0">
                                {stat.total > 0 ? `${stat.finished}/${stat.total}` : '0'}
                              </span>
                            </div>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>

                  <tbody>
                    {rows.map((row, rowIdx) => {
                      const BlockIcon = BLOCK_ICONS[row.block];
                      const showBlockDivider = viewMode === 'hourly' && row.isBlockStart;
                      return (
                        <React.Fragment key={row.rowKey}>
                          {showBlockDivider && (
                            <tr aria-hidden="true">
                              <td
                                colSpan={8}
                                className="px-3 py-1.5 bg-gradient-to-r from-slate-100/95 via-slate-100/70 to-transparent dark:from-white/[0.06] dark:via-white/[0.03] dark:to-transparent border-b border-slate-200/80 dark:border-white/10"
                              >
                                <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                                  <BlockIcon className="w-3.5 h-3.5 text-[#159D91] dark:text-[#36D6C4]" />
                                  <span>{row.block}</span>
                                  <span className="font-normal text-slate-400 dark:text-slate-500 font-mono-tabular">
                                    {TIME_BLOCK_META.find((b) => b.id === row.block)?.rangeLabel}
                                  </span>
                                </div>
                              </td>
                            </tr>
                          )}
                          <tr>
                            <th
                              scope="row"
                              className={`sticky left-0 z-10 px-3 text-left align-top bg-white/95 dark:bg-[#0B1221]/95 backdrop-blur-sm border-b border-r border-slate-200/80 dark:border-white/10 ${
                                isCellCompact ? 'py-1.5' : 'py-2.5'
                              }`}
                            >
                              <div className="text-xs font-semibold font-mono-tabular text-slate-800 dark:text-slate-200 whitespace-nowrap">
                                {row.label}
                              </div>
                              {viewMode === 'blocks' ? (
                                <div className="mt-0.5 text-[10px] font-mono-tabular text-slate-500 dark:text-slate-400">
                                  {row.subLabel}
                                </div>
                              ) : (
                                <div className="mt-0.5 text-[10px] font-normal text-slate-400 dark:text-slate-500">
                                  {row.block}
                                </div>
                              )}
                            </th>

                            {weekDates.map((date, colIdx) => {
                              const cellKey = `${date}|${row.rowKey}`;
                              const isToday = date === today;
                              const isPast = date < today;
                              const isSelected =
                                selectedCell?.date === date && selectedCell?.rowKey === row.rowKey;
                              const isDragTarget = dragOverCell === cellKey;
                              const isCurrentTimeCell =
                                isCurrentWeek &&
                                viewMode === 'hourly' &&
                                isToday &&
                                row.hour === currentHour;

                              return (
                                <td
                                  key={cellKey}
                                  tabIndex={0}
                                  onClick={() => setSelectedCell({ date, rowKey: row.rowKey })}
                                  onDoubleClick={() => startInlineAdd(date, row.rowKey)}
                                  onKeyDown={(e) =>
                                    handleCellKeyNav(e, rowIdx, colIdx, date, row.rowKey)
                                  }
                                  onDragOver={(e) => {
                                    e.preventDefault();
                                    e.dataTransfer.dropEffect = 'move';
                                    if (dragOverCell !== cellKey) setDragOverCell(cellKey);
                                  }}
                                  onDragLeave={() => {
                                    if (dragOverCell === cellKey) setDragOverCell(null);
                                  }}
                                  onDrop={(e) => {
                                    e.preventDefault();
                                    handleCellDrop(date, row.rowKey);
                                  }}
                                  className={`group/cell relative align-top border-b border-r last:border-r-0 border-slate-200/75 dark:border-white/[0.08] transition-colors duration-150 focus:outline-none ${
                                    isCellCompact ? 'p-1' : 'p-1.5'
                                  } ${
                                    isDragTarget
                                      ? 'bg-[#159D91]/20 dark:bg-[#36D6C4]/24 ring-2 ring-inset ring-[#159D91] dark:ring-[#36D6C4]'
                                      : isSelected
                                        ? 'bg-[#159D91]/8 dark:bg-[#36D6C4]/10 ring-1 ring-inset ring-[#159D91]/55 dark:ring-[#36D6C4]/55'
                                        : isToday
                                          ? 'bg-[#159D91]/[0.035] dark:bg-[#36D6C4]/[0.045]'
                                          : isPast
                                            ? 'bg-slate-50/55 dark:bg-white/[0.015]'
                                            : 'bg-transparent hover:bg-slate-100/50 dark:hover:bg-white/[0.03]'
                                  }`}
                                >
                                  {isCurrentTimeCell && (
                                    <div
                                      className="no-print absolute left-0 right-0 h-[2px] bg-gradient-to-r from-[#159D91] via-[#36D6C4] to-[#75A7FF] pointer-events-none z-10"
                                      style={{ top: `${Math.round(currentMinuteRatio * 100)}%` }}
                                      aria-hidden="true"
                                    />
                                  )}
                                  {renderActiveCellContent(date, row.rowKey, isCellCompact)}
                                </td>
                              );
                            })}
                          </tr>
                        </React.Fragment>
                      );
                    })}
                  </tbody>

                  <tfoot className="sticky bottom-0 z-10">
                    <tr>
                      <td className="sticky left-0 z-20 px-3 py-2.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300 bg-slate-100/95 dark:bg-[#0D1526]/95 border-t border-r border-slate-200 dark:border-white/12">
                        Summary
                      </td>
                      {weekDates.map((d) => {
                        const stat = summary.byDay[d];
                        const isToday = d === today;
                        return (
                          <td
                            key={`sum-${d}`}
                            className={`px-2.5 py-2 border-t border-r last:border-r-0 border-slate-200 dark:border-white/12 text-[10px] font-mono-tabular ${
                              isToday
                                ? 'bg-[#159D91]/12 dark:bg-[#36D6C4]/14'
                                : 'bg-slate-100/95 dark:bg-[#0D1526]/95'
                            }`}
                          >
                            {stat.total === 0 ? (
                              <span className="text-slate-400 dark:text-slate-500">No tasks</span>
                            ) : (
                              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                                <span
                                  title="Finished"
                                  className="inline-flex items-center gap-0.5 text-emerald-700 dark:text-emerald-300 font-semibold"
                                >
                                  <Check className="w-3 h-3" strokeWidth={2.5} />
                                  {stat.finished}
                                </span>
                                <span
                                  title="Unfinished"
                                  className="inline-flex items-center gap-0.5 text-rose-700 dark:text-rose-300 font-semibold"
                                >
                                  <AlertCircle className="w-3 h-3" />
                                  {stat.unfinished}
                                </span>
                                <span
                                  title="Scheduled"
                                  className="inline-flex items-center gap-0.5 text-amber-800 dark:text-amber-300 font-semibold"
                                >
                                  <Clock className="w-3 h-3" />
                                  {stat.scheduled}
                                </span>
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  </tfoot>
                </table>
              </div>
            </GlassCard>
          </div>
        </>
      )}

      {/* Keyboard Tip Line */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 px-1">
        <p>
          {scope === 'week'
            ? 'Click any day header to open Single Day view · Double-click a cell to add with custom time · Drag tasks to reschedule.'
            : 'Adjust any task’s exact time directly in the Timing column · Use the status pill to toggle Finished / Scheduled.'}
        </p>
        <p className="font-mono-tabular">
          {scope === 'day'
            ? `${filteredDayTasks.length} visible of ${dayTasksAll.length} today`
            : `${filteredWeekTasks.length} visible of ${weekTasksAll.length} this week`}
        </p>
      </div>

      {/* Live Visual Analytics Graphs for Spreadsheet */}
      <SpreadsheetCharts
        scope={scope}
        weekDates={weekDates}
        activeDayIso={anchorDate}
        tasks={scope === 'day' ? filteredDayTasks : filteredWeekTasks}
        todayIso={today}
        nowMinutes={nowMinutes}
        isDark={isDark}
      />

      {/* Task Inspector / Create-Edit Modal */}
      <SpreadsheetTaskModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        editingTask={editingTask}
        defaultDate={modalDefaultDate}
        defaultTime={modalDefaultTime}
        defaultBlock={modalDefaultBlock}
        todayIso={today}
        timezone={tz}
        categories={categories}
        onSave={handleSaveTaskModal}
        onDuplicate={handleDuplicateTask}
        onDelete={(id) => {
          const target = state.tasks.find((t) => t.id === id) || null;
          setConfirmDelete(target);
        }}
      />

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        onConfirm={() => {
          if (confirmDelete) deleteTask(confirmDelete.id);
        }}
        title="Delete Task"
        message={
          confirmDelete
            ? `Delete "${confirmDelete.title}"? This will also remove it from My Day and Tasks & Goals.`
            : ''
        }
      />
    </div>
  );
};
