import React, { useState } from 'react';
import { CloudUpload, Download, Sparkles, ShieldCheck } from 'lucide-react';
import { useLifeOS } from '../context/LifeOSContext';
import { Modal } from './Modal';

export const MigrationModal: React.FC = () => {
  const { migrationPrompt, resolveMigrationChoice, exportAllData } = useLifeOS();
  const [busy, setBusy] = useState(false);

  if (!migrationPrompt) return null;

  const { firebaseUser, localSnapshot } = migrationPrompt;
  const counts = [
    localSnapshot.tasks.length > 0 ? `${localSnapshot.tasks.length} tasks` : null,
    localSnapshot.habits.length > 0 ? `${localSnapshot.habits.length} habits` : null,
    localSnapshot.goals.length > 0 ? `${localSnapshot.goals.length} goals` : null,
    localSnapshot.subjects.length > 0 ? `${localSnapshot.subjects.length} subjects` : null,
    localSnapshot.studySessions.length > 0 ? `${localSnapshot.studySessions.length} study sessions` : null,
    localSnapshot.workouts.length > 0 ? `${localSnapshot.workouts.length} workouts` : null,
    localSnapshot.transactions.length > 0 ? `${localSnapshot.transactions.length} transactions` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const handleAction = async (choice: 'import' | 'clean') => {
    setBusy(true);
    try {
      await resolveMigrationChoice(choice);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={true}
      onClose={() => {
        /* Explicit user selection keeps local data safe */
      }}
      title="Existing Local Data Found"
      subtitle={`Signed in as ${firebaseUser.email || firebaseUser.displayName || 'Google User'}`}
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3 p-3.5 rounded-xl bg-[#159D91]/10 dark:bg-[#36D6C4]/10 border border-[#159D91]/25 dark:border-[#36D6C4]/25">
          <ShieldCheck className="w-5 h-5 text-[#159D91] dark:text-[#36D6C4] shrink-0 mt-0.5" />
          <div className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed space-y-1">
            <p className="font-semibold">
              Your local browser data has been kept completely intact.
            </p>
            <p className="text-slate-600 dark:text-slate-300">
              Detected: {counts || 'workspace settings'}. Choose whether to import these records into your private Cloud Firestore account or start a fresh empty cloud workspace.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={exportAllData}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-200/50 dark:hover:bg-white/8"
        >
          <Download className="w-4 h-4" />
          Step 1 (Recommended): Download JSON Backup First
        </button>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            disabled={busy}
            onClick={() => handleAction('import')}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#159D91] dark:bg-[#36D6C4] text-white dark:text-[#080D18] text-xs font-semibold hover:opacity-90 disabled:opacity-50"
          >
            <CloudUpload className="w-4 h-4" />
            Import Local Data to Cloud
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => handleAction('clean')}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-white/8 disabled:opacity-50"
          >
            <Sparkles className="w-4 h-4" />
            Start Clean Empty Account
          </button>
        </div>
      </div>
    </Modal>
  );
};
