import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Dumbbell, Flame, Clock, Target, Plus, Pencil, Trash2 } from 'lucide-react';
import { useLifeOS } from '../context/LifeOSContext';
import { GlassCard } from '../components/GlassCard';
import { KPIWidget } from '../components/KPIWidget';
import { ChartCard } from '../components/ChartCard';
import { Modal, ConfirmDialog } from '../components/Modal';
import { EmptyState } from '../components/EmptyState';
import { Workout, WorkoutCategory } from '../types/models';
import { formatDuration } from '../utils/formatters';
import { formatShortDate, getLastNDaysISO, todayISO } from '../utils/dateUtils';
import { getFitnessMetrics } from '../utils/calculations';

const CATEGORIES: WorkoutCategory[] = [
  'Gym',
  'Running',
  'Walking',
  'Cycling',
  'Sports',
  'Yoga',
  'Custom',
];

const COLORS_DARK = ['#36D6C4', '#75A7FF', '#34D399', '#FBBF24', '#9B7BFF', '#F87171', '#A3E635'];
const COLORS_LIGHT = ['#159D91', '#527FD1', '#16A34A', '#D97706', '#7C5CFA', '#DC2626', '#65A30D'];

export const FitnessPage: React.FC = () => {
  const { state, addWorkout, updateWorkout, deleteWorkout } = useLifeOS();
  const isDark = state.user.theme === 'dark';
  const tz = state.user.timezone || undefined;
  const today = todayISO(tz);

  const [catFilter, setCatFilter] = useState<string>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Workout | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Workout | null>(null);

  const [activityName, setActivityName] = useState('');
  const [category, setCategory] = useState<WorkoutCategory>('Gym');
  const [durationMinutes, setDurationMinutes] = useState('45');
  const [date, setDate] = useState(today);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  const fitnessMetrics = useMemo(
    () => getFitnessMetrics(state.workouts, state.user.weeklyWorkoutTarget, new Date(), tz),
    [state.workouts, state.user.weeklyWorkoutTarget, tz]
  );

  const last30Set = useMemo(() => new Set(getLastNDaysISO(30, new Date(), tz)), [tz]);

  const categoryBreakdown = useMemo(() => {
    const map: Record<string, number> = {};
    state.workouts
      .filter((w) => last30Set.has(w.date))
      .forEach((w) => {
        map[w.category] = (map[w.category] ?? 0) + Math.max(0, w.durationMinutes);
      });
    return Object.entries(map)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [state.workouts, last30Set]);

  const weeklyTrendData = useMemo(() => {
    const days = getLastNDaysISO(14, new Date(), tz);
    return days.map((iso) => {
      const mins = state.workouts
        .filter((w) => w.date === iso)
        .reduce((a, w) => a + Math.max(0, w.durationMinutes), 0);
      return { date: iso.slice(5), minutes: mins };
    });
  }, [state.workouts, tz]);

  const filteredWorkouts = useMemo(() => {
    const base =
      catFilter === 'All'
        ? state.workouts
        : state.workouts.filter((w) => w.category === catFilter);
    return [...base].sort((a, b) => b.date.localeCompare(a.date));
  }, [state.workouts, catFilter]);

  const openModal = (w?: Workout) => {
    if (w) {
      setEditing(w);
      setActivityName(w.activityName);
      setCategory(w.category);
      setDurationMinutes(String(w.durationMinutes));
      setDate(w.date);
      setNotes(w.notes);
    } else {
      setEditing(null);
      setActivityName('');
      setCategory('Gym');
      setDurationMinutes('45');
      setDate(today);
      setNotes('');
    }
    setError('');
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const mins = Number(durationMinutes);
    if (!activityName.trim() || Number.isNaN(mins) || mins <= 0) {
      setError('Enter an activity name and positive duration.');
      return;
    }
    const payload = {
      activityName: activityName.trim(),
      category,
      durationMinutes: Math.round(mins),
      date: date || today,
      notes: notes.trim(),
    };
    if (editing) updateWorkout(editing.id, payload);
    else addWorkout(payload);
    setModalOpen(false);
  };

  const primaryAccent = isDark ? '#36D6C4' : '#159D91';
  const gridColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.07)';
  const tickColor = isDark ? '#94A3B8' : '#64748B';
  const pieColors = isDark ? COLORS_DARK : COLORS_LIGHT;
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Physical Conditioning & Movement
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Fitness Tracker
          </h1>
        </div>
        <button
          type="button"
          onClick={() => openModal()}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#159D91] dark:bg-[#36D6C4] text-white dark:text-[#080D18] text-xs font-semibold hover:opacity-90 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Log Activity
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KPIWidget
          label="Weekly Frequency"
          value={`${fitnessMetrics.weeklyCount}/${state.user.weeklyWorkoutTarget}`}
          detail="Sessions in the last 7 days"
          icon={<Dumbbell className="w-4 h-4" />}
          tone="primary"
        />
        <KPIWidget
          label="Monthly Duration"
          value={formatDuration(fitnessMetrics.totalMonthlyMinutes)}
          detail={`${fitnessMetrics.monthlyCount} sessions in 30 days`}
          icon={<Clock className="w-4 h-4" />}
          tone="secondary"
        />
        <KPIWidget
          label="Weekly Target Progress"
          value={`${fitnessMetrics.weeklyGoalPct}%`}
          detail="Towards weekly training target"
          icon={<Target className="w-4 h-4" />}
          tone="positive"
        />
        <KPIWidget
          label="Top Category"
          value={categoryBreakdown[0]?.name ?? '—'}
          detail={
            categoryBreakdown[0] ? `${formatDuration(categoryBreakdown[0].value)} this month` : 'No logs'
          }
          icon={<Flame className="w-4 h-4" />}
          tone="warning"
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard
          title="14-Day Activity Duration"
          subtitle="Active training minutes per day"
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={weeklyTrendData} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis dataKey="date" stroke={tickColor} fontSize={11} tickLine={false} axisLine={false} />
              <YAxis stroke={tickColor} fontSize={12} tickLine={false} axisLine={false} />
              <Tooltip cursor={barCursorStyle} contentStyle={tooltipStyle} />
              <Bar dataKey="minutes" name="Minutes" fill={primaryAccent} radius={[6, 6, 0, 0]} maxBarSize={28} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard
          title="Category Breakdown"
          subtitle="Training mix over the last 30 days"
        >
          {categoryBreakdown.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
              Log workouts to view category breakdown.
            </div>
          ) : (
            <div className="h-full flex flex-col sm:flex-row items-center gap-4">
              <div className="w-full sm:w-1/2 h-48 sm:h-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryBreakdown}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={72}
                      paddingAngle={3}
                    >
                      {categoryBreakdown.map((entry, idx) => (
                        <Cell key={entry.name} fill={pieColors[idx % pieColors.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="w-full sm:w-1/2 space-y-2">
                {categoryBreakdown.map((item, idx) => (
                  <div key={item.name} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-sm"
                        style={{ backgroundColor: pieColors[idx % pieColors.length] }}
                      />
                      <span className="text-slate-700 dark:text-slate-200">{item.name}</span>
                    </div>
                    <span className="font-mono-tabular text-slate-900 dark:text-white">
                      {formatDuration(item.value)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </ChartCard>
      </div>

      {/* Workout Log */}
      <GlassCard padding="md">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200/60 dark:border-white/10">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Workout History
          </h2>
          <div className="flex flex-wrap gap-1 p-1 rounded-xl bg-slate-200/60 dark:bg-white/6">
            {['All', ...CATEGORIES].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCatFilter(cat)}
                className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                  catFilter === cat
                    ? 'bg-white dark:bg-[#101827] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {filteredWorkouts.length === 0 ? (
          <EmptyState
            icon={<Dumbbell className="w-5 h-5" />}
            title="No workouts recorded yet"
            description="Log a gym session, run, walk, cycling ride, sport, or yoga flow to start tracking."
            actionLabel="Log First Workout"
            onAction={() => openModal()}
          />
        ) : (
          <div className="divide-y divide-slate-200/50 dark:divide-white/8">
            {filteredWorkouts.map((w) => (
              <div
                key={w.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-white">
                    {w.activityName}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {w.category} · <span className="font-mono-tabular">{formatShortDate(w.date)}</span>
                  </p>
                  {w.notes && (
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{w.notes}</p>
                  )}
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-sm font-semibold font-mono-tabular text-[#159D91] dark:text-[#36D6C4]">
                    {formatDuration(w.durationMinutes)}
                  </span>
                  <button
                    type="button"
                    onClick={() => openModal(w)}
                    aria-label="Edit workout"
                    className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(w)}
                    aria-label="Delete workout"
                    className="p-2 rounded-lg text-slate-500 hover:text-red-500 dark:text-slate-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </GlassCard>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Workout' : 'Log Fitness Activity'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className={labelCls}>Activity Name</label>
            <input
              type="text"
              value={activityName}
              onChange={(e) => setActivityName(e.target.value)}
              placeholder="e.g., Morning 5K Tempo Run"
              className={inputCls}
              autoFocus
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className={labelCls}>Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as WorkoutCategory)}
                className={inputCls}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Duration (min)</label>
              <input
                type="number"
                min="1"
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Date</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className={inputCls}
              />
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
              Save Activity
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        onConfirm={() => confirmDelete && deleteWorkout(confirmDelete.id)}
        title="Delete Workout"
        message={`Remove "${confirmDelete?.activityName}" from your fitness log?`}
      />
    </div>
  );
};
