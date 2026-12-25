import React from 'react';
import { Check, Pencil, Trash2, AlertCircle, Repeat, ListTodo } from 'lucide-react';
import { Task } from '../types/models';
import { formatShortDate, isOverdue } from '../utils/dateUtils';
import { LucideDynamicIcon } from './IconPicker';

interface TaskCardProps {
  task: Task;
  onToggle: (id: string) => void;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
  showTimeBlock?: boolean;
}

const PRIORITY_TEXT_CLS: Record<Task['priority'], string> = {
  Urgent: 'text-red-600 dark:text-red-400 font-semibold',
  High: 'text-amber-600 dark:text-amber-400 font-medium',
  Medium: 'text-[#527FD1] dark:text-[#75A7FF] font-medium',
  Low: 'text-slate-500 dark:text-slate-400',
};

export const TaskCard: React.FC<TaskCardProps> = ({
  task,
  onToggle,
  onEdit,
  onDelete,
  showTimeBlock = true,
}) => {
  const completed = task.status === 'Completed';
  const overdue = isOverdue(task.dueDate, task.status);

  return (
    <div className="group flex items-start justify-between gap-3 py-3.5 px-3 rounded-xl hover:bg-slate-200/40 dark:hover:bg-white/5 transition-colors">
      <div className="flex items-start gap-3 min-w-0 flex-1">
        <button
          type="button"
          onClick={() => onToggle(task.id)}
          aria-label={completed ? `Mark "${task.title}" incomplete` : `Mark "${task.title}" complete`}
          className={`mt-0.5 w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
            completed
              ? 'bg-[#16A34A] dark:bg-[#34D399] border-[#16A34A] dark:border-[#34D399] text-white dark:text-[#080D18]'
              : 'border-slate-300 dark:border-white/25 hover:border-[#159D91] dark:hover:border-[#36D6C4]'
          }`}
        >
          {completed && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            {task.icon && (
              <LucideDynamicIcon
                name={task.icon}
                className="w-3.5 h-3.5 shrink-0"
                style={{ color: task.color || '#36D6C4' }}
                fallback={ListTodo}
              />
            )}
            <p
              className={`text-sm font-medium leading-snug ${
                completed
                  ? 'line-through text-slate-400 dark:text-slate-500'
                  : 'text-slate-900 dark:text-slate-100'
              }`}
            >
              {task.title}
            </p>
            {overdue && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-red-600 dark:text-red-400">
                <AlertCircle className="w-3 h-3" />
                Overdue
              </span>
            )}
          </div>

          {task.description && (
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
              {task.description}
            </p>
          )}

          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
            <span className={PRIORITY_TEXT_CLS[task.priority]}>{task.priority}</span>
            <span aria-hidden="true">·</span>
            <span>{task.category}</span>
            {showTimeBlock && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  {task.timeBlock}
                  {task.scheduledTime ? ` (${task.scheduledTime})` : ''}
                </span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">Due {formatShortDate(task.dueDate)}</span>
            {task.recurring !== 'None' && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <Repeat className="w-3 h-3" />
                  {task.recurring}
                </span>
              </>
            )}
            {task.status === 'In Progress' && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#159D91] dark:text-[#36D6C4] font-medium">In Progress</span>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1 shrink-0 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
        <button
          type="button"
          onClick={() => onEdit(task)}
          aria-label={`Edit "${task.title}"`}
          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-white/10 transition-colors"
        >
          <Pencil className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onDelete(task)}
          aria-label={`Delete "${task.title}"`}
          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400 hover:bg-red-500/10 transition-colors"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
