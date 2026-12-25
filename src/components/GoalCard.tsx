import React from 'react';
import { Check, Pencil, Trash2 } from 'lucide-react';
import { Goal } from '../types/models';
import { formatShortDate } from '../utils/dateUtils';

interface GoalCardProps {
  goal: Goal;
  linkedTaskCount: number;
  onToggleMilestone: (goalId: string, milestoneId: string) => void;
  onEdit: (goal: Goal) => void;
  onDelete: (goal: Goal) => void;
}

export const GoalCard: React.FC<GoalCardProps> = ({
  goal,
  linkedTaskCount,
  onToggleMilestone,
  onEdit,
  onDelete,
}) => {
  return (
    <div className="liquid-glass rounded-2xl p-5 flex flex-col justify-between gap-4">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#159D91] dark:text-[#36D6C4]">
              {goal.category}
            </p>
            <h3 className="mt-1 text-base font-semibold text-slate-900 dark:text-white leading-snug">
              {goal.title}
            </h3>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onEdit(goal)}
              aria-label={`Edit goal "${goal.title}"`}
              className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-white/10"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(goal)}
              aria-label={`Delete goal "${goal.title}"`}
              className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400 hover:bg-red-500/10"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {goal.description && (
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            {goal.description}
          </p>
        )}

        <div className="mt-4">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="text-slate-500 dark:text-slate-400">Progress</span>
            <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
              {goal.progress}%
            </span>
          </div>
          <div className="h-2 rounded-full bg-slate-200/80 dark:bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#159D91] to-[#527FD1] dark:from-[#36D6C4] dark:to-[#75A7FF] transition-all duration-300"
              style={{ width: `${goal.progress}%` }}
            />
          </div>
        </div>

        {goal.milestones.length > 0 && (
          <ul className="mt-4 pt-3 border-t border-slate-200/60 dark:border-white/10 space-y-2">
            {goal.milestones.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  onClick={() => onToggleMilestone(goal.id, m.id)}
                  className="w-full flex items-center gap-2.5 text-left group"
                >
                  <span
                    className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 transition-colors ${
                      m.completed
                        ? 'bg-[#16A34A] dark:bg-[#34D399] border-[#16A34A] dark:border-[#34D399] text-white dark:text-[#080D18]'
                        : 'border-slate-300 dark:border-white/25 group-hover:border-[#159D91] dark:group-hover:border-[#36D6C4]'
                    }`}
                  >
                    {m.completed && <Check className="w-3 h-3 stroke-[2.5]" />}
                  </span>
                  <span
                    className={`text-xs ${
                      m.completed
                        ? 'line-through text-slate-400 dark:text-slate-500'
                        : 'text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {m.title}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="pt-3 border-t border-slate-200/60 dark:border-white/10 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <span className="font-mono-tabular">
          {formatShortDate(goal.startDate)} – {formatShortDate(goal.targetDate)}
        </span>
        <span className="font-mono-tabular">{linkedTaskCount} linked tasks</span>
      </div>
    </div>
  );
};
