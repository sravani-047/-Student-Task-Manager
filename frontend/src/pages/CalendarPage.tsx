import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Pencil, Plus } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { ErrorBanner } from '../components/ErrorBanner';
import { TableSkeleton } from '../components/Skeletons';
import { TaskCheckbox } from '../components/TaskCheckbox';
import { extractApiError, tasksApi } from '../services/api';
import type { Task } from '../types';
import {
  buildCalendarGrid,
  CALENDAR_WEEKDAYS,
  diffDaysIso,
  formatLongDate,
  formatMonthYear,
  formatRelativeDue,
  getTodayIso,
} from '../utils/date';

interface CalendarPageProps {
  refreshKey: number;
  onNewTaskForDate: (isoDate: string) => void;
  onEditTask: (task: Task) => void;
  onToggleTask: (task: Task) => Promise<void>;
}

export function CalendarPage({
  refreshKey,
  onNewTaskForDate,
  onEditTask,
  onToggleTask,
}: CalendarPageProps) {
  const todayIso = getTodayIso();
  const [todayYear, todayMonth] = todayIso.split('-').map(Number);

  const [viewYear, setViewYear] = useState(todayYear);
  const [viewMonth, setViewMonth] = useState(todayMonth - 1); // 0-indexed
  const [selectedIso, setSelectedIso] = useState(todayIso);
  const [showOpenOnly, setShowOpenOnly] = useState(false);

  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);

  const loadTasks = useCallback(async () => {
    setError(null);
    try {
      const list = await tasksApi.list({ sortBy: 'dueDate', sortOrder: 'asc' }, todayIso);
      setTasks(list);
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [todayIso]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks, refreshKey]);

  const visibleTasks = useMemo(
    () => (showOpenOnly ? tasks.filter((t) => t.status !== 'Completed') : tasks),
    [tasks, showOpenOnly]
  );

  const tasksByDate = useMemo(() => {
    const map = new Map<string, Task[]>();
    for (const task of visibleTasks) {
      const key = task.dueDate.slice(0, 10);
      const list = map.get(key) ?? [];
      list.push(task);
      map.set(key, list);
    }
    return map;
  }, [visibleTasks]);

  const cells = useMemo(
    () => buildCalendarGrid(viewYear, viewMonth, todayIso),
    [viewYear, viewMonth, todayIso]
  );

  const selectedDayTasks = tasksByDate.get(selectedIso) ?? [];

  const approachingDeadlines = useMemo(
    () =>
      tasks
        .filter((t) => {
          if (t.status === 'Completed') return false;
          const delta = diffDaysIso(todayIso, t.dueDate);
          return delta <= 7;
        })
        .slice(0, 6),
    [tasks, todayIso]
  );

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const goToday = () => {
    setViewYear(todayYear);
    setViewMonth(todayMonth - 1);
    setSelectedIso(todayIso);
  };

  const handleToggle = async (task: Task) => {
    setBusyTaskId(task._id);
    try {
      await onToggleTask(task);
    } finally {
      setBusyTaskId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0F172A] sm:text-[28px]">
            Calendar
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Inspect assignments by due date and monitor approaching deadlines
          </p>
        </div>

        <div
          role="group"
          aria-label="Filter calendar tasks"
          className="inline-flex items-center gap-1 rounded-lg bg-[#F1F6FC] p-1"
        >
          <button
            type="button"
            onClick={() => setShowOpenOnly(false)}
            aria-pressed={!showOpenOnly}
            className={`min-h-[34px] rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
              !showOpenOnly
                ? 'bg-white text-[#3E2CA6] shadow-xs'
                : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            All tasks
          </button>
          <button
            type="button"
            onClick={() => setShowOpenOnly(true)}
            aria-pressed={showOpenOnly}
            className={`min-h-[34px] rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
              showOpenOnly
                ? 'bg-white text-[#3E2CA6] shadow-xs'
                : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            Open only
          </button>
        </div>
      </div>

      {error ? <ErrorBanner message={error} onRetry={loadTasks} /> : null}

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
        {/* Monthly grid */}
        <section className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white xl:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EDF2F8] px-5 py-4">
            <h2 className="font-display text-lg font-semibold text-[#0F172A]">
              {formatMonthYear(viewYear, viewMonth)}
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={goToday}
                className="min-h-[36px] rounded-lg border border-[#DCE6F4] bg-white px-3 py-1.5 text-xs font-medium text-[#334155] whitespace-nowrap hover:bg-[#F1F6FC]"
              >
                Today
              </button>
              <button
                type="button"
                onClick={goPrevMonth}
                aria-label="Previous month"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#DCE6F4] bg-white text-[#334155] hover:bg-[#F1F6FC]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={goNextMonth}
                aria-label="Next month"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#DCE6F4] bg-white text-[#334155] hover:bg-[#F1F6FC]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 border-b border-[#EDF2F8] bg-[#F8FAFD] text-center text-xs font-medium text-[#475569]">
            {CALENDAR_WEEKDAYS.map((day) => (
              <div key={day} className="py-2.5">
                {day}
              </div>
            ))}
          </div>

          {loading ? (
            <TableSkeleton rows={5} />
          ) : (
            <div className="grid grid-cols-7 divide-x divide-y divide-[#EDF2F8]">
              {cells.map((cell) => {
                const dayTasks = tasksByDate.get(cell.iso) ?? [];
                const isSelected = cell.iso === selectedIso;
                const openCount = dayTasks.filter((t) => t.status !== 'Completed').length;
                const hasOverdue = dayTasks.some((t) => t.isOverdue);
                const delta = diffDaysIso(todayIso, cell.iso);
                const isApproaching = openCount > 0 && delta >= 0 && delta <= 2;

                return (
                  <button
                    key={cell.iso}
                    type="button"
                    onClick={() => setSelectedIso(cell.iso)}
                    aria-label={`${formatLongDate(cell.iso)}, ${dayTasks.length} ${
                      dayTasks.length === 1 ? 'task' : 'tasks'
                    }`}
                    aria-pressed={isSelected}
                    className={`flex min-h-[88px] flex-col items-stretch p-1.5 text-left transition-colors sm:min-h-[108px] sm:p-2 ${
                      isSelected
                        ? 'bg-[#E6F1FC]/75'
                        : !cell.inCurrentMonth
                          ? 'bg-[#FAFBFD] text-[#94A3B8] hover:bg-[#F1F6FC]/60'
                          : 'bg-white hover:bg-[#F8FAFD]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`inline-flex h-6 min-w-[24px] items-center justify-center rounded-md px-1 text-xs font-medium tabular-nums ${
                          cell.isToday
                            ? 'bg-[#5B46D9] text-white'
                            : isSelected
                              ? 'font-semibold text-[#155A96]'
                              : cell.inCurrentMonth
                                ? 'text-[#0F172A]'
                                : 'text-[#94A3B8]'
                        }`}
                      >
                        {cell.day}
                      </span>
                      {hasOverdue ? (
                        <span className="hidden text-[10px] font-semibold text-[#B91C1C] sm:inline">
                          Late
                        </span>
                      ) : isApproaching && !cell.isToday ? (
                        <span className="hidden text-[10px] font-semibold text-[#B45309] sm:inline">
                          Soon
                        </span>
                      ) : null}
                    </div>

                    <div className="mt-1.5 space-y-1 overflow-hidden">
                      {dayTasks.slice(0, 2).map((task) => {
                        const isDone = task.status === 'Completed';
                        const entryClass = isDone
                          ? 'bg-[#F1F5F9] text-[#64748B] line-through'
                          : task.isOverdue
                            ? 'bg-[#FEE2E2] text-[#991B1B]'
                            : delta >= 0 && delta <= 2
                              ? 'bg-[#FEF3C7] text-[#92400E]'
                              : 'bg-[#EFEBFD] text-[#3E2CA6]';
                        return (
                          <div
                            key={task._id}
                            className={`truncate rounded px-1.5 py-0.5 text-[11px] leading-tight font-medium ${entryClass}`}
                            title={`${task.title} (${task.subjectName})`}
                          >
                            {task.title}
                          </div>
                        );
                      })}
                      {dayTasks.length > 2 ? (
                        <div className="px-1 text-[11px] font-medium text-[#475569] tabular-nums">
                          +{dayTasks.length - 2} more
                        </div>
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Legend */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#EDF2F8] bg-[#F8FAFD] px-5 py-3 text-xs text-[#475569]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[2px] bg-[#FEE2E2] ring-1 ring-[#FCA5A5]" />
              Overdue
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[2px] bg-[#FEF3C7] ring-1 ring-[#FCD34D]" />
              Due within 2 days
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[2px] bg-[#EFEBFD] ring-1 ring-[#C7BEFA]" />
              Scheduled
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[2px] bg-[#F1F5F9] ring-1 ring-[#CBD5E1]" />
              Completed
            </span>
          </div>
        </section>

        {/* Side agenda & approaching deadlines */}
        <div className="space-y-6 xl:col-span-4">
          <section className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
            <div className="flex items-start justify-between gap-3 border-b border-[#EDF2F8] px-5 py-4">
              <div>
                <h2 className="font-display text-base font-semibold text-[#0F172A]">
                  {formatLongDate(selectedIso)}
                </h2>
                <p className="mt-0.5 text-xs text-[#475569] tabular-nums">
                  {selectedDayTasks.length}{' '}
                  {selectedDayTasks.length === 1 ? 'task due' : 'tasks due'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNewTaskForDate(selectedIso)}
                className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg bg-[#E6F1FC] px-2.5 py-1.5 text-xs font-medium text-[#155A96] whitespace-nowrap hover:bg-[#D8E9FA]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add</span>
              </button>
            </div>

            {selectedDayTasks.length === 0 ? (
              <EmptyState
                compact
                title="No deadlines on this date"
                description="Select another day on the calendar or schedule a new task due on this date."
                actionLabel="Add task"
                onAction={() => onNewTaskForDate(selectedIso)}
              />
            ) : (
              <ul className="divide-y divide-[#EDF2F8]">
                {selectedDayTasks.map((task) => {
                  const isDone = task.status === 'Completed';
                  return (
                    <li
                      key={task._id}
                      className="flex items-start justify-between gap-3 px-5 py-3.5 hover:bg-[#F8FAFD]"
                    >
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        <div className="pt-0.5">
                          <TaskCheckbox
                            checked={isDone}
                            disabled={busyTaskId === task._id}
                            label={
                              isDone
                                ? `Mark "${task.title}" pending`
                                : `Mark "${task.title}" completed`
                            }
                            onChange={() => handleToggle(task)}
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p
                            className={`text-sm font-medium ${
                              isDone ? 'text-[#64748B] line-through' : 'text-[#0F172A]'
                            }`}
                          >
                            {task.title}
                          </p>
                          <p className="mt-0.5 text-xs text-[#475569]">
                            {task.subjectName} · {task.category} · {task.priority}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onEditTask(task)}
                        aria-label={`Edit ${task.title}`}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#475569] hover:bg-[#E6F1FC] hover:text-[#155A96]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
            <div className="border-b border-[#EDF2F8] px-5 py-4">
              <h2 className="font-display text-base font-semibold text-[#0F172A]">
                Approaching deadlines
              </h2>
              <p className="mt-0.5 text-xs text-[#475569]">Overdue and due within 7 days</p>
            </div>
            {approachingDeadlines.length === 0 ? (
              <EmptyState
                compact
                title="Clear week ahead"
                description="No overdue tasks or deadlines due within the next seven days."
              />
            ) : (
              <ul className="divide-y divide-[#EDF2F8]">
                {approachingDeadlines.map((task) => {
                  const rel = formatRelativeDue(task.dueDate, todayIso, false);
                  return (
                    <li key={task._id}>
                      <button
                        type="button"
                        onClick={() => {
                          const [y, m] = task.dueDate.split('-').map(Number);
                          setViewYear(y);
                          setViewMonth(m - 1);
                          setSelectedIso(task.dueDate);
                        }}
                        className="flex w-full items-center justify-between gap-3 px-5 py-3 text-left transition-colors hover:bg-[#F8FAFD]"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-[#0F172A]">
                            {task.title}
                          </p>
                          <p className="mt-0.5 truncate text-xs text-[#64748B]">
                            {task.subjectName}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 text-xs whitespace-nowrap tabular-nums ${
                            rel.tone === 'overdue'
                              ? 'font-medium text-[#B91C1C]'
                              : rel.tone === 'today'
                                ? 'font-medium text-[#5B46D9]'
                                : rel.tone === 'soon'
                                  ? 'font-medium text-[#B45309]'
                                  : 'text-[#475569]'
                          }`}
                        >
                          {rel.label}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
