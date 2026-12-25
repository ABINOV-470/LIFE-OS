import { Task, TimeBlock, WeekStartDay } from '../types/models';
import { formatShortDate, getDayLabel, offsetISO, todayISO } from './dateUtils';

export type SpreadsheetCellState = 'finished' | 'unfinished' | 'scheduled' | 'cancelled';
export type SpreadsheetViewMode = 'hourly' | 'blocks';
export type SpreadsheetDensity = 'compact' | 'comfortable';

export interface SpreadsheetHourSlot {
  key: string; // e.g. '06:00'
  hour: number; // 6..22
  label: string; // e.g. '6:00 AM'
  shortLabel: string; // e.g. '06:00'
  block: TimeBlock;
  isBlockStart: boolean;
}

export const SPREADSHEET_HOURS: SpreadsheetHourSlot[] = Array.from({ length: 17 }, (_, i) => {
  const hour = 6 + i; // 06:00 to 22:00 (Morning to Evening / late night)
  const block: TimeBlock =
    hour < 12 ? 'Morning' : hour < 17 ? 'Afternoon' : hour < 21 ? 'Evening' : 'Night';
  const prevBlock: TimeBlock | null =
    i === 0
      ? null
      : hour - 1 < 12
        ? 'Morning'
        : hour - 1 < 17
          ? 'Afternoon'
          : hour - 1 < 21
            ? 'Evening'
            : 'Night';
  const ampm = hour >= 12 ? 'PM' : 'AM';
  const displayHour = hour % 12 === 0 ? 12 : hour % 12;
  return {
    key: `${String(hour).padStart(2, '0')}:00`,
    hour,
    label: `${displayHour}:00 ${ampm}`,
    shortLabel: `${String(hour).padStart(2, '0')}:00`,
    block,
    isBlockStart: prevBlock !== block,
  };
});

export const TIME_BLOCK_META: {
  id: TimeBlock;
  label: string;
  rangeLabel: string;
  defaultTime: string;
  endHour: number;
}[] = [
  { id: 'Morning', label: 'Morning', rangeLabel: '6 AM – 12 PM', defaultTime: '08:00', endHour: 12 },
  { id: 'Afternoon', label: 'Afternoon', rangeLabel: '12 PM – 5 PM', defaultTime: '13:00', endHour: 17 },
  { id: 'Evening', label: 'Evening', rangeLabel: '5 PM – 9 PM', defaultTime: '18:00', endHour: 21 },
  { id: 'Night', label: 'Night', rangeLabel: '9 PM – 11 PM', defaultTime: '21:00', endHour: 24 },
];

export function timeBlockFromHour(hour: number): TimeBlock {
  if (hour < 12) return 'Morning';
  if (hour < 17) return 'Afternoon';
  if (hour < 21) return 'Evening';
  return 'Night';
}

export function defaultTimeForBlock(block: TimeBlock): string {
  return TIME_BLOCK_META.find((b) => b.id === block)?.defaultTime ?? '09:00';
}

/**
 * Parses a HH:mm string safely into { hour, minute } or null.
 */
export function parseTimeHHMM(raw?: string): { hour: number; minute: number } | null {
  if (!raw || typeof raw !== 'string') return null;
  const match = /^(\d{1,2}):(\d{2})$/.exec(raw.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return { hour, minute };
}

/**
 * Maps any task to its canonical hourly row (6..22) so Morning-to-Evening spreadsheet
 * always displays every task without hiding early-morning or late-night items.
 */
export function getTaskHourSlot(task: Pick<Task, 'scheduledTime' | 'timeBlock'>): number {
  const parsed = parseTimeHHMM(task.scheduledTime);
  if (parsed) {
    return Math.max(6, Math.min(22, parsed.hour));
  }
  switch (task.timeBlock) {
    case 'Morning':
      return 8;
    case 'Afternoon':
      return 13;
    case 'Evening':
      return 18;
    case 'Night':
      return 21;
    default:
      return 9;
  }
}

/**
 * Returns the 7 ISO dates (YYYY-MM-DD) for the week containing anchorIso,
 * respecting user's weekStart preference ('monday' | 'sunday').
 */
export function getWeekDatesISO(
  anchorIso: string,
  weekStart: WeekStartDay = 'monday'
): string[] {
  const base = new Date(`${anchorIso}T00:00:00`);
  if (Number.isNaN(base.getTime())) {
    return getWeekDatesISO(todayISO(), weekStart);
  }
  const dayOfWeek = base.getDay(); // 0 = Sun, 1 = Mon, ... 6 = Sat
  const diffToStart =
    weekStart === 'monday' ? (dayOfWeek === 0 ? -6 : 1 - dayOfWeek) : -dayOfWeek;
  const start = new Date(base);
  start.setDate(base.getDate() + diffToStart);
  return Array.from({ length: 7 }, (_, i) => offsetISO(i, start));
}

export function formatWeekRangeLabel(weekDates: string[]): string {
  if (weekDates.length === 0) return '';
  const first = new Date(`${weekDates[0]}T00:00:00`);
  const last = new Date(`${weekDates[weekDates.length - 1]}T00:00:00`);
  if (Number.isNaN(first.getTime()) || Number.isNaN(last.getTime())) return '';
  const sameMonth = first.getMonth() === last.getMonth() && first.getFullYear() === last.getFullYear();
  if (sameMonth) {
    const monthStr = first.toLocaleDateString('en-US', { month: 'long' });
    return `${monthStr} ${first.getDate()} – ${last.getDate()}, ${last.getFullYear()}`;
  }
  const sameYear = first.getFullYear() === last.getFullYear();
  if (sameYear) {
    return `${formatShortDate(weekDates[0])} – ${formatShortDate(weekDates[weekDates.length - 1])}, ${last.getFullYear()}`;
  }
  return `${formatShortDate(weekDates[0])}, ${first.getFullYear()} – ${formatShortDate(weekDates[weekDates.length - 1])}, ${last.getFullYear()}`;
}

/**
 * Returns the current clock minutes since midnight in the user's configured timezone.
 */
export function getNowClockMinutes(timeZone?: string, now: Date = new Date()): number {
  if (timeZone) {
    try {
      const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone,
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).formatToParts(now);
      const h = Number(parts.find((p) => p.type === 'hour')?.value);
      const m = Number(parts.find((p) => p.type === 'minute')?.value);
      if (!Number.isNaN(h) && !Number.isNaN(m)) {
        return (h === 24 ? 0 : h) * 60 + m;
      }
    } catch {
      // Fallback to local time
    }
  }
  return now.getHours() * 60 + now.getMinutes();
}

