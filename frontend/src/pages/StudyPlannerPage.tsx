import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Pencil, Plus, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { ErrorBanner } from '../components/ErrorBanner';
import { TableSkeleton } from '../components/Skeletons';
import { StudySessionModal } from '../components/StudySessionModal';
import { TaskCheckbox } from '../components/TaskCheckbox';
import { extractApiError, studyApi, tasksApi } from '../services/api';
import type { StudySession, StudySessionInput, Subject, Task } from '../types';
import {
  addDaysIso,
  formatDuration,
  formatLongDate,
  formatRelativeDue,
  formatTime12h,
  formatWeekdayShort,
  getDayOfMonth,
  getTodayIso,
  getWeekDates,
} from '../utils/date';

interface StudyPlannerPageProps {
  subjects: Subject[];
  refreshKey: number;
  onDataChanged: () => void;
  onNotify: (tone: 'success' | 'error' | 'info', title: string) => void;
  onToggleSession: (session: StudySession) => Promise<void>;
}

export function StudyPlannerPage({
  subjects,
  refreshKey,
  onDataChanged,
  onNotify,
  onToggleSession,
}: StudyPlannerPageProps) {
  const todayIso = getTodayIso();
  const [selectedDate, setSelectedDate] = useState(todayIso);

  const [weekSessions, setWeekSessions] = useState<StudySession[]>([]);
  const [openTasks, setOpenTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<StudySession | null>(null);
  const [prefillTask, setPrefillTask] = useState<Task | null>(null);
  const [deletingSession, setDeletingSession] = useState<StudySession | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const weekDates = useMemo(() => getWeekDates(selectedDate), [selectedDate]);
  const weekFrom = weekDates[0];
  const weekTo = weekDates[6];

  const loadPlannerData = useCallback(async () => {
    setError(null);
    try {
      const [sessions, tasks] = await Promise.all([
        studyApi.list({ from: weekFrom, to: weekTo }),
        tasksApi.list({ status: 'Open', sortBy: 'dueDate', sortOrder: 'asc' }, todayIso),
      ]);
      setWeekSessions(sessions);
      setOpenTasks(tasks);
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [weekFrom, weekTo, todayIso]);

  useEffect(() => {
    loadPlannerData();
  }, [loadPlannerData, refreshKey]);

  const countByDate = useMemo(() => {
    const map = new Map<string, number>();
    for (const session of weekSessions) {
      map.set(session.scheduledDate, (map.get(session.scheduledDate) ?? 0) + 1);
    }
    return map;
  }, [weekSessions]);

  const daySessions = useMemo(
    () =>
      weekSessions
        .filter((s) => s.scheduledDate === selectedDate)
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [weekSessions, selectedDate]
  );

  const totalMinutes = daySessions.reduce((acc, s) => acc + s.durationMinutes, 0);
  const completedMinutes = daySessions
    .filter((s) => s.completed)
    .reduce((acc, s) => acc + s.durationMinutes, 0);
  const completedCount = daySessions.filter((s) => s.completed).length;
  const completionRate =
    daySessions.length > 0 ? Math.round((completedCount / daySessions.length) * 100) : 0;

  const handleSaveSession = async (payload: StudySessionInput, editingId?: string) => {
    if (editingId) {
      const res = await studyApi.update(editingId, payload);
      onNotify('success', res.message);
    } else {
      const res = await studyApi.create(payload);
      onNotify('success', res.message);
    }
    setSelectedDate(payload.scheduledDate);
    onDataChanged();
  };

  const handleToggle = async (session: StudySession) => {
    setBusyId(session._id);
    try {
      await onToggleSession(session);
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingSession) return;
    setDeleting(true);
    try {
      const msg = await studyApi.remove(deletingSession._id);
      onNotify('success', msg);
      setDeletingSession(null);
      onDataChanged();
    } catch (err) {
      onNotify('error', extractApiError(err).message);
    } finally {
      setDeleting(false);
    }
  };

  const openNewBlock = (task?: Task) => {
    setEditingSession(null);
    setPrefillTask(task ?? null);
    setModalOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0F172A] sm:text-[28px]">
            Study Planner
          </h1>
          <p className="mt-1 text-sm text-[#475569]">{formatLongDate(selectedDate)}</p>
        </div>

        <button
          type="button"
          onClick={() => openNewBlock()}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#C7DCF6] bg-[#E6F1FC] px-4 py-2 text-sm font-medium text-[#155A96] whitespace-nowrap hover:bg-[#D8E9FA]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add study block</span>
        </button>
      </div>

      {error ? <ErrorBanner message={error} onRetry={loadPlannerData} /> : null}

      {/* Week strip */}
      <section className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
        <div className="flex items-center justify-between gap-3 border-b border-[#EDF2F8] px-5 py-3">
          <span className="text-xs font-medium text-[#475569]">Weekly schedule</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedDate(todayIso)}
              className="min-h-[32px] rounded-md border border-[#DCE6F4] bg-white px-2.5 text-xs font-medium text-[#334155] whitespace-nowrap hover:bg-[#F1F6FC]"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => setSelectedDate(addDaysIso(selectedDate, -7))}
              aria-label="Previous week"
              className="flex h-8 w-8 items-center justify-center rounded-md border border-[#DCE6F4] bg-white text-[#334155] hover:bg-[#F1F6FC]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setSelectedDate(addDaysIso(selectedDate, 7))}
              aria-label="Next week"
              className="flex h-8 w-8 items-center justify-center rounded-md border border-[#DCE6F4] bg-white text-[#334155] hover:bg-[#F1F6FC]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 divide-x divide-[#EDF2F8]">
          {weekDates.map((iso) => {
            const active = iso === selectedDate;
            const isToday = iso === todayIso;
            const count = countByDate.get(iso) ?? 0;
            return (
              <button
                key={iso}
                type="button"
                onClick={() => setSelectedDate(iso)}
                aria-pressed={active}
                className={`flex min-h-[76px] flex-col items-center justify-center gap-1 px-1 py-3 transition-colors ${
                  active ? 'bg-[#E6F1FC] text-[#155A96]' : 'hover:bg-[#F8FAFD]'
                }`}
              >
                <span className="text-[11px] font-medium text-[#475569]">
                  {formatWeekdayShort(iso)}
                </span>
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-md font-display text-sm font-semibold tabular-nums ${
                    isToday
                      ? 'bg-[#5B46D9] text-white'
                      : active
                        ? 'text-[#3E2CA6]'
                        : 'text-[#0F172A]'
                  }`}
                >
                  {getDayOfMonth(iso)}
                </span>
                <span className="text-[11px] text-[#64748B] tabular-nums">
                  {count > 0 ? `${count} ${count === 1 ? 'block' : 'blocks'}` : 'Open'}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Daily timeline */}
        <section className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white lg:col-span-8">
          <div className="grid grid-cols-3 divide-x divide-[#EDF2F8] border-b border-[#EDF2F8] bg-[#F8FAFD]">
            <div className="px-5 py-3.5">
              <p className="text-xs text-[#64748B]">Planned</p>
              <p className="mt-0.5 font-display text-lg font-semibold text-[#0F172A] tabular-nums">
                {formatDuration(totalMinutes)}
              </p>
            </div>
            <div className="px-5 py-3.5">
              <p className="text-xs text-[#64748B]">Completed</p>
              <p className="mt-0.5 font-display text-lg font-semibold text-[#5B46D9] tabular-nums">
                {formatDuration(completedMinutes)}
              </p>
            </div>
            <div className="px-5 py-3.5">
              <p className="text-xs text-[#64748B]">Blocks finished</p>
              <p className="mt-0.5 font-display text-lg font-semibold text-[#155A96] tabular-nums">
                {completedCount}/{daySessions.length} ({completionRate}%)
              </p>
            </div>
          </div>

          {loading ? (
            <TableSkeleton rows={4} />
          ) : daySessions.length === 0 ? (
            <EmptyState
              title="No study sessions scheduled"
              description="Add a dedicated time block or pick an open task from the queue on the right to plan your day."
              actionLabel="Schedule first block"
              onAction={() => openNewBlock()}
            />
          ) : (
            <ul className="divide-y divide-[#EDF2F8]">
              {daySessions.map((session) => (
                <li
                  key={session._id}
                  className="flex flex-col gap-3 px-6 py-4 transition-colors hover:bg-[#F8FAFD] sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-4">
                    <div className="pt-0.5">
                      <TaskCheckbox
                        checked={session.completed}
                        disabled={busyId === session._id}
                        label={
                          session.completed
                            ? `Mark "${session.title}" incomplete`
                            : `Mark "${session.title}" completed`
                        }
                        onChange={() => handleToggle(session)}
                      />
                    </div>

                    <div className="w-28 shrink-0 pt-0.5 font-mono text-xs text-[#475569] tabular-nums sm:w-32">
                      <div>{formatTime12h(session.startTime)}</div>
                      <div className="text-[#64748B]">{formatTime12h(session.endTime)}</div>
                    </div>

                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-sm font-medium ${
                          session.completed ? 'text-[#64748B] line-through' : 'text-[#0F172A]'
                        }`}
                      >
                        {session.title}
                      </p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#475569]">
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className="h-2 w-2 rounded-[2px]"
                            style={{ backgroundColor: session.subjectColor }}
                            aria-hidden="true"
                          />
                          {session.subjectName}
                        </span>
                        <span aria-hidden="true" className="text-[#CBD5E1]">
                          ·
                        </span>
                        <span className="tabular-nums">
                          {formatDuration(session.durationMinutes)}
                        </span>
                        {session.taskTitle ? (
                          <>
                            <span aria-hidden="true" className="text-[#CBD5E1]">
                              ·
                            </span>
                            <span className="truncate">Task: {session.taskTitle}</span>
                          </>
                        ) : null}
                      </p>
                      {session.notes ? (
                        <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">
                          {session.notes}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center justify-end gap-1 pl-9 sm:pl-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingSession(session);
                        setPrefillTask(null);
                        setModalOpen(true);
                      }}
                      aria-label={`Edit ${session.title}`}
                      className="flex h-8 w-8 items-center justify-center rounded-md text-[#475569] hover:bg-[#E6F1FC] hover:text-[#155A96]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingSession(session)}
                      aria-label={`Remove ${session.title}`}
                      className="flex h-8 w-8 items-center justify-center rounded-md text-[#475569] hover:bg-[#FEF2F2] hover:text-[#B91C1C]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Quick schedule from open tasks */}
        <section className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white lg:col-span-4">
          <div className="border-b border-[#EDF2F8] px-5 py-4">
            <h2 className="font-display text-base font-semibold text-[#0F172A]">
              Schedule from tasks
            </h2>
            <p className="mt-0.5 text-xs text-[#475569]">
              Turn upcoming assignments into focused study blocks
            </p>
          </div>

          {openTasks.length === 0 ? (
            <EmptyState
              compact
              title="All tasks completed"
              description="No open tasks left to assign to your study schedule."
            />
          ) : (
            <ul className="divide-y divide-[#EDF2F8]">
              {openTasks.slice(0, 8).map((task) => {
                const rel = formatRelativeDue(task.dueDate, todayIso, false);
                return (
                  <li
                    key={task._id}
                    className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-[#F8FAFD]"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#0F172A]">{task.title}</p>
                      <p className="mt-0.5 truncate text-xs text-[#64748B] tabular-nums">
                        {task.subjectName} · {rel.label}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openNewBlock(task)}
                      className="min-h-[32px] shrink-0 rounded-md border border-[#DCE6F4] bg-white px-2.5 py-1 text-xs font-medium text-[#5B46D9] whitespace-nowrap hover:bg-[#EFEBFD]"
                    >
                      Schedule
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <StudySessionModal
        open={modalOpen}
        subjects={subjects}
        openTasks={openTasks}
        defaultDate={selectedDate}
        editingSession={editingSession}
        prefillTask={prefillTask}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSaveSession}
      />

      <ConfirmDialog
        open={deletingSession !== null}
        title="Remove study block"
        description={
          deletingSession
            ? `Remove "${deletingSession.title}" from your study schedule?`
            : ''
        }
        confirmLabel="Remove"
        destructive
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingSession(null)}
      />
    </div>
  );
}
