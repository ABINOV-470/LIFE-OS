import React, { useEffect, useState } from 'react';
import {
  UserRound,
  Sun,
  Moon,
  Download,
  RotateCcw,
  Shield,
  Cloud,
  Camera,
  Trash2,
  LogIn,
  LogOut,
  RefreshCw,
  ExternalLink,
  Sparkles,
} from 'lucide-react';
import { useLifeOS } from '../context/LifeOSContext';
import { GlassCard } from '../components/GlassCard';
import { ConfirmDialog } from '../components/Modal';
import { AvatarCropperModal } from '../components/AvatarCropperModal';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { FIREBASE_CONSOLE_DATA_URL } from '../services/firebase';
import { CurrencyCode, WeekStartDay } from '../types/models';

export const SettingsPage: React.FC = () => {
  const {
    state,
    authUser,
    syncStatus,
    signInGoogle,
    signOutAccount,
    retryCloudSync,
    updateUser,
    saveAvatar,
    removeAvatar,
    setTheme,
    exportAllData,
    loadSampleDemoData,
    clearWorkspaceData,
  } = useLifeOS();

  const [name, setName] = useState(state.user.name);
  const [email, setEmail] = useState(state.user.email);
  const [role, setRole] = useState(state.user.role);
  const [studyTarget, setStudyTarget] = useState(String(state.user.dailyStudyTargetHours));
  const [workoutTarget, setWorkoutTarget] = useState(String(state.user.weeklyWorkoutTarget));

  const [avatarModalOpen, setAvatarModalOpen] = useState(false);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [demoConfirmOpen, setDemoConfirmOpen] = useState(false);

  // Sync local profile form inputs whenever active user or cloud account changes
  useEffect(() => {
    setName(state.user.name);
    setEmail(state.user.email);
    setRole(state.user.role);
    setStudyTarget(String(state.user.dailyStudyTargetHours));
    setWorkoutTarget(String(state.user.weeklyWorkoutTarget));
  }, [
    state.user.id,
    state.user.name,
    state.user.email,
    state.user.role,
    state.user.dailyStudyTargetHours,
    state.user.weeklyWorkoutTarget,
  ]);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateUser({
      name: name.trim() || 'User',
      email: email.trim(),
      role: role.trim(),
      dailyStudyTargetHours: Math.max(0.5, Number(studyTarget) || 3),
      weeklyWorkoutTarget: Math.max(1, Number(workoutTarget) || 5),
    });
  };

  const inputCls =
    'w-full h-10 px-3 text-sm rounded-xl bg-white/70 dark:bg-white/6 border border-slate-200 dark:border-white/14 text-slate-900 dark:text-white focus:outline-none';
  const labelCls = 'block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5';

  const syncToneCls =
    syncStatus.kind === 'saved'
      ? 'text-[#16A34A] dark:text-[#34D399]'
      : syncStatus.kind === 'quota_exceeded' || syncStatus.kind === 'error'
        ? 'text-amber-600 dark:text-amber-400'
        : 'text-slate-600 dark:text-slate-300';

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div>
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Workspace Configuration, Cloud Sync & Preferences
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Settings
        </h1>
      </div>

      {/* Google Account & Firebase Spark Cloud Sync */}
      <GlassCard padding="lg" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#527FD1]/15 dark:bg-[#75A7FF]/20 text-[#527FD1] dark:text-[#75A7FF] flex items-center justify-center shrink-0">
              <Cloud className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                {authUser ? 'Google Account & Cloud Sync' : 'Connect Google Account (₹0 Spark Tier)'}
              </h2>
              <p className={`text-xs font-medium ${syncToneCls}`}>{syncStatus.message}</p>
              {authUser && (
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Signed in as {authUser.displayName || state.user.name} ({authUser.email})
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {authUser ? (
              <>
                {(syncStatus.kind === 'offline' ||
                  syncStatus.kind === 'error' ||
                  syncStatus.pendingCount > 0) && (
                  <button
                    type="button"
                    onClick={retryCloudSync}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/14 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-200/50 dark:hover:bg-white/8"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Retry Sync
                  </button>
                )}
                <button
                  type="button"
                  onClick={signOutAccount}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-red-500/35 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-500/10"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={signInGoogle}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#159D91] dark:bg-[#36D6C4] text-white dark:text-[#080D18] text-xs font-semibold hover:opacity-90"
              >
                <LogIn className="w-4 h-4" />
                Sign in with Google
              </button>
            )}
          </div>
        </div>

        <div className="pt-3 border-t border-slate-200/60 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
          <span>
            Uses Firebase Spark free plan only (Google Sign-In + Cloud Firestore). Zero billing, no
            paid storage, and your local browser backup is never overwritten without confirmation.
          </span>
          <a
            href={FIREBASE_CONSOLE_DATA_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[#527FD1] dark:text-[#75A7FF] font-medium hover:underline shrink-0"
          >
            <span>Firestore Console</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </GlassCard>

      {/* Profile & Avatar Cropper */}
      <GlassCard padding="lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200/60 dark:border-white/10">
          <div className="flex items-center gap-4">
            {state.user.avatarUrl ? (
              <img
                src={state.user.avatarUrl}
                alt={state.user.name}
                className="w-16 h-16 rounded-2xl object-cover border border-white/25 shrink-0"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="w-16 h-16 rounded-2xl bg-slate-200/75 dark:bg-white/10 border border-slate-300/60 dark:border-white/15 flex items-center justify-center shrink-0">
                <UserRound className="w-7 h-7 text-slate-600 dark:text-slate-300" />
              </div>
            )}
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                Profile & Personal Targets
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Avatars are cropped and compressed locally (256×256 JPEG, ₹0 storage cost)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setAvatarModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/14 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-200/50 dark:hover:bg-white/8"
            >
              <Camera className="w-3.5 h-3.5 text-[#159D91] dark:text-[#36D6C4]" />
              {state.user.avatarUrl ? 'Change Photo' : 'Upload Photo'}
            </button>
            {state.user.avatarUrl && (
              <button
                type="button"
                onClick={removeAvatar}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-red-500/35 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-500/10"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remove
              </button>
            )}
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>Display Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={inputCls}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className={labelCls}>Role / Focus</label>
              <input
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Daily Study Target (hrs)</label>
              <input
                type="number"
                step="0.5"
                min="0.5"
                value={studyTarget}
                onChange={(e) => setStudyTarget(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Weekly Workouts Target</label>
              <input
                type="number"
                min="1"
                max="14"
                value={workoutTarget}
                onChange={(e) => setWorkoutTarget(e.target.value)}
                className={inputCls}
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="px-5 py-2.5 text-xs font-semibold rounded-xl bg-[#159D91] dark:bg-[#36D6C4] text-white dark:text-[#080D18] hover:opacity-90"
            >
              Save Profile
            </button>
          </div>
        </form>
      </GlassCard>

      {/* Appearance & Regional */}
      <GlassCard padding="lg" className="space-y-5">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          Appearance & Regional Preferences
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Theme</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setTheme('light')}
                className={`h-10 px-3 rounded-xl border text-xs font-medium flex items-center justify-center gap-2 transition-colors ${
                  state.user.theme === 'light'
                    ? 'border-[#159D91] bg-[#159D91]/10 text-[#159D91]'
                    : 'border-slate-200 dark:border-white/14 text-slate-600 dark:text-slate-300'
                }`}
              >
                <Sun className="w-4 h-4" />
                Light
              </button>
              <button
                type="button"
                onClick={() => setTheme('dark')}
                className={`h-10 px-3 rounded-xl border text-xs font-medium flex items-center justify-center gap-2 transition-colors ${
                  state.user.theme === 'dark'
                    ? 'border-[#36D6C4] bg-[#36D6C4]/15 text-[#36D6C4]'
                    : 'border-slate-200 dark:border-white/14 text-slate-600 dark:text-slate-300'
                }`}
              >
                <Moon className="w-4 h-4" />
                Dark
              </button>
            </div>
          </div>

          <div>
            <label className={labelCls}>Preferred Currency</label>
            <select
              value={state.user.currency}
              onChange={(e) => updateUser({ currency: e.target.value as CurrencyCode })}
              className={`${inputCls} bg-white dark:bg-[#101827]`}
            >
              <option value="INR">INR (₹)</option>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
              <option value="JPY">JPY (¥)</option>
              <option value="AUD">AUD (A$)</option>
            </select>
          </div>

          <div>
            <label className={labelCls}>Time Zone</label>
            <select
              value={state.user.timezone}
              onChange={(e) => updateUser({ timezone: e.target.value })}
              className={`${inputCls} bg-white dark:bg-[#101827]`}
            >
              <option value={state.user.timezone}>{state.user.timezone}</option>
              <option value="Asia/Kolkata">Asia/Kolkata</option>
              <option value="UTC">UTC</option>
              <option value="America/New_York">America/New_York</option>
              <option value="America/Los_Angeles">America/Los_Angeles</option>
              <option value="Europe/London">Europe/London</option>
              <option value="Asia/Tokyo">Asia/Tokyo</option>
            </select>
          </div>

          <div>
            <label className={labelCls}>Week Starts On</label>
            <select
              value={state.user.weekStart}
              onChange={(e) => updateUser({ weekStart: e.target.value as WeekStartDay })}
              className={`${inputCls} bg-white dark:bg-[#101827]`}
            >
              <option value="monday">Monday</option>
              <option value="sunday">Sunday</option>
            </select>
          </div>
        </div>
      </GlassCard>

      {/* Notifications & Privacy */}
      <GlassCard padding="lg" className="space-y-4">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-[#159D91] dark:text-[#36D6C4]" />
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Notifications & Privacy
          </h2>
        </div>

        <div className="divide-y divide-slate-200/60 dark:divide-white/10">
          {[
            {
              key: 'habitReminders' as const,
              title: 'ABINOV BUILDS Habit Alerts',
              desc: 'Show unlogged daily habit reminders in the topbar notification tray.',
            },
            {
              key: 'taskDeadlines' as const,
              title: 'Overdue Task Warnings',
              desc: 'Highlight tasks past their due date in notifications.',
            },
            {
              key: 'budgetAlerts' as const,
              title: 'Budget Threshold Alerts',
              desc: 'Warn when monthly or category spending crosses 80%.',
            },
            {
              key: 'dailySummary' as const,
              title: 'Daily Completion Summary',
              desc: 'Include progress messages on the main Dashboard.',
            },
          ].map((item) => (
            <label
              key={item.key}
              className="py-3 flex items-center justify-between gap-4 cursor-pointer"
            >
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-white">{item.title}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">{item.desc}</p>
              </div>
              <input
                type="checkbox"
                checked={state.user.notifications[item.key]}
                onChange={(e) =>
                  updateUser({
                    notifications: {
                      ...state.user.notifications,
                      [item.key]: e.target.checked,
                    },
                  })
                }
                className="w-4 h-4 accent-[#159D91]"
              />
            </label>
          ))}

          <label className="py-3 flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-white">
                Financial Privacy Mask
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Hide currency amounts across Dashboard, Finance, and Analytics views.
              </p>
            </div>
            <input
              type="checkbox"
              checked={state.user.privacyMode}
              onChange={(e) => updateUser({ privacyMode: e.target.checked })}
              className="w-4 h-4 accent-[#159D91]"
            />
          </label>
        </div>
      </GlassCard>

      {/* Data Backup, Optional Demo & Workspace Reset */}
      <GlassCard padding="lg" className="space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#527FD1] dark:text-[#75A7FF]" />
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Backup, Sample Demo & Workspace Reset
          </h2>
        </div>

        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          Export your entire LIFE OS workspace as a JSON backup at any time. New accounts start
          completely empty by default; if you want to explore sample data, you can opt in below.
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            onClick={exportAllData}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/14 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-200/50 dark:hover:bg-white/8"
          >
            <Download className="w-4 h-4" />
            Export Backup (JSON)
          </button>

          <button
            type="button"
            onClick={() => setDemoConfirmOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#527FD1]/35 text-xs font-medium text-[#527FD1] dark:text-[#75A7FF] hover:bg-[#527FD1]/10"
          >
            <Sparkles className="w-4 h-4" />
            Load Sample Demo Data
          </button>

          <button
            type="button"
            onClick={() => setClearConfirmOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-red-500/35 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-500/10"
          >
            <RotateCcw className="w-4 h-4" />
            Clear Workspace
          </button>

          <div className="max-w-[180px]">
            <PWAInstallButton />
          </div>
        </div>
      </GlassCard>

      <AvatarCropperModal
        open={avatarModalOpen}
        currentAvatarUrl={state.user.avatarUrl}
        onClose={() => setAvatarModalOpen(false)}
        onSave={saveAvatar}
        onRemove={removeAvatar}
      />

      <ConfirmDialog
        open={demoConfirmOpen}
        onClose={() => setDemoConfirmOpen(false)}
        onConfirm={() => {
          void loadSampleDemoData();
        }}
        title="Load Sample Demo Data?"
        message="This will replace your current workspace items with sample tasks, ABINOV BUILDS habits, subjects, workouts, and INR transactions so you can explore the app. Download a JSON backup first if you have important records."
        confirmLabel="Load Sample Data"
      />

      <ConfirmDialog
        open={clearConfirmOpen}
        onClose={() => setClearConfirmOpen(false)}
        onConfirm={() => {
          void clearWorkspaceData();
        }}
        title="Clear Entire Workspace?"
        message="Remove all tasks, habits, goals, subjects, study logs, workouts, and transactions to start with a clean empty workspace?"
        confirmLabel="Clear Workspace"
      />
    </div>
  );
};
