import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { ErrorBanner } from '../components/ErrorBanner';
import { TableSkeleton } from '../components/Skeletons';
import { SubjectModal } from '../components/SubjectModal';
import { TaskCheckbox } from '../components/TaskCheckbox';
import { extractApiError, subjectsApi, tasksApi } from '../services/api';
import type { Subject, SubjectInput, Task } from '../types';
import { formatDuration, formatRelativeDue, getTodayIso } from '../utils/date';

interface SubjectsPageProps {
  subjects: Subject[];
  subjectsLoading: boolean;
  refreshKey: number;
  selectedSubjectId: string | null;
  onSelectSubject: (id: string | null) => void;
  onDataChanged: () => void;
  onNotify: (tone: 'success' | 'error' | 'info', title: string) => void;
  onNewTaskForSubject: (subjectId: string) => void;
  onEditTask: (task: Task) => void;
  onToggleTask: (task: Task) => Promise<void>;
  onDeleteTask: (task: Task) => Promise<void>;
}

export function SubjectsPage({
  subjects,
  subjectsLoading,
  refreshKey,
  selectedSubjectId,
  onSelectSubject,
  onDataChanged,
  onNotify,
  onNewTaskForSubject,
  onEditTask,
  onToggleTask,
  onDeleteTask,
}: SubjectsPageProps) {
  const [subjectTasks, setSubjectTasks] = useState<Task[]>([]);
  const [tasksLoading, setTasksLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [deletingSubject, setDeletingSubject] = useState<Subject | null>(null);
  const [deletingTask, setDeletingTask] = useState<Task | null>(null);
  const [working, setWorking] = useState(false);
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);

  const todayIso = getTodayIso();

  useEffect(() => {
    if (subjects.length === 0) {
      if (selectedSubjectId !== null) onSelectSubject(null);
      return;
    }
    if (!selectedSubjectId || !subjects.some((s) => s._id === selectedSubjectId)) {
      onSelectSubject(subjects[0]._id);
    }
  }, [subjects, selectedSubjectId, onSelectSubject]);

  const activeSubject = subjects.find((s) => s._id === selectedSubjectId) || null;

  const loadSubjectTasks = useCallback(async () => {
    if (!selectedSubjectId) {
      setSubjectTasks([]);
      return;
    }
    setTasksLoading(true);
    setError(null);
    try {
      const list = await tasksApi.list(
        { subject: selectedSubjectId, sortBy: 'dueDate', sortOrder: 'asc' },
        todayIso
      );
      setSubjectTasks(list);
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setTasksLoading(false);
    }
  }, [selectedSubjectId, todayIso]);

  useEffect(() => {
    loadSubjectTasks();
  }, [loadSubjectTasks, refreshKey]);

  const handleSaveSubject = async (payload: SubjectInput, editingId?: string) => {
    if (editingId) {
      const res = await subjectsApi.update(editingId, payload);
      onNotify('success', res.message);
    } else {
      const res = await subjectsApi.create(payload);
      onSelectSubject(res.data._id);
      onNotify('success', res.message);
    }
    onDataChanged();
  };

  const handleDeleteSubject = async (alsoDeleteTasks: boolean) => {
    if (!deletingSubject) return;
    setWorking(true);
    try {
      const msg = await subjectsApi.remove(deletingSubject._id, alsoDeleteTasks);
      onNotify('success', msg);
      if (selectedSubjectId === deletingSubject._id) {
        onSelectSubject(null);
      }
      setDeletingSubject(null);
      onDataChanged();
    } catch (err) {
      onNotify('error', extractApiError(err).message);
    } finally {
      setWorking(false);
    }
  };

  const handleToggleTask = async (task: Task) => {
    setBusyTaskId(task._id);
    try {
      await onToggleTask(task);
    } finally {
      setBusyTaskId(null);
    }
  };

  const handleConfirmDeleteTask = async () => {
    if (!deletingTask) return;
    setWorking(true);
    try {
      await onDeleteTask(deletingTask);
      setDeletingTask(null);
    } finally {
      setWorking(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0F172A] sm:text-[28px]">
            Subjects
          </h1>
          <p className="mt-1 text-sm text-[#475569] tabular-nums">
            {subjects.length} {subjects.length === 1 ? 'course' : 'courses'} registered
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingSubject(null);
            setModalOpen(true);
          }}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#C7DCF6] bg-[#E6F1FC] px-4 py-2 text-sm font-medium text-[#155A96] whitespace-nowrap hover:bg-[#D8E9FA]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add subject</span>
        </button>
      </div>

      {error ? <ErrorBanner message={error} onRetry={loadSubjectTasks} /> : null}

      {subjectsLoading && subjects.length === 0 ? (
        <div className="rounded-xl border border-[#E2E8F0] bg-white">
          <TableSkeleton rows={5} />
        </div>
      ) : subjects.length === 0 ? (
        <div className="rounded-xl border border-[#E2E8F0] bg-white">
          <EmptyState
            title="No subjects added yet"
            description="Create a subject for each college course to organize assignments, labs, exams, and weekly study goals."
            actionLabel="Add first subject"
            onAction={() => {
              setEditingSubject(null);
              setModalOpen(true);
            }}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Subject directory */}
          <section
            aria-label="Course list"
            className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white lg:col-span-5"
          >
            <div className="border-b border-[#EDF2F8] px-5 py-3.5">
              <h2 className="font-display text-sm font-semibold text-[#0F172A]">All subjects</h2>
            </div>
            <ul className="divide-y divide-[#EDF2F8]">
              {subjects.map((subject) => {
                const selected = subject._id === selectedSubjectId;
                return (
                  <li
                    key={subject._id}
                    className={`transition-colors ${
                      selected ? 'bg-[#F1F6FC]' : 'hover:bg-[#F8FAFD]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectSubject(subject._id)}
                      aria-current={selected ? 'true' : undefined}
                      className="flex w-full flex-col gap-2.5 px-5 py-4 text-left"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-[3px]"
                              style={{ backgroundColor: subject.color }}
                              aria-hidden="true"
                            />
                            <span
                              className={`truncate font-display text-sm font-semibold ${
                                selected ? 'text-[#3E2CA6]' : 'text-[#0F172A]'
                              }`}
                            >
                              {subject.name}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-xs text-[#475569]">
                            {[subject.code, subject.instructor].filter(Boolean).join(' · ') ||
                              'No course code listed'}
                          </p>
                        </div>
                        <span className="shrink-0 text-xs font-semibold text-[#334155] tabular-nums">
                          {subject.completedTasks}/{subject.totalTasks}
                        </span>
                      </div>

                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#DCE6F4]">
                        <div
                          className="h-full w-full origin-left transition-transform duration-300"
                          style={{
                            backgroundColor: subject.color,
                            transform: `scaleX(${subject.completionRate / 100})`,
                          }}
                        />
                      </div>

                      <div className="flex items-center justify-between gap-2 text-xs text-[#64748B] tabular-nums">
                        <span>{subject.completionRate}% complete</span>
                        {subject.overdueTasks > 0 ? (
                          <span className="font-medium text-[#B91C1C]">
                            {subject.overdueTasks} overdue
                          </span>
                        ) : (
                          <span>{subject.targetHoursPerWeek}h/wk target</span>
                        )}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* Active subject detail & associated tasks */}
          <section className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white lg:col-span-7">
            {activeSubject ? (
              <>
                <div className="border-b border-[#EDF2F8] p-6">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="h-3 w-3 shrink-0 rounded-[3px]"
                          style={{ backgroundColor: activeSubject.color }}
                          aria-hidden="true"
                        />
                        <h2 className="truncate font-display text-xl font-semibold text-[#0F172A]">
                          {activeSubject.name}
                        </h2>
                      </div>
                      <p className="mt-1 text-sm text-[#475569]">
                        {[activeSubject.code, activeSubject.instructor].filter(Boolean).join(' · ') ||
                          'Course details'}
                      </p>
                      {activeSubject.description ? (
                        <p className="mt-2.5 max-w-prose text-sm leading-relaxed text-[#334155]">
                          {activeSubject.description}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingSubject(activeSubject);
                          setModalOpen(true);
                        }}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#DCE6F4] bg-white px-3 py-1.5 text-xs font-medium text-[#334155] whitespace-nowrap hover:bg-[#F8FAFD]"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingSubject(activeSubject)}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#FECACA] bg-white px-3 py-1.5 text-xs font-medium text-[#B91C1C] whitespace-nowrap hover:bg-[#FEF2F2]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>

                  <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-[#EDF2F8] pt-4 sm:grid-cols-4">
                    <div>
                      <dt className="text-xs text-[#64748B]">Total tasks</dt>
                      <dd className="mt-1 font-display text-lg font-semibold text-[#0F172A] tabular-nums">
                        {activeSubject.totalTasks}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[#64748B]">Completed</dt>
                      <dd className="mt-1 font-display text-lg font-semibold text-[#5B46D9] tabular-nums">
                        {activeSubject.completedTasks}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[#64748B]">Study logged</dt>
                      <dd className="mt-1 font-display text-lg font-semibold text-[#155A96] tabular-nums">
                        {formatDuration(activeSubject.completedStudyMinutes)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[#64748B]">Weekly goal</dt>
                      <dd className="mt-1 font-display text-lg font-semibold text-[#0F172A] tabular-nums">
                        {activeSubject.targetHoursPerWeek}h
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="flex items-center justify-between gap-4 border-b border-[#EDF2F8] bg-[#F8FAFD] px-6 py-3">
                  <h3 className="text-xs font-semibold text-[#334155]">
                    Assigned tasks ({subjectTasks.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => onNewTaskForSubject(activeSubject._id)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#5B46D9] whitespace-nowrap hover:text-[#3E2CA6]"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Add task</span>
                  </button>
                </div>

                {tasksLoading ? (
                  <TableSkeleton rows={4} />
                ) : subjectTasks.length === 0 ? (
                  <EmptyState
                    compact
                    title={`No tasks for ${activeSubject.name}`}
                    description="Add an assignment, lab, quiz, or exam directly to this subject."
                    actionLabel="Add task"
                    onAction={() => onNewTaskForSubject(activeSubject._id)}
                  />
                ) : (
                  <ul className="divide-y divide-[#EDF2F8]">
                    {subjectTasks.map((task) => {
                      const isDone = task.status === 'Completed';
                      const rel = formatRelativeDue(task.dueDate, todayIso, isDone);
                      return (
                        <li
                          key={task._id}
                          className="flex items-center justify-between gap-3 px-6 py-3.5 transition-colors hover:bg-[#F8FAFD]"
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
                              <p className="mt-0.5 text-xs text-[#475569]">
                                {task.category} · {task.priority} priority · {task.status}
                              </p>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            <span
                              className={`text-xs whitespace-nowrap tabular-nums ${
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
                            <button
                              type="button"
                              onClick={() => onEditTask(task)}
                              aria-label={`Edit ${task.title}`}
                              className="flex h-8 w-8 items-center justify-center rounded-md text-[#475569] hover:bg-[#E6F1FC] hover:text-[#155A96]"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingTask(task)}
                              aria-label={`Delete ${task.title}`}
                              className="flex h-8 w-8 items-center justify-center rounded-md text-[#475569] hover:bg-[#FEF2F2] hover:text-[#B91C1C]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </>
            ) : null}
          </section>
        </div>
      )}

      <SubjectModal
        open={modalOpen}
        editingSubject={editingSubject}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSaveSubject}
      />

      <ConfirmDialog
        open={deletingSubject !== null}
        title="Delete subject"
        description={
          deletingSubject
            ? `Remove "${deletingSubject.name}" from your subject list? By default, its ${deletingSubject.totalTasks} ${
                deletingSubject.totalTasks === 1 ? 'task will' : 'tasks will'
              } be kept as unlinked records.`
            : ''
        }
        checkboxLabel={
          deletingSubject && deletingSubject.totalTasks > 0
            ? `Also delete all ${deletingSubject.totalTasks} tasks under this subject`
            : undefined
        }
        confirmLabel="Delete subject"
        destructive
        loading={working}
        onConfirm={handleDeleteSubject}
        onCancel={() => setDeletingSubject(null)}
      />

      <ConfirmDialog
        open={deletingTask !== null}
        title="Delete task"
        description={
          deletingTask
            ? `Permanently delete "${deletingTask.title}"? This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete task"
        destructive
        loading={working}
        onConfirm={handleConfirmDeleteTask}
        onCancel={() => setDeletingTask(null)}
      />
    </div>
  );
}
