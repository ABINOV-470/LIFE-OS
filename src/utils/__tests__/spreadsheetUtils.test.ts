import { describe, expect, it } from 'vitest';
import {
  buildWeeklySpreadsheetCSV,
  getHabitCellState,
  getSpreadsheetCellState,
  getTaskHourSlot,
  getWeekDatesISO,
  parseTimeHHMM,
  timeBlockFromHour,
} from '../spreadsheetUtils';
import { Task } from '../../types/models';

const makeTask = (overrides: Partial<Task> = {}): Task => ({
  id: 't1',
  title: 'Study DSA',
  description: '',
  notes: '',
  priority: 'High',
  status: 'Not Started',
  category: 'Academic',
  dueDate: '2026-12-25',
  timeBlock: 'Morning',
  scheduledTime: '09:00',
  recurring: 'None',
  isMyDay: true,
  createdAt: '2026-12-25',
  ...overrides,
});

describe('spreadsheetUtils', () => {
  it('generates 7 Monday-first dates for a given week', () => {
    // 2026-12-25 is a Friday
    const dates = getWeekDatesISO('2026-12-25', 'monday');
    expect(dates).toHaveLength(7);
    expect(dates[0]).toBe('2026-12-21');
    expect(dates[6]).toBe('2026-12-27');
  });

  it('generates 7 Sunday-first dates for a given week', () => {
    const dates = getWeekDatesISO('2026-12-25', 'sunday');
    expect(dates).toHaveLength(7);
    expect(dates[0]).toBe('2026-12-20');
    expect(dates[6]).toBe('2026-12-26');
  });

  it('classifies completed tasks as finished (green)', () => {
    expect(getSpreadsheetCellState(makeTask({ status: 'Completed', dueDate: '2026-12-20' }), '2026-12-25', 600)).toBe('finished');
    expect(getSpreadsheetCellState(makeTask({ status: 'Completed', dueDate: '2026-12-28' }), '2026-12-25', 600)).toBe('finished');
  });

  it('classifies past unfinished tasks and elapsed same-day slots as unfinished (red)', () => {
    expect(getSpreadsheetCellState(makeTask({ dueDate: '2026-12-24' }), '2026-12-25', 480)).toBe('unfinished');
    // 09:00 slot ends at 10:00 (600 mins)
    expect(getSpreadsheetCellState(makeTask({ dueDate: '2026-12-25', scheduledTime: '09:00' }), '2026-12-25', 605)).toBe('unfinished');
  });

  it('classifies upcoming same-day and future-day tasks as scheduled (yellow)', () => {
    expect(getSpreadsheetCellState(makeTask({ dueDate: '2026-12-25', scheduledTime: '09:00' }), '2026-12-25', 550)).toBe('scheduled');
    expect(getSpreadsheetCellState(makeTask({ dueDate: '2026-12-26', scheduledTime: '07:00' }), '2026-12-25', 1200)).toBe('scheduled');
  });

  it('maps untimed and out-of-range tasks cleanly into 06:00-22:00 hourly rows', () => {
    expect(getTaskHourSlot({ scheduledTime: '04:30', timeBlock: 'Morning' })).toBe(6);
    expect(getTaskHourSlot({ scheduledTime: '23:45', timeBlock: 'Night' })).toBe(22);
    expect(getTaskHourSlot({ scheduledTime: undefined, timeBlock: 'Morning' })).toBe(8);
    expect(getTaskHourSlot({ scheduledTime: undefined, timeBlock: 'Afternoon' })).toBe(13);
    expect(getTaskHourSlot({ scheduledTime: undefined, timeBlock: 'Evening' })).toBe(18);
  });

  it('parses times and resolves time blocks accurately', () => {
    expect(parseTimeHHMM('09:30')).toEqual({ hour: 9, minute: 30 });
    expect(parseTimeHHMM('bad')).toBeNull();
    expect(timeBlockFromHour(7)).toBe('Morning');
    expect(timeBlockFromHour(14)).toBe('Afternoon');
    expect(timeBlockFromHour(19)).toBe('Evening');
    expect(timeBlockFromHour(22)).toBe('Night');
  });

  it('handles habit overlay state and escapes CSV output', () => {
    expect(getHabitCellState(true, '2026-12-24', '2026-12-25', '07:00', 600)).toBe('finished');
    expect(getHabitCellState(false, '2026-12-24', '2026-12-25', '07:00', 600)).toBe('unfinished');
    expect(getHabitCellState(false, '2026-12-26', '2026-12-25', '07:00', 600)).toBe('scheduled');

    const csv = buildWeeklySpreadsheetCSV(
      [makeTask({ title: 'Read, "Clean Code"', dueDate: '2026-12-25' })],
      getWeekDatesISO('2026-12-25', 'monday'),
      '2026-12-25',
      500
    );
    expect(csv).toContain('"Read, ""Clean Code"""');
    expect(csv).toContain('Scheduled');
  });
});
