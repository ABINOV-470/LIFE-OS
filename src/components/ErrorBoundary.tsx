import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let displayMessage = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && typeof parsed.error === 'string') {
        displayMessage = `Cloud sync permission or schema error: ${parsed.error}`;
      }
    } catch {
      // Standard error string
    }
    return { hasError: true, message: displayMessage };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen liquid-canvas-backdrop flex items-center justify-center p-6">
          <div className="liquid-glass-elevated max-w-md w-full rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-500/15 text-red-500 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-base font-bold text-slate-900 dark:text-white">
                  LIFE OS Encountered an Error
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Your locally cached data remains safe.
                </p>
              </div>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed break-words bg-slate-200/50 dark:bg-white/5 p-3 rounded-xl">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#159D91] dark:bg-[#36D6C4] text-white dark:text-[#080D18] text-xs font-semibold hover:opacity-90"
            >
              <RotateCcw className="w-4 h-4" />
              Reload LIFE OS
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
