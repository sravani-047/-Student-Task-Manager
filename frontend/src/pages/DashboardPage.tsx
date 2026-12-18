import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Pencil } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { ErrorBanner } from '../components/ErrorBanner';
import { DashboardSkeleton } from '../components/Skeletons';
import { TaskCheckbox } from '../components/TaskCheckbox';
import { dashboardApi, extractApiError } from '../services/api';
import type { DashboardData, NavView, StudySession, Task } from '../types';
import {
  formatDuration,
  formatLongDate,
  formatRelativeDue,
  formatTime12h,
  getTodayIso,
} from '../utils/date';

interface DashboardPageProps {
  refreshKey: number;
  onNavigate: (view: NavView) => void;
  onNavigateTasksWithStatus: (status: string) => void;
  onOpenSubject: (subjectId: string) => void;
  onNewTask: (defaultDueDate?: string) => void;
  onEditTask: (task: Task) => void;
  onToggleTask: (task: Task) => Promise<void>;
  onToggleSession: (session: StudySession) => Promise<void>;
}

function priorityTextClass(priority: Task['priority']): string {
  if (priority === 'High') return 'font-medium text-[#B91C1C]';
  if (priority === 'Medium') return 'font-medium text-[#B45309]';
  return 'text-[#475569]';
}

function dueToneClass(tone: 'overdue' | 'today' | 'soon' | 'normal' | 'done'): string {
  if (tone === 'overdue') return 'font-medium text-[#B91C1C]';
  if (tone === 'today') return 'font-medium text-[#5B46D9]';
  if (tone === 'soon') return 'font-medium text-[#B45309]';
  return 'text-[#475569]';
}

