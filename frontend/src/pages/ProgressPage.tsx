import { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EmptyState } from '../components/EmptyState';
import { ErrorBanner } from '../components/ErrorBanner';
import { DashboardSkeleton } from '../components/Skeletons';
import { dashboardApi, extractApiError } from '../services/api';
import type { DashboardData, NavView } from '../types';
import { formatDuration, getTodayIso } from '../utils/date';

interface ProgressPageProps {
  refreshKey: number;
  onNavigate: (view: NavView) => void;
}

interface CustomTooltipProps {
  active?: boolean;
  label?: string;
  payload?: Array<{
    name?: string;
    value?: number;
    color?: string;
    payload?: { shortDate?: string };
  }>;
}

function WeeklyTooltip({ active, label, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const shortDate = payload[0]?.payload?.shortDate;
  return (
    <div className="rounded-lg border border-[#DCE6F4] bg-white px-3.5 py-2.5 text-xs shadow-xs">
      <p className="font-display font-semibold text-[#0F172A]">
        {label}
        {shortDate ? ` · ${shortDate}` : ''}
      </p>
      <div className="mt-1.5 space-y-1">
        {payload.map((entry) => (
          <div key={entry.name} className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-1.5 text-[#475569]">
              <span
                className="h-2 w-2 rounded-[2px]"
                style={{ backgroundColor: entry.color }}
              />
              {entry.name}
            </span>
            <span className="font-semibold text-[#0F172A] tabular-nums">{entry.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function StatusTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0];
  return (
    <div className="rounded-lg border border-[#DCE6F4] bg-white px-3 py-2 text-xs shadow-xs">
      <span className="font-medium text-[#0F172A]">{item.name}: </span>
      <span className="font-semibold text-[#0F172A] tabular-nums">{item.value}</span>
    </div>
  );
}

export function ProgressPage({ refreshKey, onNavigate }: ProgressPageProps) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [weeklyMetric, setWeeklyMetric] = useState<'tasks' | 'hours'>('tasks');

  const todayIso = getTodayIso();

  const loadAnalytics = useCallback(async () => {
    setError(null);
    try {
      const summary = await dashboardApi.getSummary(todayIso);
      setData(summary);
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [todayIso]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics, refreshKey]);

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0F172A]">
          Progress Tracker
        </h1>
        <DashboardSkeleton />
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="space-y-4">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0F172A]">
          Progress Tracker
        </h1>
        <ErrorBanner message={error} onRetry={loadAnalytics} />
      </div>
    );
  }

  if (!data) return null;

  const { stats, weeklyProductivity, statusBreakdown, subjectBreakdown, priorityBreakdown } = data;
  const nonZeroStatuses = statusBreakdown.filter((item) => item.value > 0);
  const weeklyCompletedTotal = weeklyProductivity.reduce((acc, d) => acc + d.tasksCompleted, 0);
  const weeklyStudyMinutes = weeklyProductivity.reduce((acc, d) => acc + d.studyMinutes, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0F172A] sm:text-[28px]">
            Progress Tracker
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Monitor completion trends, weekly productivity, and workload balance across subjects
          </p>
        </div>
      </div>

      {error ? <ErrorBanner message={error} onRetry={loadAnalytics} /> : null}

      {/* Top 4-metric summary strip */}
      <section className="grid grid-cols-2 overflow-hidden rounded-xl border border-[#E2E8F0] bg-white lg:grid-cols-4">
        <div className="border-r border-b border-[#EDF2F8] p-5 sm:p-6 lg:border-b-0">
          <p className="text-xs font-medium text-[#475569]">Completion rate</p>
          <p className="mt-2 font-display text-3xl font-semibold tracking-tight text-[#5B46D9] tabular-nums">
            {stats.completionPercentage}%
          </p>
          <p className="mt-1 text-xs text-[#64748B] tabular-nums">
            {stats.completedTasks} of {stats.totalTasks} tasks finished
          </p>
        </div>
        <div className="border-b border-[#EDF2F8] p-5 sm:p-6 lg:border-r lg:border-b-0">
          <p className="text-xs font-medium text-[#475569]">Completed (last 7 days)</p>
          <p className="mt-2 font-display text-3xl font-semibold tracking-tight text-[#0F172A] tabular-nums">
            {weeklyCompletedTotal}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">Tasks finished this week</p>
        </div>
        <div className="border-r border-[#EDF2F8] p-5 sm:p-6">
          <p className="text-xs font-medium text-[#475569]">Study time (last 7 days)</p>
          <p className="mt-2 font-display text-3xl font-semibold tracking-tight text-[#155A96] tabular-nums">
            {formatDuration(weeklyStudyMinutes)}
          </p>
          <p className="mt-1 text-xs text-[#64748B] tabular-nums">
            {formatDuration(stats.totalStudyMinutesLogged)} logged total
          </p>
        </div>
        <div className="p-5 sm:p-6">
          <p className="text-xs font-medium text-[#475569]">Remaining tasks</p>
          <p className="mt-2 font-display text-3xl font-semibold tracking-tight text-[#0F172A] tabular-nums">
            {stats.pendingTasks}
          </p>
          <p className="mt-1 text-xs text-[#64748B] tabular-nums">
            {stats.overdueTasks > 0 ? `${stats.overdueTasks} overdue` : 'None overdue'}
          </p>
        </div>
      </section>

      {/* Row 1: Weekly productivity + Status donut */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-6 lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-[#0F172A]">
                Weekly productivity
              </h2>
              <p className="mt-0.5 text-xs text-[#475569]">
                {weeklyMetric === 'tasks'
                  ? 'Tasks completed versus tasks due over the past 7 days'
                  : 'Completed study hours logged per day over the past 7 days'}
              </p>
            </div>
            <div
              role="group"
              aria-label="Weekly productivity metric"
              className="inline-flex items-center gap-1 rounded-lg bg-[#F1F6FC] p-1"
            >
              <button
                type="button"
                onClick={() => setWeeklyMetric('tasks')}
                aria-pressed={weeklyMetric === 'tasks'}
                className={`min-h-[30px] rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                  weeklyMetric === 'tasks'
                    ? 'bg-white text-[#3E2CA6] shadow-xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                Tasks
              </button>
              <button
                type="button"
                onClick={() => setWeeklyMetric('hours')}
                aria-pressed={weeklyMetric === 'hours'}
                className={`min-h-[30px] rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                  weeklyMetric === 'hours'
                    ? 'bg-white text-[#3E2CA6] shadow-xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                Study hours
              </button>
            </div>
          </div>

          <div className="mt-6 h-[260px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              {weeklyMetric === 'tasks' ? (
                <BarChart
                  data={weeklyProductivity}
                  margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
                  barGap={6}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EDF2F8" />
                  <XAxis
                    dataKey="day"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#475569', fontSize: 12 }}
                  />
                  <YAxis
                    allowDecimals={false}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#64748B', fontSize: 12 }}
                  />
                  <Tooltip content={<WeeklyTooltip />} cursor={{ fill: '#F1F6FC' }} />
                  <Bar
                    dataKey="tasksCompleted"
                    name="Completed"
                    fill="#5B46D9"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={26}
                  />
                  <Bar
                    dataKey="tasksDue"
                    name="Due"
                    fill="#9BC8F2"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={26}
                  />
                </BarChart>
              ) : (
                <BarChart
                  data={weeklyProductivity}
                  margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EDF2F8" />
                  <XAxis
                    dataKey="day"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#475569', fontSize: 12 }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#64748B', fontSize: 12 }}
                    unit="h"
                  />
                  <Tooltip content={<WeeklyTooltip />} cursor={{ fill: '#F1F6FC' }} />
                  <Bar
                    dataKey="studyHours"
                    name="Study hours"
                    fill="#2589D8"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={32}
                  />
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-xl border border-[#E2E8F0] bg-white p-6 lg:col-span-5">
          <h2 className="font-display text-base font-semibold text-[#0F172A]">
            Completed vs pending
          </h2>
          <p className="mt-0.5 text-xs text-[#475569]">Current breakdown of all tracked tasks</p>

          {stats.totalTasks === 0 ? (
            <EmptyState
              compact
              title="No task data yet"
              description="Add tasks to view your completion and status distribution."
              actionLabel="Go to tasks"
              onAction={() => onNavigate('tasks')}
            />
          ) : (
            <div className="mt-4 flex flex-col items-center">
              <div className="relative h-[200px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={nonZeroStatuses}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={84}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {nonZeroStatuses.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip content={<StatusTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-display text-2xl font-semibold text-[#0F172A] tabular-nums">
                    {stats.completionPercentage}%
                  </span>
                  <span className="text-xs text-[#475569]">Done</span>
                </div>
              </div>

              <dl className="mt-2 grid w-full grid-cols-2 gap-x-6 gap-y-2.5 border-t border-[#EDF2F8] pt-4 text-xs">
                {statusBreakdown.map((item) => (
                  <div key={item.name} className="flex items-center justify-between gap-2">
                    <dt className="inline-flex items-center gap-2 text-[#475569]">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-[2px]"
                        style={{ backgroundColor: item.color }}
                        aria-hidden="true"
                      />
                      <span>{item.name}</span>
                    </dt>
                    <dd className="font-semibold text-[#0F172A] tabular-nums">{item.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </section>
      </div>

      {/* Row 2: Subject completion chart + Priority breakdown */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-6 lg:col-span-7">
          <h2 className="font-display text-base font-semibold text-[#0F172A]">
            Progress by subject
          </h2>
          <p className="mt-0.5 text-xs text-[#475569]">
            Completed versus remaining tasks for each course
          </p>

          {subjectBreakdown.length === 0 ? (
            <EmptyState
              compact
              title="No subjects registered"
              description="Add your courses to compare completion rates across subjects."
              actionLabel="Add subject"
              onAction={() => onNavigate('subjects')}
            />
          ) : (
            <div className="mt-5 h-[260px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={subjectBreakdown}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 10, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#EDF2F8" />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#64748B', fontSize: 12 }}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={126}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#334155', fontSize: 12 }}
                  />
                  <Tooltip content={<WeeklyTooltip />} cursor={{ fill: '#F1F6FC' }} />
                  <Bar
                    dataKey="completed"
                    name="Completed"
                    stackId="a"
                    fill="#5B46D9"
                    barSize={18}
                  />
                  <Bar
                    dataKey="remaining"
                    name="Remaining"
                    stackId="a"
                    fill="#CFE4FA"
                    radius={[0, 4, 4, 0]}
                    barSize={18}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="rounded-xl border border-[#E2E8F0] bg-white p-6 lg:col-span-5">
          <h2 className="font-display text-base font-semibold text-[#0F172A]">
            Completion by priority
          </h2>
          <p className="mt-0.5 text-xs text-[#475569]">
            How high, medium, and low priority items are progressing
          </p>

          <div className="mt-6 space-y-5">
            {priorityBreakdown.map((row) => {
              const pct = row.total > 0 ? Math.round((row.completed / row.total) * 100) : 0;
              const barColor =
                row.priority === 'High'
                  ? '#DC2626'
                  : row.priority === 'Medium'
                    ? '#D97706'
                    : '#2589D8';
              return (
                <div key={row.priority} className="space-y-2">
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="font-medium text-[#0F172A]">{row.priority} priority</span>
                    <span className="text-xs text-[#475569] tabular-nums">
                      {row.completed} of {row.total} completed ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#EDF2F8]">
                    <div
                      className="h-full w-full origin-left transition-transform duration-300"
                      style={{
                        backgroundColor: barColor,
                        transform: `scaleX(${pct / 100})`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {subjectBreakdown.length > 0 ? (
            <div className="mt-6 border-t border-[#EDF2F8] pt-4">
              <h3 className="text-xs font-semibold text-[#334155]">Study hours by subject</h3>
              <dl className="mt-3 space-y-2 text-xs">
                {subjectBreakdown.map((s) => (
                  <div key={s._id} className="flex items-center justify-between gap-3">
                    <dt className="truncate text-[#475569]">{s.name}</dt>
                    <dd className="shrink-0 font-medium text-[#0F172A] tabular-nums">
                      {s.studyHours}h logged / {s.targetHoursPerWeek}h weekly goal
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}
