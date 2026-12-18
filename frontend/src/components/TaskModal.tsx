import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { extractApiError } from '../services/api';
import {
  TASK_CATEGORIES,
  TASK_PRIORITIES,
  TASK_STATUSES,
  type Subject,
  type Task,
  type TaskCategory,
  type TaskInput,
  type TaskPriority,
  type TaskStatus,
} from '../types';
import { getTodayIso } from '../utils/date';

interface TaskModalProps {
  open: boolean;
  subjects: Subject[];
  editingTask: Task | null;
  defaultSubjectId?: string | null;
  defaultDueDate?: string | null;
  onClose: () => void;
  onSubmit: (payload: TaskInput, editingId?: string) => Promise<void>;
}

const NEW_SUBJECT_OPTION = '__new__';

export function TaskModal({
  open,
  subjects,
  editingTask,
  defaultSubjectId,
  defaultDueDate,
  onClose,
  onSubmit,
}: TaskModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [subjectMode, setSubjectMode] = useState<string>('');
  const [customSubjectName, setCustomSubjectName] = useState('');
  const [category, setCategory] = useState<TaskCategory>('Assignment');
  const [dueDate, setDueDate] = useState(getTodayIso());
  const [priority, setPriority] = useState<TaskPriority>('Medium');
  const [status, setStatus] = useState<TaskStatus>('Pending');
  const [estimatedMinutes, setEstimatedMinutes] = useState('60');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setErrorMessage(null);
    setFieldErrors({});

    if (editingTask) {
      setTitle(editingTask.title);
      setDescription(editingTask.description || '');
      if (editingTask.subject && subjects.some((s) => s._id === editingTask.subject)) {
        setSubjectMode(editingTask.subject);
        setCustomSubjectName('');
      } else {
        setSubjectMode(NEW_SUBJECT_OPTION);
        setCustomSubjectName(editingTask.subjectName || '');
      }
      setCategory(editingTask.category);
      setDueDate(editingTask.dueDate.slice(0, 10));
      setPriority(editingTask.priority);
      setStatus(editingTask.status);
      setEstimatedMinutes(String(editingTask.estimatedMinutes || 60));
    } else {
      setTitle('');
      setDescription('');
      if (defaultSubjectId && subjects.some((s) => s._id === defaultSubjectId)) {
        setSubjectMode(defaultSubjectId);
        setCustomSubjectName('');
      } else if (subjects.length > 0) {
        setSubjectMode(subjects[0]._id);
        setCustomSubjectName('');
      } else {
        setSubjectMode(NEW_SUBJECT_OPTION);
        setCustomSubjectName('');
      }
      setCategory('Assignment');
      setDueDate(defaultDueDate || getTodayIso());
      setPriority('Medium');
      setStatus('Pending');
      setEstimatedMinutes('60');
    }
  }, [open, editingTask, subjects, defaultSubjectId, defaultDueDate]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};

    if (title.trim().length < 2) {
      nextErrors.title = 'Enter a task title of at least 2 characters.';
    }
    const isCustom = subjectMode === NEW_SUBJECT_OPTION || subjects.length === 0;
    if (isCustom && customSubjectName.trim().length < 2) {
      nextErrors.subjectName = 'Enter a subject name of at least 2 characters.';
    }
    if (!dueDate) {
      nextErrors.dueDate = 'Choose a due date.';
    }
    const minutesNum = Number(estimatedMinutes);
    if (!Number.isFinite(minutesNum) || minutesNum < 5 || minutesNum > 1440) {
      nextErrors.estimatedMinutes = 'Enter a duration between 5 and 1440 minutes.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setErrorMessage('Please review the highlighted fields.');
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);
    setFieldErrors({});

    try {
      const payload: TaskInput = {
        title: title.trim(),
        description: description.trim(),
        subjectId: isCustom ? null : subjectMode,
        subjectName: isCustom ? customSubjectName.trim() : undefined,
        category,
        dueDate,
        priority,
        status,
        estimatedMinutes: Math.round(minutesNum),
      };
      await onSubmit(payload, editingTask?._id);
      onClose();
    } catch (err) {
      const parsed = extractApiError(err);
      setErrorMessage(parsed.message);
      if (parsed.fieldErrors) setFieldErrors(parsed.fieldErrors);
    } finally {
      setSubmitting(false);
    }
  };

  const isCustomSubject = subjectMode === NEW_SUBJECT_OPTION || subjects.length === 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#0F172A]/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="my-auto w-full max-w-xl rounded-xl border border-[#DCE6F4] bg-white p-6">
        <div className="flex items-start justify-between gap-4 border-b border-[#EDF2F8] pb-4">
          <div>
            <h2 id="task-modal-title" className="font-display text-lg font-semibold text-[#0F172A]">
              {editingTask ? 'Edit task' : 'Add new task'}
            </h2>
            <p className="mt-0.5 text-sm text-[#475569]">
              {editingTask
                ? 'Update task details, deadline, priority, or progress status.'
                : 'Track an assignment, exam, lab, or reading in your workspace.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close task form"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#F1F6FC] hover:text-[#0F172A]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
          {errorMessage ? (
            <div
              role="alert"
              className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-sm text-[#991B1B]"
            >
              {errorMessage}
            </div>
          ) : null}

          <div>
            <label htmlFor="task-title" className="block text-sm font-medium text-[#1E293B]">
              Task title
            </label>
            <input
              id="task-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Complete BCNF normalization worksheet"
              maxLength={140}
              required
              autoFocus
              className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#5B46D9] focus:outline-none"
            />
            {fieldErrors.title ? (
              <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.title}</p>
            ) : null}
          </div>

          <div>
            <label htmlFor="task-description" className="block text-sm font-medium text-[#1E293B]">
              Description
            </label>
            <textarea
              id="task-description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add requirements, rubric notes, or submission links..."
              maxLength={1500}
              className="mt-1.5 w-full resize-none rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#5B46D9] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="task-subject" className="block text-sm font-medium text-[#1E293B]">
                Subject
              </label>
              <select
                id="task-subject"
                value={isCustomSubject ? NEW_SUBJECT_OPTION : subjectMode}
                onChange={(e) => setSubjectMode(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2.5 text-sm text-[#0F172A] focus:border-[#5B46D9] focus:outline-none"
              >
                {subjects.map((subject) => (
                  <option key={subject._id} value={subject._id}>
                    {subject.code ? `${subject.code} — ${subject.name}` : subject.name}
                  </option>
                ))}
                <option value={NEW_SUBJECT_OPTION}>+ Create new subject...</option>
              </select>
              {isCustomSubject ? (
                <input
                  type="text"
                  value={customSubjectName}
                  onChange={(e) => setCustomSubjectName(e.target.value)}
                  placeholder="Enter new subject name"
                  maxLength={80}
                  aria-label="New subject name"
                  className="mt-2 w-full rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#5B46D9] focus:outline-none"
                />
              ) : null}
              {fieldErrors.subjectName || fieldErrors.subjectId ? (
                <p className="mt-1 text-xs text-[#B91C1C]">
                  {fieldErrors.subjectName || fieldErrors.subjectId}
                </p>
              ) : null}
            </div>

            <div>
              <label htmlFor="task-category" className="block text-sm font-medium text-[#1E293B]">
                Category
              </label>
              <select
                id="task-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as TaskCategory)}
                className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2.5 text-sm text-[#0F172A] focus:border-[#5B46D9] focus:outline-none"
              >
                {TASK_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="task-due-date" className="block text-sm font-medium text-[#1E293B]">
                Due date
              </label>
              <input
                id="task-due-date"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                required
                className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] tabular-nums focus:border-[#5B46D9] focus:outline-none"
              />
              {fieldErrors.dueDate ? (
                <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.dueDate}</p>
              ) : null}
            </div>

            <div>
              <label htmlFor="task-estimate" className="block text-sm font-medium text-[#1E293B]">
                Estimated effort (minutes)
              </label>
              <input
                id="task-estimate"
                type="number"
                min={5}
                max={1440}
                step={5}
                value={estimatedMinutes}
                onChange={(e) => setEstimatedMinutes(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] tabular-nums focus:border-[#5B46D9] focus:outline-none"
              />
              {fieldErrors.estimatedMinutes ? (
                <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.estimatedMinutes}</p>
              ) : null}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="task-priority" className="block text-sm font-medium text-[#1E293B]">
                Priority
              </label>
              <select
                id="task-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2.5 text-sm text-[#0F172A] focus:border-[#5B46D9] focus:outline-none"
              >
                {TASK_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="task-status" className="block text-sm font-medium text-[#1E293B]">
                Status
              </label>
              <select
                id="task-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
                className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2.5 text-sm text-[#0F172A] focus:border-[#5B46D9] focus:outline-none"
              >
                {TASK_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-[#EDF2F8] pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="min-h-[40px] rounded-lg border border-[#DCE6F4] bg-white px-4 py-2 text-sm font-medium text-[#334155] whitespace-nowrap hover:bg-[#F8FAFD] disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[40px] rounded-lg bg-[#5B46D9] px-5 py-2 text-sm font-medium text-white whitespace-nowrap hover:bg-[#4C38C2] disabled:opacity-60"
            >
              {submitting ? 'Saving...' : editingTask ? 'Save changes' : 'Create task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