/**
 * Computes exact spreadsheet semantic color state for a task:
 * - 'finished'   → Green  (Completed)
 * - 'unfinished' → Red    (Past due date or today's slot time already elapsed without completion)
 * - 'scheduled'  → Yellow (Upcoming / active scheduled task not yet overdue)
 * - 'cancelled'  → Muted  (Cancelled)
 */
export function getSpreadsheetCellState(
  task: Pick<Task, 'status' | 'dueDate' | 'scheduledTime' | 'timeBlock'>,
  todayIso: string,
  nowMinutes: number
): SpreadsheetCellState {
  if (task.status === 'Completed') return 'finished';
  if (task.status === 'Cancelled') return 'cancelled';

  const date = task.dueDate || todayIso;
  if (date < todayIso) return 'unfinished';
  if (date > todayIso) return 'scheduled';

  // Same day: compare task's scheduled slot end against current time
  const parsed = parseTimeHHMM(task.scheduledTime);
  if (parsed) {
    const slotEndMinutes = (parsed.hour + 1) * 60;
    return nowMinutes >= slotEndMinutes ? 'unfinished' : 'scheduled';
  }
  const blockEndHour =
    TIME_BLOCK_META.find((b) => b.id === task.timeBlock)?.endHour ?? 24;
  return nowMinutes >= blockEndHour * 60 ? 'unfinished' : 'scheduled';
}

/**
 * Computes habit state for optional habit overlay rows.
 */
export function getHabitCellState(
  completed: boolean,
  dateIso: string,
  todayIso: string,
  reminderTime: string,
  nowMinutes: number
): SpreadsheetCellState {
  if (completed) return 'finished';
  if (dateIso < todayIso) return 'unfinished';
  if (dateIso > todayIso) return 'scheduled';
  const parsed = parseTimeHHMM(reminderTime);
  if (parsed && nowMinutes >= (parsed.hour + 1) * 60) {
    return 'unfinished';
  }
  return 'scheduled';
}

/**
 * Formats an RFC-4180 CSV string for the active week's spreadsheet tasks.
 */
export function buildWeeklySpreadsheetCSV(
  tasks: Task[],
  weekDates: string[],
  todayIso: string,
  nowMinutes: number
): string {
  const escape = (v: unknown) => {
    const s = String(v ?? '').replace(/\r?\n/g, ' ');
    return /[",]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const header = ['Day', 'Date', 'Time', 'Block', 'Task', 'Sheet State', 'Status', 'Priority', 'Category', 'Notes'];
  const dateSet = new Set(weekDates);
  const rows = tasks
    .filter((t) => dateSet.has(t.dueDate))
    .sort((a, b) => {
      if (a.dueDate !== b.dueDate) return a.dueDate.localeCompare(b.dueDate);
      return getTaskHourSlot(a) - getTaskHourSlot(b);
    })
    .map((t) => {
      const sheetState = getSpreadsheetCellState(t, todayIso, nowMinutes);
      return [
        getDayLabel(t.dueDate),
        t.dueDate,
        t.scheduledTime || defaultTimeForBlock(t.timeBlock),
        t.timeBlock,
        t.title,
        sheetState.charAt(0).toUpperCase() + sheetState.slice(1),
        t.status,
        t.priority,
        t.category,
        t.notes || t.description || '',
      ]
        .map(escape)
        .join(',');
    });
  return [header.map(escape).join(','), ...rows].join('\n');
}

export function getTimeBlockLabelFromHour(hour: number): TimeBlock {
  return timeBlockFromHour(hour);
}
