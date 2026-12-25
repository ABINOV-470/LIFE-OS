import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
} from 'recharts';
import {
  BookOpen,
  Clock,
  Calendar,
  Target,
  Plus,
  Pencil,
  Trash2,
  Tag,
  Archive,
  ArchiveRestore,
} from 'lucide-react';
import { useLifeOS } from '../context/LifeOSContext';
import { GlassCard } from '../components/GlassCard';
import { KPIWidget } from '../components/KPIWidget';
import { ChartCard } from '../components/ChartCard';
import { StudyTimer } from '../components/StudyTimer';
import { Modal, ConfirmDialog } from '../components/Modal';
import { EmptyState } from '../components/EmptyState';
import { COLOR_PALETTE, IconPicker, LucideDynamicIcon } from '../components/IconPicker';
import { StudySession, Subject } from '../types/models';
import { formatDuration } from '../utils/formatters';
import { formatShortDate, getLastNDaysISO, todayISO } from '../utils/dateUtils';
import {
  getStudyBySubject,
  getStudySessionMinutes,
  getWeeklySeries,
} from '../utils/calculations';

export const StudyWorkPage: React.FC = () => {
  const {
    state,
    addStudySession,
    updateStudySession,
    deleteStudySession,
    addSubject,
    updateSubject,
    archiveSubject,
    deleteSubject,
  } = useLifeOS();

  const isDark = state.user.theme === 'dark';
  const tz = state.user.timezone || undefined;
  const today = todayISO(tz);

  const activeSubjects = useMemo(
    () => state.subjects.filter((s) => !s.archived),
    [state.subjects]
  );

  // Study Session Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<StudySession | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<StudySession | null>(null);

  const [subjectFilter, setSubjectFilter] = useState<string>('ALL');
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [customSubjectName, setCustomSubjectName] = useState('');
  const [activity, setActivity] = useState('');
  const [date, setDate] = useState(today);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:30');
  const [durationMinutes, setDurationMinutes] = useState('90');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  // Custom Subject Manager Modal
  const [subjModalOpen, setSubjModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [subjName, setSubjName] = useState('');
  const [subjCategory, setSubjCategory] = useState('Academic');
  const [subjIcon, setSubjIcon] = useState('BookOpen');
  const [subjColor, setSubjColor] = useState(COLOR_PALETTE[0]);
  const [subjError, setSubjError] = useState('');
  const [confirmDeleteSubj, setConfirmDeleteSubj] = useState<Subject | null>(null);

  const last7Set = useMemo(() => new Set(getLastNDaysISO(7, new Date(), tz)), [tz]);
  const last30Set = useMemo(() => new Set(getLastNDaysISO(30, new Date(), tz)), [tz]);

  const todayHours = useMemo(() => {
    const mins = state.studySessions
      .filter((s) => s.date === today)
      .reduce((a, s) => a + getStudySessionMinutes(s), 0);
    return Number((mins / 60).toFixed(1));
  }, [state.studySessions, today]);

  const weekHours = useMemo(() => {
    const mins = state.studySessions
      .filter((s) => last7Set.has(s.date))
      .reduce((a, s) => a + getStudySessionMinutes(s), 0);
    return Number((mins / 60).toFixed(1));
  }, [state.studySessions, last7Set]);

  const monthHours = useMemo(() => {
    const mins = state.studySessions
      .filter((s) => last30Set.has(s.date))
      .reduce((a, s) => a + getStudySessionMinutes(s), 0);
    return Number((mins / 60).toFixed(1));
  }, [state.studySessions, last30Set]);

  const consistencyPct = useMemo(() => {
    const activeDays = new Set(
      state.studySessions.filter((s) => last7Set.has(s.date)).map((s) => s.date)
    ).size;
    return Math.round((activeDays / 7) * 100);
  }, [state.studySessions, last7Set]);

  const subjectDistribution = useMemo(
    () =>
      getStudyBySubject(state, 30, new Date(), tz).map((item) => ({
        ...item,
        displaySubject: item.archived ? `${item.subject} (Archived)` : item.subject,
      })),
    [state, tz]
  );

  const weeklySeries = useMemo(() => getWeeklySeries(state), [state]);

  const subjectById = useMemo(() => {
    const map = new Map<string, Subject>();
    state.subjects.forEach((s) => map.set(s.id, s));
    return map;
  }, [state.subjects]);

  const filteredSessions = useMemo(() => {
    const list =
      subjectFilter === 'ALL'
        ? state.studySessions
        : state.studySessions.filter(
            (s) => s.subjectId === subjectFilter || s.subject === subjectFilter
          );
    return [...list].sort((a, b) => b.date.localeCompare(a.date));
  }, [state.studySessions, subjectFilter]);

  const openModal = (session?: StudySession) => {
    if (session) {
      setEditing(session);
      setSelectedSubjectId(session.subjectId || '');
      setCustomSubjectName(session.subjectId ? '' : session.subject);
      setActivity(session.activity);
      setDate(session.date);
      setStartTime(session.startTime);
      setEndTime(session.endTime);
      setDurationMinutes(String(session.durationMinutes));
      setNotes(session.notes);
    } else {
      setEditing(null);
      setSelectedSubjectId(activeSubjects[0]?.id ?? '');
      setCustomSubjectName('');
      setActivity('');
      setDate(today);
      setStartTime('09:00');
      setEndTime('10:30');
      setDurationMinutes('90');
      setNotes('');
    }
    setError('');
    setModalOpen(true);
  };

  const handleSaveSession = (e: React.FormEvent) => {
    e.preventDefault();
    const mins = Number(durationMinutes);
    if (!activity.trim() || Number.isNaN(mins) || mins <= 0) {
      setError('Enter an activity description and positive duration in minutes.');
      return;
    }

    const matchedSubj = selectedSubjectId ? subjectById.get(selectedSubjectId) : undefined;
    const finalSubjectName =
      matchedSubj?.name || customSubjectName.trim() || 'General Study';

    const payload = {
      subjectId: matchedSubj?.id ?? '',
      subject: finalSubjectName,
      activity: activity.trim(),
      date: date || today,
      startTime,
      endTime,
      durationMinutes: Math.round(mins),
      durationSeconds: Math.round(mins) * 60,
      notes: notes.trim(),
    };
    if (editing) updateStudySession(editing.id, payload);
    else addStudySession(payload);
    setModalOpen(false);
  };

  const openSubjectModal = (subj?: Subject) => {
    if (subj) {
      setEditingSubject(subj);
      setSubjName(subj.name);
      setSubjCategory(subj.category);
      setSubjIcon(subj.icon || 'BookOpen');
      setSubjColor(subj.color || COLOR_PALETTE[0]);
    } else {
      setEditingSubject(null);
      setSubjName('');
      setSubjCategory('Academic');
      setSubjIcon('BookOpen');
      setSubjColor(COLOR_PALETTE[state.subjects.length % COLOR_PALETTE.length]);
    }
    setSubjError('');
    setSubjModalOpen(true);
  };

  const handleSaveSubject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjName.trim()) {
      setSubjError('Subject name is required.');
      return;
    }
    if (editingSubject) {
      updateSubject(editingSubject.id, {
        name: subjName.trim(),
        category: subjCategory.trim() || 'General',
        icon: subjIcon,
        color: subjColor,
      });
      setEditingSubject(null);
    } else {
      addSubject({
        name: subjName.trim(),
        category: subjCategory.trim() || 'General',
        icon: subjIcon,
        color: subjColor,
        archived: false,
      });
    }
    setSubjName('');
    setSubjCategory('Academic');
    setSubjError('');
  };

  const primaryAccent = isDark ? '#36D6C4' : '#159D91';
  const secondaryAccent = isDark ? '#75A7FF' : '#527FD1';
  const gridColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.07)';
  const tickColor = isDark ? '#94A3B8' : '#64748B';
  const tooltipStyle = {
    backgroundColor: isDark ? 'rgba(16, 24, 39, 0.94)' : 'rgba(255, 255, 255, 0.95)',
    border: isDark ? '1px solid rgba(255,255,255,0.14)' : '1px solid rgba(15,23,42,0.08)',
    borderRadius: '12px',
    color: isDark ? '#F8FAFC' : '#0F172A',
    fontSize: '12px',
  };
  const barCursorStyle = {
    fill: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(15, 23, 42, 0.05)',
  };

  const inputCls =
    'w-full h-10 px-3 text-sm rounded-xl bg-white/70 dark:bg-white/6 border border-slate-200 dark:border-white/14 text-slate-900 dark:text-white focus:outline-none';
  const labelCls = 'block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5';

  const confirmDeleteLinkedCount = confirmDeleteSubj
    ? state.studySessions.filter(
        (s) => s.subjectId === confirmDeleteSubj.id || s.subject === confirmDeleteSubj.name
      ).length
    : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Academic & Deep-Work Telemetry
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Study & Work Tracker
          </h1>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => openSubjectModal()}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/14 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-white/8 whitespace-nowrap"
          >
            <Tag className="w-3.5 h-3.5" />
            Manage Subjects ({activeSubjects.length})
          </button>
          <button
            type="button"
            onClick={() => openModal()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#159D91] dark:bg-[#36D6C4] text-white dark:text-[#080D18] text-xs font-semibold hover:opacity-90 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Manual Entry
          </button>
        </div>
      </div>

      {/* Live Timestamp Stopwatch */}
      <StudyTimer onOpenManageSubjects={() => openSubjectModal()} />

      {/* Custom Subjects Quick Strip */}
      <GlassCard padding="md">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Your Study & Work Subjects
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Create custom subjects with icons and colors—archive anytime without losing analytics history.
            </p>
          </div>
          <button
            type="button"
            onClick={() => openSubjectModal()}
            className="text-xs font-semibold text-[#159D91] dark:text-[#36D6C4] hover:underline"
          >
            + Add or Edit Subjects
          </button>
        </div>

        {state.subjects.length === 0 ? (
          <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-dashed border-slate-300/80 dark:border-white/15 px-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No custom subjects added yet. Create subjects for your courses, exams, or deep-work projects.
            </p>
            <button
              type="button"
              onClick={() => openSubjectModal()}
              className="px-3.5 py-2 rounded-xl bg-[#159D91] dark:bg-[#36D6C4] text-white dark:text-[#080D18] text-xs font-semibold shrink-0"
            >
              Create First Subject
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSubjectFilter('ALL')}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                subjectFilter === 'ALL'
                  ? 'border-[#159D91] dark:border-[#36D6C4] bg-[#159D91]/15 dark:bg-[#36D6C4]/18 text-[#159D91] dark:text-[#36D6C4]'
                  : 'border-slate-200 dark:border-white/12 text-slate-600 dark:text-slate-300'
              }`}
            >
              All Sessions
            </button>
            {state.subjects.map((subj) => {
              const active = subjectFilter === subj.id;
              return (
                <button
                  key={subj.id}
                  type="button"
                  onClick={() => setSubjectFilter(active ? 'ALL' : subj.id)}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                    active
                      ? 'border-[#159D91] dark:border-[#36D6C4] bg-[#159D91]/15 dark:bg-[#36D6C4]/18 text-slate-900 dark:text-white'
                      : 'border-slate-200 dark:border-white/12 text-slate-700 dark:text-slate-200 hover:bg-slate-200/40 dark:hover:bg-white/6'
                  } ${subj.archived ? 'opacity-65' : ''}`}
                >
                  <LucideDynamicIcon
                    name={subj.icon}
                    className="w-3.5 h-3.5"
                    style={{ color: subj.color }}
                  />
                  <span>{subj.name}</span>
                  {subj.archived && (
                    <span className="text-[10px] text-slate-500 dark:text-slate-400">(Archived)</span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </GlassCard>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KPIWidget
          label="Daily Study Hours"
          value={`${todayHours}h`}
          detail={`Target: ${state.user.dailyStudyTargetHours}h/day`}
          icon={<Clock className="w-4 h-4" />}
          tone="primary"
        />
        <KPIWidget
          label="Weekly Hours"
          value={`${weekHours}h`}
          detail={`Weekly goal: ${state.user.dailyStudyTargetHours * 7}h`}
          icon={<BookOpen className="w-4 h-4" />}
          tone="secondary"
        />
        <KPIWidget
          label="Monthly Hours"
          value={`${monthHours}h`}
          detail="Past 30 days cumulative"
          icon={<Calendar className="w-4 h-4" />}
          tone="positive"
        />
        <KPIWidget
          label="Study Consistency"
          value={`${consistencyPct}%`}
          detail="Active study days this week"
          icon={<Target className="w-4 h-4" />}
          tone="primary"
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard
          title="Target vs Actual Study Hours"
          subtitle={`Daily reference target: ${state.user.dailyStudyTargetHours}h`}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={weeklySeries} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis dataKey="label" stroke={tickColor} fontSize={12} tickLine={false} axisLine={false} />
              <YAxis stroke={tickColor} fontSize={12} tickLine={false} axisLine={false} />
              <Tooltip cursor={barCursorStyle} contentStyle={tooltipStyle} />
              <ReferenceLine
                y={state.user.dailyStudyTargetHours}
                stroke={primaryAccent}
                strokeDasharray="4 4"
              />
              <Bar dataKey="studyHours" name="Hours" fill={secondaryAccent} radius={[6, 6, 0, 0]} maxBarSize={36} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard
          title="Subject-Wise Distribution"
          subtitle="Hours invested across subjects (30 days · retains archived subjects)"
        >
          {subjectDistribution.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
              Log study sessions to visualize subject allocation.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={subjectDistribution}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 10, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} />
                <XAxis type="number" stroke={tickColor} fontSize={12} tickLine={false} axisLine={false} />
                <YAxis
                  type="category"
                  dataKey="displaySubject"
                  width={145}
                  stroke={tickColor}
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip cursor={barCursorStyle} contentStyle={tooltipStyle} />
                <Bar dataKey="hours" name="Hours" fill={primaryAccent} radius={[0, 6, 6, 0]} barSize={18} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>
      </div>

      {/* Study Log History */}
      <GlassCard padding="md">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200/60 dark:border-white/10">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Recorded Study & Work Sessions
          </h2>
          <span className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
            {filteredSessions.length} entries
          </span>
        </div>

        {filteredSessions.length === 0 ? (
          <EmptyState
            icon={<BookOpen className="w-5 h-5" />}
            title="No study sessions logged"
            description="Start the focus timer above or log a completed study block manually."
            actionLabel="Log Session"
            onAction={() => openModal()}
          />
        ) : (
          <div className="divide-y divide-slate-200/50 dark:divide-white/8">
            {filteredSessions.map((s) => {
              const linkedSubject = s.subjectId ? subjectById.get(s.subjectId) : undefined;
              return (
                <div
                  key={s.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      {linkedSubject && (
                        <LucideDynamicIcon
                          name={linkedSubject.icon}
                          className="w-3.5 h-3.5 shrink-0"
                          style={{ color: linkedSubject.color }}
                        />
                      )}
                      <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                        {s.activity}
                      </p>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {linkedSubject?.name || s.subject}
                      {linkedSubject?.archived ? ' (Archived)' : ''} ·{' '}
                      <span className="font-mono-tabular">{formatShortDate(s.date)}</span> ·{' '}
                      <span className="font-mono-tabular">
                        {s.startTime}–{s.endTime}
                      </span>
                    </p>
                    {s.notes && (
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{s.notes}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-sm font-semibold font-mono-tabular text-[#159D91] dark:text-[#36D6C4]">
                      {formatDuration(getStudySessionMinutes(s))}
                    </span>
                    <button
                      type="button"
                      onClick={() => openModal(s)}
                      aria-label="Edit study session"
                      className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(s)}
                      aria-label="Delete study session"
                      className="p-2 rounded-lg text-slate-500 hover:text-red-500 dark:text-slate-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </GlassCard>

      {/* Manual Study Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Study Session' : 'Log Study / Work Session'}
      >
        <form onSubmit={handleSaveSession} className="space-y-4">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Subject or Project
              </label>
              <button
                type="button"
                onClick={() => {
                  setModalOpen(false);
                  openSubjectModal();
                }}
                className="text-[11px] font-medium text-[#159D91] dark:text-[#36D6C4] hover:underline"
              >
                + Manage Subjects
              </button>
            </div>
            {activeSubjects.length > 0 ? (
              <select
                value={selectedSubjectId}
                onChange={(e) => setSelectedSubjectId(e.target.value)}
                className={inputCls}
              >
                {activeSubjects.map((subj) => (
                  <option key={subj.id} value={subj.id}>
                    {subj.name} ({subj.category})
                  </option>
                ))}
                <option value="">Other / Custom Label</option>
              </select>
            ) : (
              <input
                type="text"
                value={customSubjectName}
                onChange={(e) => setCustomSubjectName(e.target.value)}
                placeholder="e.g., Systems Engineering or General Study"
                className={inputCls}
              />
            )}
          </div>

          {activeSubjects.length > 0 && !selectedSubjectId && (
            <div>
              <label className={labelCls}>Custom Subject Label</label>
              <input
                type="text"
                value={customSubjectName}
                onChange={(e) => setCustomSubjectName(e.target.value)}
                placeholder="e.g., Interview Prep"
                className={inputCls}
              />
            </div>
          )}

          <div>
            <label className={labelCls}>Activity</label>
            <input
              type="text"
              value={activity}
              onChange={(e) => setActivity(e.target.value)}
              placeholder="What did you work on?"
              className={inputCls}
              autoFocus
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Date</label>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Duration (minutes)</label>
              <input
                type="number"
                min="1"
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                className={inputCls}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Start Time</label>
              <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>End Time</label>
              <input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} className={inputCls} />
            </div>
          </div>
          <div>
            <label className={labelCls}>Notes</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full p-3 text-sm rounded-xl bg-white/70 dark:bg-white/6 border border-slate-200 dark:border-white/14 text-slate-900 dark:text-white"
            />
          </div>
          {error && <p className="text-xs text-red-500">{error}</p>}
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-sm rounded-xl border border-slate-200 dark:border-white/14 text-slate-700 dark:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-sm font-semibold rounded-xl bg-[#159D91] dark:bg-[#36D6C4] text-white dark:text-[#080D18]"
            >
              Save Session
            </button>
          </div>
        </form>
      </Modal>

      {/* Custom Subjects CRUD + Archive Modal */}
      <Modal
        open={subjModalOpen}
        onClose={() => {
          setEditingSubject(null);
          setSubjModalOpen(false);
        }}
        title="Manage Study & Work Subjects"
        subtitle="Customize icons, accent colors, rename subjects, or archive completed courses safely"
      >
        <div className="space-y-5">
          <form onSubmit={handleSaveSubject} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Subject Name</label>
                <input
                  type="text"
                  value={subjName}
                  onChange={(e) => setSubjName(e.target.value)}
                  placeholder="e.g., Operating Systems"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Category</label>
                <input
                  type="text"
                  value={subjCategory}
                  onChange={(e) => setSubjCategory(e.target.value)}
                  placeholder="Academic, Work, Coding..."
                  className={inputCls}
                />
              </div>
            </div>

            <div>
              <label className={labelCls}>Subject Icon & Color</label>
              <IconPicker
                selectedIcon={subjIcon}
                onSelectIcon={setSubjIcon}
                selectedColor={subjColor}
                onSelectColor={setSubjColor}
              />
            </div>

            {subjError && <p className="text-xs text-red-500">{subjError}</p>}

            <div className="flex justify-end gap-2">
              {editingSubject && (
                <button
                  type="button"
                  onClick={() => openSubjectModal()}
                  className="px-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-white/14 text-slate-700 dark:text-slate-200"
                >
                  Cancel Edit
                </button>
              )}
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#159D91] dark:bg-[#36D6C4] text-white dark:text-[#080D18]"
              >
                {editingSubject ? 'Save Subject Changes' : 'Add Subject'}
              </button>
            </div>
          </form>

          <div className="pt-4 border-t border-slate-200/60 dark:border-white/10">
            <h3 className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
              Configured Subjects ({state.subjects.length})
            </h3>
            {state.subjects.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-3">
                No subjects created yet. Add one above to link your study sessions cleanly.
              </p>
            ) : (
              <ul className="divide-y divide-slate-200/60 dark:divide-white/10 max-h-56 overflow-y-auto pr-1">
                {state.subjects.map((subj) => {
                  const sessionCount = state.studySessions.filter(
                    (s) => s.subjectId === subj.id || s.subject === subj.name
                  ).length;
                  return (
                    <li key={subj.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                          style={{ backgroundColor: `${subj.color}22`, color: subj.color }}
                        >
                          <LucideDynamicIcon name={subj.icon} className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                            {subj.name}{' '}
                            {subj.archived && (
                              <span className="text-[11px] font-normal text-slate-400">
                                (Archived)
                              </span>
                            )}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {subj.category} · {sessionCount} session(s)
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openSubjectModal(subj)}
                          aria-label={`Edit ${subj.name}`}
                          title="Edit subject"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => archiveSubject(subj.id, !subj.archived)}
                          aria-label={subj.archived ? `Restore ${subj.name}` : `Archive ${subj.name}`}
                          title={subj.archived ? 'Restore subject' : 'Archive subject (keeps analytics)'}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-[#159D91] dark:text-slate-400 dark:hover:text-[#36D6C4]"
                        >
                          {subj.archived ? (
                            <ArchiveRestore className="w-3.5 h-3.5" />
                          ) : (
                            <Archive className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteSubj(subj)}
                          aria-label={`Delete ${subj.name}`}
                          title="Delete subject"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-red-500 dark:text-slate-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        onConfirm={() => confirmDelete && deleteStudySession(confirmDelete.id)}
        title="Delete Study Session"
        message={`Remove "${confirmDelete?.activity}" from your study log?`}
      />

      <ConfirmDialog
        open={!!confirmDeleteSubj}
        onClose={() => setConfirmDeleteSubj(null)}
        onConfirm={() => confirmDeleteSubj && deleteSubject(confirmDeleteSubj.id)}
        title="Delete Subject"
        message={
          confirmDeleteLinkedCount > 0
            ? `"${confirmDeleteSubj?.name}" has ${confirmDeleteLinkedCount} logged study session(s). Past session records will stay intact in your analytics, or you can Archive it instead to hide it cleanly from selectors. Delete permanently?`
            : `Delete subject "${confirmDeleteSubj?.name}"?`
        }
        confirmLabel="Delete Subject"
      />
    </div>
  );
};
