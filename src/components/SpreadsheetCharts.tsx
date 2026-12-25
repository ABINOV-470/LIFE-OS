import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
  Legend,
} from 'recharts';
import { ChartCard } from './ChartCard';
import { Task } from '../types/models';
import { getDayLabel, formatShortDate } from '../utils/dateUtils';
import {
  SPREADSHEET_HOURS,
  TIME_BLOCK_META,
  getSpreadsheetCellState,
  getTaskHourSlot,
} from '../utils/spreadsheetUtils';

interface SpreadsheetChartsProps {
  scope: 'day' | 'week';
  weekDates: string[];
  activeDayIso: string;
  tasks: Task[];
  todayIso: string;
  nowMinutes: number;
  isDark: boolean;
}

export const SpreadsheetCharts: React.FC<SpreadsheetChartsProps> = ({
  scope,
  weekDates,
  activeDayIso,
  tasks,
  todayIso,
  nowMinutes,
  isDark,
}) => {
  // Jewel-toned semantic palette tuned for both light & dark modes
  const finishedColor = isDark ? '#10B981' : '#059669'; // Emerald green
  const scheduledColor = isDark ? '#FBBF24' : '#D97706'; // Rich amber gold
  const unfinishedColor = isDark ? '#FB7185' : '#E11D48'; // Refined rose crimson
  const densityAccent = isDark ? '#36D6C4' : '#0D9488'; // Signature LIFE OS teal
  const gridColor = isDark ? 'rgba(255,255,255,0.07)' : 'rgba(15,23,42,0.06)';
  const tickColor = isDark ? '#94A3B8' : '#64748B';

  const tooltipStyle = {
    backgroundColor: isDark ? 'rgba(15, 23, 42, 0.96)' : 'rgba(255, 255, 255, 0.98)',
    border: isDark ? '1px solid rgba(255,255,255,0.14)' : '1px solid rgba(15,23,42,0.1)',
    borderRadius: '12px',
    color: isDark ? '#F8FAFC' : '#0F172A',
    fontSize: '12px',
    boxShadow: isDark
      ? '0 12px 32px rgba(0,0,0,0.45)'
      : '0 12px 28px rgba(15,23,42,0.12)',
  };

  const barCursorStyle = {
    fill: isDark ? 'rgba(255, 255, 255, 0.055)' : 'rgba(15, 23, 42, 0.045)',
  };

  const breakdownData = useMemo(() => {
    if (scope === 'day') {
      return TIME_BLOCK_META.map((b) => {
        const subset = tasks.filter((t) => t.timeBlock === b.id);
        let finished = 0;
        let scheduled = 0;
        let unfinished = 0;
        subset.forEach((t) => {
          const cs = getSpreadsheetCellState(t, todayIso, nowMinutes);
          if (cs === 'finished') finished += 1;
          else if (cs === 'scheduled') scheduled += 1;
          else if (cs === 'unfinished') unfinished += 1;
        });
        return {
          name: b.label,
          finished,
          scheduled,
          unfinished,
        };
      });
    }

    return weekDates.map((d) => {
      const subset = tasks.filter((t) => t.dueDate === d);
      let finished = 0;
      let scheduled = 0;
      let unfinished = 0;
      subset.forEach((t) => {
        const cs = getSpreadsheetCellState(t, todayIso, nowMinutes);
        if (cs === 'finished') finished += 1;
        else if (cs === 'scheduled') scheduled += 1;
        else if (cs === 'unfinished') unfinished += 1;
      });
      return {
        name: getDayLabel(d),
        dateLabel: formatShortDate(d),
        finished,
        scheduled,
        unfinished,
      };
    });
  }, [scope, tasks, weekDates, todayIso, nowMinutes]);

  const statusMix = useMemo(() => {
    let finished = 0;
    let unfinished = 0;
    let scheduled = 0;
    tasks.forEach((t) => {
      const cs = getSpreadsheetCellState(t, todayIso, nowMinutes);
      if (cs === 'finished') finished += 1;
      else if (cs === 'unfinished') unfinished += 1;
      else if (cs === 'scheduled') scheduled += 1;
    });
    const total = finished + unfinished + scheduled;
    return {
      total,
      completionPct: total > 0 ? Math.round((finished / total) * 100) : 0,
      items: [
        { name: 'Finished', value: finished, color: finishedColor },
        { name: 'Scheduled', value: scheduled, color: scheduledColor },
        { name: 'Unfinished', value: unfinished, color: unfinishedColor },
      ].filter((x) => x.value > 0),
    };
  }, [tasks, todayIso, nowMinutes, finishedColor, scheduledColor, unfinishedColor]);

  const hourlyDensityData = useMemo(() => {
    return SPREADSHEET_HOURS.map((slot) => {
      const inHour = tasks.filter(
        (t) => t.status !== 'Cancelled' && getTaskHourSlot(t) === slot.hour
      );
      const done = inHour.filter((t) => t.status === 'Completed').length;
      const displayHour = slot.hour % 12 === 0 ? 12 : slot.hour % 12;
      const suffix = slot.hour >= 12 ? 'p' : 'a';
      return {
        label: `${displayHour}${suffix}`,
        fullLabel: slot.label,
        total: inHour.length,
        done,
      };
    });
  }, [tasks]);

  return (
    <div className="no-print grid grid-cols-1 lg:grid-cols-3 gap-5">
      {/* 1. Execution Breakdown Stacked Bar Chart */}
      <ChartCard
        title={
          scope === 'day'
            ? `Block Breakdown (${formatShortDate(activeDayIso)})`
            : 'Weekly Execution Breakdown'
        }
        subtitle={
          scope === 'day'
            ? 'Finished, scheduled, and unfinished by time block'
            : 'Daily task completion stacked by status'
        }
        heightClass="h-60"
      >
        {statusMix.total === 0 ? (
          <div className="h-full flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
            Schedule tasks in this {scope} to visualize execution breakdown.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={breakdownData}
              margin={{ top: 8, right: 8, left: -22, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis
                dataKey="name"
                stroke={tickColor}
                fontSize={11}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                allowDecimals={false}
                stroke={tickColor}
                fontSize={11}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip cursor={barCursorStyle} contentStyle={tooltipStyle} />
              <Legend
                iconType="circle"
                iconSize={8}
                wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }}
              />
              <Bar
                dataKey="finished"
                name="Finished"
                stackId="a"
                fill={finishedColor}
                radius={[0, 0, 0, 0]}
                maxBarSize={32}
              />
              <Bar
                dataKey="scheduled"
                name="Scheduled"
                stackId="a"
                fill={scheduledColor}
                radius={[0, 0, 0, 0]}
                maxBarSize={32}
              />
              <Bar
                dataKey="unfinished"
                name="Unfinished"
                stackId="a"
                fill={unfinishedColor}
                radius={[6, 6, 0, 0]}
                maxBarSize={32}
              />
            </BarChart>
          </ResponsiveContainer>
        )}
      </ChartCard>

      {/* 2. Status Mix Donut Chart */}
      <ChartCard
        title={scope === 'day' ? 'Today’s Status Split' : 'Weekly Status Split'}
        subtitle="Proportional view of completion health"
        heightClass="h-60"
      >
        {statusMix.total === 0 ? (
          <div className="h-full flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
            No active tasks recorded in this period yet.
          </div>
        ) : (
          <div className="h-full flex items-center gap-3">
            <div className="relative w-1/2 h-full min-w-[140px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusMix.items}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={74}
                    paddingAngle={4}
                    strokeWidth={0}
                  >
                    {statusMix.items.map((item) => (
                      <Cell key={item.name} fill={item.color} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-xl font-bold font-mono-tabular text-slate-900 dark:text-white leading-none">
                  {statusMix.completionPct}%
                </span>
                <span className="mt-1 text-[10px] font-medium text-slate-500 dark:text-slate-400">
                  Finished
                </span>
              </div>
            </div>

            <div className="flex-1 space-y-2.5 pr-1">
              {[
                { label: 'Finished', color: finishedColor, stateKey: 'finished' },
                { label: 'Scheduled', color: scheduledColor, stateKey: 'scheduled' },
                { label: 'Unfinished', color: unfinishedColor, stateKey: 'unfinished' },
              ].map((row) => {
                const count =
                  statusMix.items.find((x) => x.name === row.label)?.value ?? 0;
                const pct =
                  statusMix.total > 0
                    ? Math.round((count / statusMix.total) * 100)
                    : 0;
                return (
                  <div key={row.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2 text-slate-700 dark:text-slate-200 font-medium">
                        <span
                          className="w-2.5 h-2.5 rounded-sm shrink-0"
                          style={{ backgroundColor: row.color }}
                        />
                        {row.label}
                      </span>
                      <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                        {count} <span className="text-slate-400 font-normal">({pct}%)</span>
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-200/80 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500 ease-out"
                        style={{ width: `${pct}%`, backgroundColor: row.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </ChartCard>

      {/* 3. Hourly Focus Density Curve */}
      <ChartCard
        title="Hourly Workload Curve"
        subtitle="Task density from 6 AM to 10 PM"
        heightClass="h-60"
      >
        {statusMix.total === 0 ? (
          <div className="h-full flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
            Add timed tasks to discover peak workload hours.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={hourlyDensityData}
              margin={{ top: 10, right: 8, left: -24, bottom: 0 }}
            >
              <defs>
                <linearGradient id="sheetTotalGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={densityAccent} stopOpacity={0.38} />
                  <stop offset="95%" stopColor={densityAccent} stopOpacity={0.0} />
                </linearGradient>
                <linearGradient id="sheetDoneGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={finishedColor} stopOpacity={0.35} />
                  <stop offset="95%" stopColor={finishedColor} stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis
                dataKey="label"
                stroke={tickColor}
                fontSize={10}
                tickLine={false}
                axisLine={false}
                interval={1}
              />
              <YAxis
                allowDecimals={false}
                stroke={tickColor}
                fontSize={11}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                contentStyle={tooltipStyle}
                labelFormatter={(_, payload) =>
                  payload?.[0]?.payload?.fullLabel || ''
                }
              />
              <Legend
                iconType="circle"
                iconSize={8}
                wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }}
              />
              <Area
                type="monotone"
                dataKey="total"
                name="Total Tasks"
                stroke={densityAccent}
                strokeWidth={2}
                fill="url(#sheetTotalGrad)"
              />
              <Area
                type="monotone"
                dataKey="done"
                name="Finished"
                stroke={finishedColor}
                strokeWidth={2}
                fill="url(#sheetDoneGrad)"
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </ChartCard>
    </div>
  );
};
