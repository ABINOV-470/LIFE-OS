import React from 'react';
import { Check, Flame, Pencil, Trash2, MessageSquare } from 'lucide-react';
import { Habit } from '../types/models';
import { LucideDynamicIcon } from './IconPicker';

interface HabitCardProps {
  habit: Habit;
  completedToday: boolean;
  streak: number;
  consistencyRate: number;
  todayNote?: string;
  onToggleToday: (habitId: string) => void;
  onOpenNote: (habit: Habit) => void;
  onEdit: (habit: Habit) => void;
  onDelete: (habit: Habit) => void;
}

export const HabitCard: React.FC<HabitCardProps> = ({
  habit,
  completedToday,
  streak,
  consistencyRate,
  todayNote,
  onToggleToday,
  onOpenNote,
  onEdit,
  onDelete,
}) => {
  return (
    <div className="liquid-glass rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4 transition-colors">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <button
            type="button"
            onClick={() => onToggleToday(habit.id)}
            aria-label={
              completedToday
                ? `Unmark "${habit.title}" for today`
                : `Mark "${habit.title}" completed for today`
            }
            className={`mt-0.5 w-7 h-7 rounded-xl border flex items-center justify-center shrink-0 transition-all ${
              completedToday
                ? 'bg-[#159D91] dark:bg-[#36D6C4] border-[#159D91] dark:border-[#36D6C4] text-white dark:text-[#080D18]'
                : 'border-slate-300 dark:border-white/25 hover:border-[#159D91] dark:hover:border-[#36D6C4]'
            }`}
          >
            {completedToday && <Check className="w-4 h-4 stroke-[2.5]" />}
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              {habit.icon && (
                <LucideDynamicIcon
                  name={habit.icon}
                  className="w-3.5 h-3.5 shrink-0"
                  style={{ color: habit.color || '#36D6C4' }}
                  fallback={Flame}
                />
              )}
              <h3
                className={`text-sm font-semibold leading-snug truncate ${
                  completedToday
                    ? 'text-[#159D91] dark:text-[#36D6C4]'
                    : 'text-slate-900 dark:text-white'
                }`}
              >
                {habit.title}
              </h3>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
              {habit.description}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
              <span>{habit.category}</span>
              <span aria-hidden="true">·</span>
              <span>{habit.frequency}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">{habit.reminderTime}</span>
            </div>
            {todayNote && (
              <p className="mt-2 text-xs italic text-slate-600 dark:text-slate-300">
                &ldquo;{todayNote}&rdquo;
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => onOpenNote(habit)}
            aria-label={`Add note for "${habit.title}"`}
            title="Daily note"
            className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-white/10 transition-colors"
          >
            <MessageSquare className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onEdit(habit)}
            aria-label={`Edit "${habit.title}"`}
            className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-white/10 transition-colors"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(habit)}
            aria-label={`Delete "${habit.title}"`}
            className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400 hover:bg-red-500/10 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="pt-3 border-t border-slate-200/60 dark:border-white/10 flex items-center justify-between gap-4">
        <div className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200">
          <Flame className="w-3.5 h-3.5 text-amber-500" />
          <span className="font-mono-tabular">{streak}d streak</span>
        </div>

        <div className="flex items-center gap-2.5 flex-1 max-w-[170px]">
          <div className="flex-1 h-1.5 rounded-full bg-slate-200/80 dark:bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#159D91] dark:bg-[#36D6C4] transition-all duration-300"
              style={{ width: `${consistencyRate}%` }}
            />
          </div>
          <span className="text-xs font-mono-tabular text-slate-600 dark:text-slate-300 w-9 text-right">
            {consistencyRate}%
          </span>
        </div>
      </div>
    </div>
  );
};
