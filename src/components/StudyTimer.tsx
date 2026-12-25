import React, { useEffect, useMemo, useState } from 'react';
import { Play, Pause, Square, XCircle, Timer, Bell } from 'lucide-react';
import { GlassCard } from './GlassCard';
import { ConfirmDialog } from './Modal';
import { useLifeOS } from '../context/LifeOSContext';
import { computeTimerElapsedMs } from '../utils/calculations';
import { formatTimerClock } from '../utils/formatters';

interface StudyTimerProps {
  onOpenManageSubjects?: () => void;
}

export const StudyTimer: React.FC<StudyTimerProps> = ({ onOpenManageSubjects }) => {
  const {
    state,
    startTimer,
    pauseTimer,
    resumeTimer,
    updateTimerMeta,
    stopAndSaveTimer,
    cancelTimer,
    notify,
  } = useLifeOS();

  const activeSubjects = useMemo(
    () => state.subjects.filter((s) => !s.archived),
    [state.subjects]
  );

  const [selectedSubjectId, setSelectedSubjectId] = useState(
    state.timer.subjectId || activeSubjects[0]?.id || ''
  );
  const [activity, setActivity] = useState(state.timer.activity || '');
  const [notes, setNotes] = useState(state.timer.notes || '');
  const [nowMs, setNowMs] = useState(Date.now());
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );

  // Sync local inputs when timer loads from Firestore or switches across devices
  useEffect(() => {
    if (state.timer.status !== 'Not Started') {
      if (state.timer.subjectId) setSelectedSubjectId(state.timer.subjectId);
      setActivity(state.timer.activity);
      setNotes(state.timer.notes);
    } else if (!selectedSubjectId && activeSubjects.length > 0) {
      setSelectedSubjectId(activeSubjects[0].id);
    }
  }, [state.timer.status, state.timer.subjectId, state.timer.activity, state.timer.notes, activeSubjects, selectedSubjectId]);

  useEffect(() => {
    if (state.timer.status !== 'Running') return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [state.timer.status]);

  const elapsedMs = computeTimerElapsedMs(state.timer, nowMs);
  const clockDisplay = formatTimerClock(elapsedMs);
  const isRunning = state.timer.status === 'Running';
  const isPaused = state.timer.status === 'Paused';
  const isActive = isRunning || isPaused;

  const chosenSubject =
    activeSubjects.find((s) => s.id === selectedSubjectId) ??
    state.subjects.find((s) => s.id === selectedSubjectId);

  const handleSubjectChange = (newId: string) => {
    setSelectedSubjectId(newId);
    const subj = state.subjects.find((s) => s.id === newId);
    if (isActive && subj) {
      updateTimerMeta({ subjectId: subj.id, subjectName: subj.name });
    }
  };

  const handleActivityChange = (val: string) => {
    setActivity(val);
    if (isActive) {
      updateTimerMeta({ activity: val });
    }
  };

  const handleNotesChange = (val: string) => {
    setNotes(val);
    if (isActive) {
      updateTimerMeta({ notes: val });
    }
  };

  const handleStart = () => {
    const subjName = chosenSubject?.name || state.timer.subjectName || 'General Study';
    startTimer({
      subjectId: chosenSubject?.id ?? '',
      subjectName: subjName,
      activity,
      notes,
    });
  };

  const handleStopAndSave = () => {
    const saved = stopAndSaveTimer();
    if (saved) {
      setActivity('');
      setNotes('');
      if (notifPerm === 'granted' && typeof Notification !== 'undefined') {
        try {
          new Notification('LIFE OS Study Session Saved', {
            body: `Logged ${clockDisplay} for ${chosenSubject?.name || state.timer.subjectName || 'General Study'}.`,
          });
        } catch {
          // Ignore browser notification blocking silently
        }
      }
    }
  };

  const handleRequestNotifications = async () => {
    if (typeof Notification === 'undefined') {
      notify('Browser notifications are not supported in this browser.', 'info');
      return;
    }
    const res = await Notification.requestPermission();
    setNotifPerm(res);
    notify(
      res === 'granted'
        ? 'Study session notifications enabled'
        : 'Browser notifications remain muted',
      'info'
    );
  };

  const inputCls =
    'w-full h-10 px-3 text-sm rounded-xl bg-white/70 dark:bg-white/6 border border-slate-200 dark:border-white/14 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#159D91]/40 dark:focus:ring-[#36D6C4]/40';

  return (
    <>
      <GlassCard padding="lg">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-medium text-[#159D91] dark:text-[#36D6C4]">
              <Timer className="w-3.5 h-3.5" />
              <span>Timestamp Focus Timer · {state.timer.status}</span>
            </div>
            <p className="text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-white font-mono-tabular">
              {clockDisplay}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-xs">
              Elapsed time persists across navigation, browser refresh, and device reopen via stored timestamps.
            </p>
          </div>

          <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Subject
                </label>
                {onOpenManageSubjects && (
                  <button
                    type="button"
                    onClick={onOpenManageSubjects}
                    className="text-[11px] font-medium text-[#159D91] dark:text-[#36D6C4] hover:underline"
                  >
                    + Manage
                  </button>
                )}
              </div>
              {activeSubjects.length > 0 ? (
                <select
                  value={selectedSubjectId}
                  onChange={(e) => handleSubjectChange(e.target.value)}
                  className={inputCls}
                >
                  {activeSubjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              ) : (
                <button
                  type="button"
                  onClick={onOpenManageSubjects}
                  className="w-full h-10 px-3 text-left text-xs rounded-xl border border-dashed border-slate-300 dark:border-white/20 text-slate-500 dark:text-slate-300 hover:border-[#159D91]"
                >
                  General Study (Click to add custom subjects)
                </button>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Focus Activity
              </label>
              <input
                type="text"
                value={activity}
                onChange={(e) => handleActivityChange(e.target.value)}
                placeholder="e.g., Implement B-Tree index"
                className={inputCls}
              />
            </div>
            <div className="sm:col-span-2 flex items-center gap-2">
              <input
                type="text"
                value={notes}
                onChange={(e) => handleNotesChange(e.target.value)}
                placeholder="Optional session notes..."
                className={inputCls}
              />
              {notifPerm !== 'granted' && notifPerm !== 'unsupported' && (
                <button
                  type="button"
                  onClick={handleRequestNotifications}
                  title="Enable optional browser alerts"
                  className="h-10 px-3 rounded-xl border border-slate-200 dark:border-white/14 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-white/10 shrink-0 inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Bell className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Alerts</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {state.timer.status === 'Not Started' && (
              <button
                type="button"
                onClick={handleStart}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#159D91] dark:bg-[#36D6C4] text-white dark:text-[#080D18] text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap"
              >
                <Play className="w-4 h-4" />
                Start Timer
              </button>
            )}

            {isPaused && (
              <button
                type="button"
                onClick={resumeTimer}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#159D91] dark:bg-[#36D6C4] text-white dark:text-[#080D18] text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap"
              >
                <Play className="w-4 h-4" />
                Resume
              </button>
            )}

            {isRunning && (
              <button
                type="button"
                onClick={pauseTimer}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 text-white text-xs font-semibold hover:bg-amber-600 transition-colors whitespace-nowrap"
              >
                <Pause className="w-4 h-4" />
                Pause
              </button>
            )}

            {isActive && (
              <>
                <button
                  type="button"
                  onClick={handleStopAndSave}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#527FD1] dark:bg-[#75A7FF] text-white dark:text-[#080D18] text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap"
                >
                  <Square className="w-3.5 h-3.5" />
                  Stop & Save
                </button>
                <button
                  type="button"
                  onClick={() => setCancelConfirmOpen(true)}
                  aria-label="Cancel active timer"
                  title="Cancel timer"
                  className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-red-500/35 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-500/10 whitespace-nowrap"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  Cancel
                </button>
              </>
            )}
          </div>
        </div>
      </GlassCard>

      <ConfirmDialog
        open={cancelConfirmOpen}
        onClose={() => setCancelConfirmOpen(false)}
        onConfirm={() => {
          cancelTimer();
          setActivity('');
          setNotes('');
        }}
        title="Cancel Active Study Timer"
        message={`Discard the current ${clockDisplay} timer session without saving it to your study log?`}
        confirmLabel="Discard Session"
      />
    </>
  );
};
