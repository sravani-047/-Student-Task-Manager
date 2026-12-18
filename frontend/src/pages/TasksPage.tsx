import { useCallback, useEffect, useState } from 'react';
import { Pencil, Search, Trash2, X } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { ErrorBanner } from '../components/ErrorBanner';
import { TableSkeleton } from '../components/Skeletons';
import { TaskCheckbox } from '../components/TaskCheckbox';
import { extractApiError, tasksApi } from '../services/api';
import {
  TASK_PRIORITIES,
  type Subject,
  type Task,
  type TaskFilterParams,
  type TaskStatus,
} from '../types';
import { formatMediumDate, formatRelativeDue, getTodayIso } from '../utils/date';

interface TasksPageProps {
  subjects: Subject[];
  refreshKey: number;
  initialStatusFilter: string;
  onConsumeInitialFilter: () => void;
  onNewTask: () => void;
  onEditTask: (task: Task) => void;
  onToggleTask: (task: Task) => Promise<void>;
  onChangeStatus: (task: Task, status: TaskStatus) => Promise<void>;
  onDeleteTask: (task: Task) => Promise<void>;
}

const STATUS_TABS = [
  { id: 'all', label: 'All' },
  { id: 'Open', label: 'Open' },
  { id: 'Pending', label: 'Pending' },
  { id: 'In Progress', label: 'In Progress' },
  { id: 'Completed', label: 'Completed' },
  { id: 'Overdue', label: 'Overdue' },
];

type SortOption =
  | 'dueDate:asc'
  | 'dueDate:desc'
  | 'priority:asc'
  | 'title:asc'
  | 'createdAt:desc';

function priorityTextClass(priority: Task['priority']): string {
  if (priority === 'High') return 'font-medium text-[#B91C1C]';
  if (priority === 'Medium') return 'font-medium text-[#B45309]';
  return 'text-[#475569]';
}

function statusTextClass(status: TaskStatus, isOverdue: boolean): string {
  if (status === 'Completed') return 'font-medium text-[#15803D]';
  if (isOverdue) return 'font-medium text-[#B91C1C]';
  if (status === 'In Progress') return 'font-medium text-[#155A96]';
  return 'text-[#475569]';
}

