import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { extractApiError } from '../services/api';
import type { StudySession, StudySessionInput, Subject, Task } from '../types';
import { formatDuration, getTodayIso, timeToMinutes } from '../utils/date';

interface StudySessionModalProps {
  open: boolean;
  subjects: Subject[];
  openTasks: Task[];
  defaultDate: string;
  editingSession: StudySession | null;
  prefillTask?: Task | null;
  onClose: () => void;
  onSubmit: (payload: StudySessionInput, editingId?: string) => Promise<void>;
}

export function StudySessionModal({
  open,
  subjects,
  openTasks,
  defaultDate,
  editingSession,
  prefillTask,
  onClose,
  onSubmit,
}: StudySessionModalProps) {
  const [title, setTitle] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [taskId, setTaskId] = useState('');
  const [scheduledDate, setScheduledDate] = useState(defaultDate || getTodayIso());
  const [startTime, setStartTime] = useState('14:00');
  const [endTime, setEndTime] = useState('15:00');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMessage(null);
    if (editingSession) {
      setTitle(editingSession.title);
      setSubjectId(editingSession.subject || '');
      setTaskId(editingSession.task || '');
      setScheduledDate(editingSession.scheduledDate);
      setStartTime(editingSession.startTime);
      setEndTime(editingSession.endTime);
      setNotes(editingSession.notes || '');
    } else if (prefillTask) {
      setTitle(`Work on: ${prefillTask.title}`.slice(0, 120));
      setSubjectId(prefillTask.subject || '');
      setTaskId(prefillTask._id);
      setScheduledDate(defaultDate || getTodayIso());
      setStartTime('15:00');
      setEndTime('16:30');
      setNotes('');
    } else {
      setTitle('');
      setSubjectId(subjects[0]?._id || '');
      setTaskId('');
      setScheduledDate(defaultDate || getTodayIso());
      setStartTime('14:00');
      setEndTime('15:00');
      setNotes('');
    }
  }, [open, editingSession, prefillTask, defaultDate, subjects]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const duration = timeToMinutes(endTime) - timeToMinutes(startTime);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 2) {
      setErrorMessage('Enter a study block title of at least 2 characters.');
      return;
    }
    if (duration < 5) {
      setErrorMessage('End time must be at least 5 minutes after start time.');
      return;
    }
    if (duration > 720) {
      setErrorMessage('A single study block cannot exceed 12 hours.');
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);
    try {
      const selectedSubject = subjects.find((s) => s._id === subjectId);
      await onSubmit(
        {
          title: title.trim(),
          subjectId: subjectId || null,
          subjectName: selectedSubject ? selectedSubject.name : 'General Study',
          taskId: taskId || null,
          scheduledDate,
          startTime,
          endTime,
          notes: notes.trim(),
        },
        editingSession?._id
      );
      onClose();
    } catch (err) {
      setErrorMessage(extractApiError(err).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#0F172A]/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="study-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="my-auto w-full max-w-lg rounded-xl border border-[#DCE6F4] bg-white p-6">
        <div className="flex items-start justify-between gap-4 border-b border-[#EDF2F8] pb-4">
          <div>
            <h2 id="study-modal-title" className="font-display text-lg font-semibold text-[#0F172A]">
              {editingSession ? 'Edit study block' : 'Schedule study block'}
            </h2>
            <p className="mt-0.5 text-sm text-[#475569]">
              Reserve focused study time and optionally link an existing task.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close study block form"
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
            <label htmlFor="study-title" className="block text-sm font-medium text-[#1E293B]">
              Session focus
            </label>
            <input
              id="study-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Review AVL tree rotations & practice problems"
              maxLength={140}
              required
              autoFocus
              className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#5B46D9] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="study-subject" className="block text-sm font-medium text-[#1E293B]">
                Subject
              </label>
              <select
                id="study-subject"
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2.5 text-sm text-[#0F172A] focus:border-[#5B46D9] focus:outline-none"
              >
                <option value="">General Study</option>
                {subjects.map((subject) => (
                  <option key={subject._id} value={subject._id}>
                    {subject.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="study-date" className="block text-sm font-medium text-[#1E293B]">
                Date
              </label>
              <input
                id="study-date"
                type="date"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                required
                className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] tabular-nums focus:border-[#5B46D9] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="study-start" className="block text-sm font-medium text-[#1E293B]">
                Start time
              </label>
              <input
                id="study-start"
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                required
                className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2.5 text-sm text-[#0F172A] tabular-nums focus:border-[#5B46D9] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="study-end" className="block text-sm font-medium text-[#1E293B]">
                End time
              </label>
              <input
                id="study-end"
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                required
                className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2.5 text-sm text-[#0F172A] tabular-nums focus:border-[#5B46D9] focus:outline-none"
              />
            </div>
            <div className="col-span-2 flex flex-col justify-end sm:col-span-1">
              <span className="text-sm font-medium text-[#1E293B]">Duration</span>
              <div className="mt-1.5 flex h-[42px] items-center rounded-lg border border-[#EDF2F8] bg-[#F8FAFD] px-3 text-sm font-medium text-[#334155] tabular-nums">
                {duration > 0 ? formatDuration(duration) : 'Invalid'}
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="study-task" className="block text-sm font-medium text-[#1E293B]">
              Linked task (optional)
            </label>
            <select
              id="study-task"
              value={taskId}
              onChange={(e) => {
                const nextId = e.target.value;
                setTaskId(nextId);
                const linked = openTasks.find((t) => t._id === nextId);
                if (linked && linked.subject && !subjectId) {
                  setSubjectId(linked.subject);
                }
              }}
              className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2.5 text-sm text-[#0F172A] focus:border-[#5B46D9] focus:outline-none"
            >
              <option value="">None</option>
              {openTasks.map((task) => (
                <option key={task._id} value={task._id}>
                  {task.title} ({task.subjectName})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="study-notes" className="block text-sm font-medium text-[#1E293B]">
              Study plan notes
            </label>
            <textarea
              id="study-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Chapters, goals, or specific problems to finish..."
              maxLength={500}
              className="mt-1.5 w-full resize-none rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#5B46D9] focus:outline-none"
            />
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
              {submitting ? 'Saving...' : editingSession ? 'Save changes' : 'Schedule block'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
