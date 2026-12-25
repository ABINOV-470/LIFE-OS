import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { useLifeOS } from '../context/LifeOSContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useLifeOS();

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-20 md:bottom-5 right-4 z-50 flex flex-col gap-2 max-w-xs w-full pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="liquid-glass-elevated pointer-events-auto rounded-xl px-4 py-3 flex items-center gap-3 shadow-lg"
        >
          {toast.type === 'success' && (
            <CheckCircle2 className="w-4 h-4 text-[#16A34A] dark:text-[#34D399] shrink-0" />
          )}
          {toast.type === 'error' && (
            <AlertCircle className="w-4 h-4 text-[#DC2626] dark:text-[#F87171] shrink-0" />
          )}
          {toast.type === 'info' && (
            <Info className="w-4 h-4 text-[#527FD1] dark:text-[#75A7FF] shrink-0" />
          )}
          <span className="text-xs font-medium text-slate-800 dark:text-slate-100 flex-1">
            {toast.text}
          </span>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            aria-label="Dismiss notification"
            className="text-slate-400 hover:text-slate-700 dark:hover:text-white p-1"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
};