export function TasksPage({
  subjects,
  refreshKey,
  initialStatusFilter,
  onConsumeInitialFilter,
  onNewTask,
  onEditTask,
  onToggleTask,
  onChangeStatus,
  onDeleteTask,
}: TasksPageProps) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>(initialStatusFilter || 'all');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [sortOption, setSortOption] = useState<SortOption>('dueDate:asc');

  const [busyId, setBusyId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Task | null>(null);
  const [deleting, setDeleting] = useState(false);

  const todayIso = getTodayIso();

  useEffect(() => {
    if (initialStatusFilter) {
      setStatusFilter(initialStatusFilter);
      onConsumeInitialFilter();
    }
  }, [initialStatusFilter, onConsumeInitialFilter]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 220);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const loadTasks = useCallback(async () => {
    setError(null);
    const [sortBy, sortOrder] = sortOption.split(':') as [
      TaskFilterParams['sortBy'],
      TaskFilterParams['sortOrder'],
    ];
    try {
      const list = await tasksApi.list(
        {
          search: debouncedSearch || undefined,
          status: statusFilter !== 'all' ? statusFilter : undefined,
          subject: subjectFilter !== 'all' ? subjectFilter : undefined,
          priority: priorityFilter !== 'all' ? priorityFilter : undefined,
          sortBy,
          sortOrder,
        },
        todayIso
      );
      setTasks(list);
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, statusFilter, subjectFilter, priorityFilter, sortOption, todayIso]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks, refreshKey]);

  const hasActiveFilters =
    searchInput.trim().length > 0 ||
    statusFilter !== 'all' ||
    subjectFilter !== 'all' ||
    priorityFilter !== 'all';

  const resetFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setStatusFilter('all');
    setSubjectFilter('all');
    setPriorityFilter('all');
    setSortOption('dueDate:asc');
  };

  const handleToggle = async (task: Task) => {
    setBusyId(task._id);
    try {
      await onToggleTask(task);
    } finally {
      setBusyId(null);
    }
  };

  const handleStatusChange = async (task: Task, next: TaskStatus) => {
    if (task.status === next) return;
    setBusyId(task._id);
    try {
      await onChangeStatus(task, next);
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await onDeleteTask(pendingDelete);
      setPendingDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0F172A] sm:text-[28px]">
            Tasks
          </h1>
          <p className="mt-1 text-sm text-[#475569] tabular-nums">
            {loading && tasks.length === 0
              ? 'Loading tasks...'
              : `${tasks.length} ${tasks.length === 1 ? 'task' : 'tasks'} shown`}
          </p>
        </div>
        {hasActiveFilters ? (
          <button
            type="button"
            onClick={resetFilters}
            className="self-start text-xs font-medium text-[#5B46D9] whitespace-nowrap hover:text-[#3E2CA6] sm:self-auto"
          >
            Reset all filters
          </button>
        ) : null}
      </div>

      {error ? <ErrorBanner message={error} onRetry={loadTasks} /> : null}

      {/* Filter toolbar + table inside a single flat surface */}
      <section className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
        <div className="space-y-3 border-b border-[#EDF2F8] p-4 sm:p-5">
          {/* Status segmented filter + search */}
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div
              role="tablist"
              aria-label="Filter tasks by status"
              className="flex flex-wrap items-center gap-1 rounded-lg bg-[#F1F6FC] p-1"
            >
              {STATUS_TABS.map((tab) => {
                const active = statusFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setStatusFilter(tab.id)}
                    className={`min-h-[34px] rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-white text-[#3E2CA6] shadow-xs'
                        : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="relative w-full lg:w-72">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search tasks by title..."
                aria-label="Search tasks by title"
                className="h-10 w-full rounded-lg border border-[#CBD5E1] bg-white pr-9 pl-9 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#5B46D9] focus:outline-none"
              />
              {searchInput ? (
                <button
                  type="button"
                  onClick={() => setSearchInput('')}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded text-[#64748B] hover:text-[#0F172A]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>
          </div>

          {/* Dropdown filters: Subject, Priority, Sort */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="flex flex-col gap-1 text-xs font-medium text-[#475569]">
              <span>Subject</span>
              <select
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
                className="h-10 rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm font-normal text-[#0F172A] focus:border-[#5B46D9] focus:outline-none"
              >
                <option value="all">All subjects</option>
                {subjects.map((subject) => (
                  <option key={subject._id} value={subject._id}>
                    {subject.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 text-xs font-medium text-[#475569]">
              <span>Priority</span>
              <select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                className="h-10 rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm font-normal text-[#0F172A] focus:border-[#5B46D9] focus:outline-none"
              >
                <option value="all">All priorities</option>
                {TASK_PRIORITIES.map((priority) => (
                  <option key={priority} value={priority}>
                    {priority}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 text-xs font-medium text-[#475569]">
              <span>Sort by</span>
              <select
                value={sortOption}
                onChange={(e) => setSortOption(e.target.value as SortOption)}
                className="h-10 rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm font-normal text-[#0F172A] focus:border-[#5B46D9] focus:outline-none"
              >
                <option value="dueDate:asc">Due date (soonest first)</option>
                <option value="dueDate:desc">Due date (latest first)</option>
                <option value="priority:asc">Priority (high to low)</option>
                <option value="title:asc">Title (A to Z)</option>
                <option value="createdAt:desc">Recently added</option>
              </select>
            </label>
          </div>
        </div>

        {/* Content */}
        {loading ? (
          <TableSkeleton rows={6} />
        ) : tasks.length === 0 ? (
          hasActiveFilters ? (
            <EmptyState
              title="No matching tasks"
              description="Try adjusting your search query or clearing the active subject, priority, or status filters."
              actionLabel="Clear filters"
              onAction={resetFilters}
            />
          ) : (
            <EmptyState
              title="No tasks yet"
              description="Create your first assignment, lab, exam, or reading task to start tracking deadlines."
              actionLabel="Add first task"
              onAction={onNewTask}
            />
          )
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#EDF2F8] bg-[#F8FAFD] text-xs font-medium text-[#475569]">
                    <th className="w-12 py-3 pr-2 pl-5">
                      <span className="sr-only">Complete</span>
                    </th>
                    <th className="px-3 py-3 font-medium">Task</th>
                    <th className="px-3 py-3 font-medium">Subject</th>
                    <th className="px-3 py-3 font-medium">Category</th>
                    <th className="px-3 py-3 font-medium">Priority</th>
                    <th className="px-3 py-3 font-medium">Status</th>
                    <th className="px-3 py-3 font-medium">Due date</th>
                    <th className="py-3 pr-5 pl-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF2F8]">
                  {tasks.map((task) => {
                    const isDone = task.status === 'Completed';
                    const rel = formatRelativeDue(task.dueDate, todayIso, isDone);
                    const isBusy = busyId === task._id;
                    return (
                      <tr
                        key={task._id}
                        className="transition-colors hover:bg-[#F8FAFD]"
                      >
                        <td className="py-3.5 pr-2 pl-5 align-middle">
                          <TaskCheckbox
                            checked={isDone}
                            disabled={isBusy}
                            label={
                              isDone
                                ? `Mark "${task.title}" pending`
                                : `Mark "${task.title}" completed`
                            }
                            onChange={() => handleToggle(task)}
                          />
                        </td>
                        <td className="max-w-[290px] px-3 py-3.5 align-middle">
                          <p
                            className={`truncate font-medium ${
                              isDone ? 'text-[#64748B] line-through' : 'text-[#0F172A]'
                            }`}
                          >
                            {task.title}
                          </p>
                          {task.description ? (
                            <p className="mt-0.5 truncate text-xs text-[#64748B]">
                              {task.description}
                            </p>
                          ) : null}
                        </td>
                        <td className="max-w-[160px] truncate px-3 py-3.5 text-xs text-[#334155]">
                          {task.subjectName}
                        </td>
                        <td className="px-3 py-3.5 text-xs text-[#475569] whitespace-nowrap">
                          {task.category}
                        </td>
                        <td className={`px-3 py-3.5 text-xs whitespace-nowrap ${priorityTextClass(task.priority)}`}>
                          {task.priority}
                        </td>
                        <td className="px-3 py-3.5 align-middle">
                          <select
                            aria-label={`Status for ${task.title}`}
                            value={task.status}
                            disabled={isBusy}
                            onChange={(e) =>
                              handleStatusChange(task, e.target.value as TaskStatus)
                            }
                            className={`h-8 rounded-md border border-transparent bg-transparent pr-6 pl-1.5 text-xs hover:border-[#DCE6F4] hover:bg-white focus:border-[#5B46D9] focus:bg-white focus:outline-none ${statusTextClass(
                              task.status,
                              task.isOverdue
                            )}`}
                          >
                            <option value="Pending" className="text-[#0F172A]">
                              Pending
                            </option>
                            <option value="In Progress" className="text-[#0F172A]">
                              In Progress
                            </option>
                            <option value="Completed" className="text-[#0F172A]">
                              Completed
                            </option>
                          </select>
                        </td>
                        <td className="px-3 py-3.5 align-middle whitespace-nowrap tabular-nums">
                          <div
                            className={`text-xs ${
                              rel.tone === 'overdue'
                                ? 'font-medium text-[#B91C1C]'
                                : rel.tone === 'today'
                                  ? 'font-medium text-[#5B46D9]'
                                  : rel.tone === 'soon'
                                    ? 'font-medium text-[#B45309]'
                                    : 'text-[#334155]'
                            }`}
                          >
                            {rel.label}
                          </div>
                          <div className="text-[11px] text-[#64748B]">
                            {formatMediumDate(task.dueDate)}
                          </div>
                        </td>
                        <td className="py-3.5 pr-5 pl-3 text-right align-middle whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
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
                              onClick={() => setPendingDelete(task)}
                              aria-label={`Delete ${task.title}`}
                              className="flex h-8 w-8 items-center justify-center rounded-md text-[#475569] hover:bg-[#FEF2F2] hover:text-[#B91C1C]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile stacked rows */}
            <ul className="divide-y divide-[#EDF2F8] md:hidden">
              {tasks.map((task) => {
                const isDone = task.status === 'Completed';
                const rel = formatRelativeDue(task.dueDate, todayIso, isDone);
                return (
                  <li key={task._id} className="space-y-2.5 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        <div className="pt-0.5">
                          <TaskCheckbox
                            checked={isDone}
                            disabled={busyId === task._id}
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
                            {task.subjectName} · {task.category} ·{' '}
                            <span className={priorityTextClass(task.priority)}>{task.priority}</span>
                          </p>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEditTask(task)}
                          aria-label={`Edit ${task.title}`}
                          className="flex h-9 w-9 items-center justify-center rounded-md text-[#475569] hover:bg-[#E6F1FC]"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDelete(task)}
                          aria-label={`Delete ${task.title}`}
                          className="flex h-9 w-9 items-center justify-center rounded-md text-[#475569] hover:bg-[#FEF2F2] hover:text-[#B91C1C]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-3 pl-9 text-xs tabular-nums">
                      <span className={statusTextClass(task.status, task.isOverdue)}>
                        {task.isOverdue ? 'Overdue' : task.status}
                      </span>
                      <span className="text-[#475569]">
                        {rel.label} ({formatMediumDate(task.dueDate)})
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Delete task"
        description={
          pendingDelete
            ? `Are you sure you want to permanently delete "${pendingDelete.title}"? This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete task"
        destructive
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