export function DashboardPage({
  refreshKey,
  onNavigate,
  onNavigateTasksWithStatus,
  onOpenSubject,
  onNewTask,
  onEditTask,
  onToggleTask,
  onToggleSession,
}: DashboardPageProps) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);
  const [busySessionId, setBusySessionId] = useState<string | null>(null);

  const todayIso = getTodayIso();

  const loadDashboard = useCallback(async () => {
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
    loadDashboard();
  }, [loadDashboard, refreshKey]);

  const handleToggleTask = async (task: Task) => {
    setBusyTaskId(task._id);
    try {
      await onToggleTask(task);
    } finally {
      setBusyTaskId(null);
    }
  };

  const handleToggleSession = async (session: StudySession) => {
    setBusySessionId(session._id);
    try {
      await onToggleSession(session);
    } finally {
      setBusySessionId(null);
    }
  };

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0F172A]">
            Dashboard
          </h1>
          <p className="mt-1 text-sm text-[#475569]">{formatLongDate(todayIso)}</p>
        </div>
        <DashboardSkeleton />
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="space-y-4">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0F172A]">
          Dashboard
        </h1>
        <ErrorBanner message={error} onRetry={loadDashboard} />
      </div>
    );
  }

  if (!data) return null;

  const { stats, todayTasks, upcomingDeadlines, todaySessions, subjectBreakdown } = data;
  const ringRadius = 56;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - stats.completionPercentage / 100);

  const summaryBits: string[] = [formatLongDate(todayIso)];
  if (stats.dueTodayCount === 1) summaryBits.push('1 task due today');
  else if (stats.dueTodayCount > 1) summaryBits.push(`${stats.dueTodayCount} tasks due today`);
  else summaryBits.push('No tasks due today');

  if (stats.overdueTasks === 1) summaryBits.push('1 overdue');
  else if (stats.overdueTasks > 1) summaryBits.push(`${stats.overdueTasks} overdue`);

  const todaySessionMinutes = todaySessions.reduce((acc, s) => acc + s.durationMinutes, 0);
  const completedSessionMinutes = todaySessions
    .filter((s) => s.completed)
    .reduce((acc, s) => acc + s.durationMinutes, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0F172A] sm:text-[28px]">
            Dashboard
          </h1>
          <p className="mt-1 text-sm text-[#475569] tabular-nums">{summaryBits.join(' · ')}</p>
        </div>
      </div>

      {error ? <ErrorBanner message={error} onRetry={loadDashboard} /> : null}

      {/* Full-width 4-column flat KPI strip */}
      <section
        aria-label="Task summary"
        className="grid grid-cols-2 overflow-hidden rounded-xl border border-[#E2E8F0] bg-white lg:grid-cols-4"
      >
        <button
          type="button"
          onClick={() => onNavigateTasksWithStatus('all')}
          className="group flex flex-col items-start border-r border-b border-[#EDF2F8] p-5 text-left transition-colors hover:bg-[#F8FAFD] sm:p-6 lg:border-b-0"
        >
          <span className="text-xs font-medium text-[#475569]">Total tasks</span>
          <span className="mt-2 font-display text-3xl font-semibold tracking-tight text-[#0F172A] tabular-nums">
            {stats.totalTasks}
          </span>
          <span className="mt-1.5 text-xs text-[#64748B] tabular-nums">
            Across {stats.totalSubjects} {stats.totalSubjects === 1 ? 'subject' : 'subjects'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTasksWithStatus('Completed')}
          className="group flex flex-col items-start border-b border-[#EDF2F8] p-5 text-left transition-colors hover:bg-[#F8FAFD] sm:p-6 lg:border-r lg:border-b-0"
        >
          <span className="text-xs font-medium text-[#475569]">Completed</span>
          <span className="mt-2 font-display text-3xl font-semibold tracking-tight text-[#5B46D9] tabular-nums">
            {stats.completedTasks}
          </span>
          <span className="mt-1.5 text-xs text-[#64748B] tabular-nums">
            {stats.completionPercentage}% overall completion
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTasksWithStatus('Open')}
          className="group flex flex-col items-start border-r border-[#EDF2F8] p-5 text-left transition-colors hover:bg-[#F8FAFD] sm:p-6"
        >
          <span className="text-xs font-medium text-[#475569]">Pending</span>
          <span className="mt-2 font-display text-3xl font-semibold tracking-tight text-[#155A96] tabular-nums">
            {stats.pendingTasks}
          </span>
          <span className="mt-1.5 text-xs text-[#64748B] tabular-nums">
            {stats.inProgressTasks} in progress · {stats.pendingOnlyTasks} not started
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTasksWithStatus('Overdue')}
          className="group flex flex-col items-start p-5 text-left transition-colors hover:bg-[#F8FAFD] sm:p-6"
        >
          <span className="text-xs font-medium text-[#475569]">Overdue</span>
          <span
            className={`mt-2 font-display text-3xl font-semibold tracking-tight tabular-nums ${
              stats.overdueTasks > 0 ? 'text-[#B91C1C]' : 'text-[#0F172A]'
            }`}
          >
            {stats.overdueTasks}
          </span>
          <span className="mt-1.5 text-xs text-[#64748B]">
            {stats.overdueTasks > 0 ? 'Past due date' : 'All caught up'}
          </span>
        </button>
      </section>

      {/* Main 12-column split */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left column: Today's tasks + Upcoming deadlines */}
        <div className="space-y-6 lg:col-span-7">
          <section className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
            <div className="flex items-center justify-between gap-4 border-b border-[#EDF2F8] px-6 py-4">
              <div>
                <h2 className="font-display text-base font-semibold text-[#0F172A]">
                  Today&apos;s focus
                </h2>
                <p className="mt-0.5 text-xs text-[#475569]">
                  Tasks due today and overdue items needing attention
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNewTask(todayIso)}
                className="text-xs font-medium text-[#5B46D9] whitespace-nowrap hover:text-[#3E2CA6]"
              >
                Add for today
              </button>
            </div>

            {todayTasks.length === 0 ? (
              <EmptyState
                compact
                title="Nothing due today"
                description="You have cleared every task scheduled for today. Plan a study block or add an upcoming assignment."
                actionLabel="Add task"
                onAction={() => onNewTask(todayIso)}
              />
            ) : (
              <ul className="divide-y divide-[#EDF2F8]">
                {todayTasks.map((task) => {
                  const isDone = task.status === 'Completed';
                  const rel = formatRelativeDue(task.dueDate, todayIso, isDone);
                  return (
                    <li
                      key={task._id}
                      className="flex items-center justify-between gap-4 px-6 py-3.5 transition-colors hover:bg-[#F8FAFD]"
                    >
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        <div className="pt-0.5">
                          <TaskCheckbox
                            checked={isDone}
                            disabled={busyTaskId === task._id}
                            label={
                              isDone
                                ? `Mark "${task.title}" as pending`
                                : `Mark "${task.title}" as completed`
                            }
                            onChange={() => handleToggleTask(task)}
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p
                            className={`truncate text-sm font-medium ${
                              isDone ? 'text-[#64748B] line-through' : 'text-[#0F172A]'
                            }`}
                          >
                            {task.title}
                          </p>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#475569]">
                            <span className="truncate">{task.subjectName}</span>
                            <span aria-hidden="true" className="text-[#CBD5E1]">
                              ·
                            </span>
                            <span>{task.category}</span>
                            <span aria-hidden="true" className="text-[#CBD5E1]">
                              ·
                            </span>
                            <span className={priorityTextClass(task.priority)}>
                              {task.priority} priority
                            </span>
                            <span aria-hidden="true" className="text-[#CBD5E1]">
                              ·
                            </span>
                            <span>{task.status}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-3">
                        <span className={`text-xs whitespace-nowrap tabular-nums ${dueToneClass(rel.tone)}`}>
                          {rel.label}
                        </span>
                        <button
                          type="button"
                          onClick={() => onEditTask(task)}
                          aria-label={`Edit ${task.title}`}
                          className="flex h-8 w-8 items-center justify-center rounded-md text-[#64748B] hover:bg-[#E6F1FC] hover:text-[#155A96]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
            <div className="flex items-center justify-between gap-4 border-b border-[#EDF2F8] px-6 py-4">
              <div>
                <h2 className="font-display text-base font-semibold text-[#0F172A]">
                  Upcoming deadlines
                </h2>
                <p className="mt-0.5 text-xs text-[#475569]">
                  Open assignments due over the next 14 days
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('tasks')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#155A96] whitespace-nowrap hover:text-[#0F172A]"
              >
                <span>View all</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            {upcomingDeadlines.length === 0 ? (
              <EmptyState
                compact
                title="No upcoming deadlines"
                description="All assignments due within the next two weeks are complete."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#EDF2F8] bg-[#F8FAFD] text-xs font-medium text-[#475569]">
                      <th className="py-2.5 pr-4 pl-6 font-medium">Task</th>
                      <th className="hidden px-3 py-2.5 font-medium sm:table-cell">Subject</th>
                      <th className="px-3 py-2.5 font-medium">Priority</th>
                      <th className="py-2.5 pr-6 pl-3 text-right font-medium">Due</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDF2F8]">
                    {upcomingDeadlines.map((task) => {
                      const rel = formatRelativeDue(task.dueDate, todayIso, false);
                      return (
                        <tr
                          key={task._id}
                          onClick={() => onEditTask(task)}
                          className="cursor-pointer transition-colors hover:bg-[#F8FAFD]"
                        >
                          <td className="max-w-[260px] py-3 pr-4 pl-6">
                            <p className="truncate font-medium text-[#0F172A]">{task.title}</p>
                            <p className="mt-0.5 truncate text-xs text-[#64748B] sm:hidden">
                              {task.subjectName}
                            </p>
                          </td>
                          <td className="hidden max-w-[160px] truncate px-3 py-3 text-xs text-[#475569] sm:table-cell">
                            {task.subjectName}
                          </td>
                          <td className={`px-3 py-3 text-xs whitespace-nowrap ${priorityTextClass(task.priority)}`}>
                            {task.priority}
                          </td>
                          <td className={`py-3 pr-6 pl-3 text-right text-xs whitespace-nowrap tabular-nums ${dueToneClass(rel.tone)}`}>
                            {rel.label}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        {/* Right column: Completion ring + Today's study schedule */}
        <div className="space-y-6 lg:col-span-5">
          <section className="rounded-xl border border-[#E2E8F0] bg-white p-6">
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-display text-base font-semibold text-[#0F172A]">
                Completion progress
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('progress')}
                className="text-xs font-medium text-[#155A96] whitespace-nowrap hover:text-[#0F172A]"
              >
                Analytics
              </button>
            </div>

            <div className="mt-5 flex flex-col items-center gap-6 sm:flex-row sm:items-center">
              <div className="relative flex h-36 w-36 shrink-0 items-center justify-center">
                <svg
                  width="144"
                  height="144"
                  viewBox="0 0 144 144"
                  className="-rotate-90"
                  role="img"
                  aria-label={`${stats.completionPercentage} percent of tasks completed`}
                >
                  <circle
                    cx="72"
                    cy="72"
                    r={ringRadius}
                    fill="none"
                    stroke="#E6F1FC"
                    strokeWidth="12"
                  />
                  <circle
                    cx="72"
                    cy="72"
                    r={ringRadius}
                    fill="none"
                    stroke="#5B46D9"
                    strokeWidth="12"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                    className="transition-[stroke-dashoffset] duration-300"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="font-display text-2xl font-semibold text-[#0F172A] tabular-nums">
                    {stats.completionPercentage}%
                  </span>
                  <span className="text-xs text-[#475569]">Complete</span>
                </div>
              </div>

              <dl className="w-full min-w-0 flex-1 space-y-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[#475569]">Completed</dt>
                  <dd className="font-semibold text-[#5B46D9] tabular-nums">
                    {stats.completedTasks}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-[#EDF2F8] pt-2.5">
                  <dt className="text-[#475569]">In progress</dt>
                  <dd className="font-semibold text-[#155A96] tabular-nums">
                    {stats.inProgressTasks}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-[#EDF2F8] pt-2.5">
                  <dt className="text-[#475569]">Pending</dt>
                  <dd className="font-semibold text-[#334155] tabular-nums">
                    {stats.pendingOnlyTasks}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-[#EDF2F8] pt-2.5">
                  <dt className="text-[#475569]">Overdue</dt>
                  <dd
                    className={`font-semibold tabular-nums ${
                      stats.overdueTasks > 0 ? 'text-[#B91C1C]' : 'text-[#334155]'
                    }`}
                  >
                    {stats.overdueTasks}
                  </dd>
                </div>
              </dl>
            </div>
          </section>

          <section className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
            <div className="flex items-center justify-between gap-4 border-b border-[#EDF2F8] px-6 py-4">
              <div>
                <h2 className="font-display text-base font-semibold text-[#0F172A]">
                  Today&apos;s study schedule
                </h2>
                <p className="mt-0.5 text-xs text-[#475569] tabular-nums">
                  {todaySessions.length > 0
                    ? `${formatDuration(completedSessionMinutes)} of ${formatDuration(todaySessionMinutes)} completed`
                    : 'No study blocks planned'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('planner')}
                className="text-xs font-medium text-[#155A96] whitespace-nowrap hover:text-[#0F172A]"
              >
                Open planner
              </button>
            </div>

            {todaySessions.length === 0 ? (
              <EmptyState
                compact
                title="Open schedule today"
                description="Block focused study sessions to stay ahead of upcoming exams and labs."
                actionLabel="Plan study time"
                onAction={() => onNavigate('planner')}
              />
            ) : (
              <ul className="divide-y divide-[#EDF2F8]">
                {todaySessions.map((session) => (
                  <li
                    key={session._id}
                    className="flex items-start justify-between gap-3 px-6 py-3.5 transition-colors hover:bg-[#F8FAFD]"
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <div className="pt-0.5">
                        <TaskCheckbox
                          checked={session.completed}
                          disabled={busySessionId === session._id}
                          label={
                            session.completed
                              ? `Mark study block "${session.title}" incomplete`
                              : `Mark study block "${session.title}" complete`
                          }
                          onChange={() => handleToggleSession(session)}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p
                          className={`truncate text-sm font-medium ${
                            session.completed ? 'text-[#64748B] line-through' : 'text-[#0F172A]'
                          }`}
                        >
                          {session.title}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-[#475569]">
                          {session.subjectName} · {formatDuration(session.durationMinutes)}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 font-mono text-xs text-[#475569] whitespace-nowrap tabular-nums">
                      {formatTime12h(session.startTime)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      {/* Subject overview strip */}
      {subjectBreakdown.length > 0 ? (
        <section className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
          <div className="flex items-center justify-between gap-4 border-b border-[#EDF2F8] px-6 py-4">
            <h2 className="font-display text-base font-semibold text-[#0F172A]">
              Subjects overview
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('subjects')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#155A96] whitespace-nowrap hover:text-[#0F172A]"
            >
              <span>Manage subjects</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          <div className="-mr-px -mb-px grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
            {subjectBreakdown.map((subj) => (
              <button
                key={subj._id}
                type="button"
                onClick={() => onOpenSubject(subj._id)}
                className="flex flex-col gap-3 border-r border-b border-[#EDF2F8] p-5 text-left transition-colors hover:bg-[#F8FAFD]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-[3px]"
                        style={{ backgroundColor: subj.color }}
                        aria-hidden="true"
                      />
                      <span className="truncate font-display text-sm font-semibold text-[#0F172A]">
                        {subj.name}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#64748B] tabular-nums">
                      {subj.code ? `${subj.code} · ` : ''}
                      {subj.completed}/{subj.total} tasks completed
                      {subj.overdue > 0 ? ` · ${subj.overdue} overdue` : ''}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs font-semibold text-[#334155] tabular-nums">
                    {subj.completionRate}%
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EDF2F8]">
                  <div
                    className="h-full w-full origin-left transition-transform duration-300"
                    style={{
                      backgroundColor: subj.color,
                      transform: `scaleX(${subj.completionRate / 100})`,
                    }}
                  />
                </div>
              </button>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
