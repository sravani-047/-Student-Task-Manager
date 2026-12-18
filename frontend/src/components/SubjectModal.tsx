import { useEffect, useState, type FormEvent } from 'react';
import { Check, X } from 'lucide-react';
import { extractApiError } from '../services/api';
import { SUBJECT_COLOR_SWATCHES, type Subject, type SubjectInput } from '../types';

interface SubjectModalProps {
  open: boolean;
  editingSubject: Subject | null;
  onClose: () => void;
  onSubmit: (payload: SubjectInput, editingId?: string) => Promise<void>;
}

export function SubjectModal({
  open,
  editingSubject,
  onClose,
  onSubmit,
}: SubjectModalProps) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [instructor, setInstructor] = useState('');
  const [color, setColor] = useState(SUBJECT_COLOR_SWATCHES[0].value);
  const [targetHoursPerWeek, setTargetHoursPerWeek] = useState('6');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setErrorMessage(null);
    setFieldErrors({});
    if (editingSubject) {
      setName(editingSubject.name);
      setCode(editingSubject.code || '');
      setInstructor(editingSubject.instructor || '');
      setColor(editingSubject.color || SUBJECT_COLOR_SWATCHES[0].value);
      setTargetHoursPerWeek(String(editingSubject.targetHoursPerWeek ?? 6));
      setDescription(editingSubject.description || '');
    } else {
      setName('');
      setCode('');
      setInstructor('');
      setColor(SUBJECT_COLOR_SWATCHES[0].value);
      setTargetHoursPerWeek('6');
      setDescription('');
    }
  }, [open, editingSubject]);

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
    if (name.trim().length < 2) {
      setFieldErrors({ name: 'Subject name must be at least 2 characters.' });
      setErrorMessage('Please enter a valid subject name.');
      return;
    }

    const hours = Number(targetHoursPerWeek);
    if (!Number.isFinite(hours) || hours < 0 || hours > 60) {
      setFieldErrors({ targetHoursPerWeek: 'Enter weekly hours between 0 and 60.' });
      setErrorMessage('Please enter valid weekly study target hours.');
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);
    setFieldErrors({});

    try {
      await onSubmit(
        {
          name: name.trim(),
          code: code.trim(),
          instructor: instructor.trim(),
          color,
          targetHoursPerWeek: hours,
          description: description.trim(),
        },
        editingSubject?._id
      );
      onClose();
    } catch (err) {
      const parsed = extractApiError(err);
      setErrorMessage(parsed.message);
      if (parsed.fieldErrors) setFieldErrors(parsed.fieldErrors);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#0F172A]/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="subject-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="my-auto w-full max-w-lg rounded-xl border border-[#DCE6F4] bg-white p-6">
        <div className="flex items-start justify-between gap-4 border-b border-[#EDF2F8] pb-4">
          <div>
            <h2
              id="subject-modal-title"
              className="font-display text-lg font-semibold text-[#0F172A]"
            >
              {editingSubject ? 'Edit subject' : 'Add subject'}
            </h2>
            <p className="mt-0.5 text-sm text-[#475569]">
              Group assignments, exams, and study sessions under each course.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close subject form"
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
            <label htmlFor="subject-name" className="block text-sm font-medium text-[#1E293B]">
              Subject name
            </label>
            <input
              id="subject-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Operating Systems"
              maxLength={80}
              required
              autoFocus
              className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#5B46D9] focus:outline-none"
            />
            {fieldErrors.name ? (
              <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.name}</p>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="subject-code" className="block text-sm font-medium text-[#1E293B]">
                Course code
              </label>
              <input
                id="subject-code"
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="e.g. CS 320"
                maxLength={20}
                className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#5B46D9] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="subject-hours" className="block text-sm font-medium text-[#1E293B]">
                Weekly study target (hours)
              </label>
              <input
                id="subject-hours"
                type="number"
                min={0}
                max={60}
                step={0.5}
                value={targetHoursPerWeek}
                onChange={(e) => setTargetHoursPerWeek(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] tabular-nums focus:border-[#5B46D9] focus:outline-none"
              />
              {fieldErrors.targetHoursPerWeek ? (
                <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.targetHoursPerWeek}</p>
              ) : null}
            </div>
          </div>

          <div>
            <label htmlFor="subject-instructor" className="block text-sm font-medium text-[#1E293B]">
              Instructor
            </label>
            <input
              id="subject-instructor"
              type="text"
              value={instructor}
              onChange={(e) => setInstructor(e.target.value)}
              placeholder="e.g. Dr. Priya Nair"
              maxLength={80}
              className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#5B46D9] focus:outline-none"
            />
          </div>

          <div>
            <span className="block text-sm font-medium text-[#1E293B]">Course color marker</span>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {SUBJECT_COLOR_SWATCHES.map((swatch) => {
                const selected = color.toLowerCase() === swatch.value.toLowerCase();
                return (
                  <button
                    key={swatch.value}
                    type="button"
                    onClick={() => setColor(swatch.value)}
                    aria-label={swatch.label}
                    aria-pressed={selected}
                    className={`flex h-8 w-8 items-center justify-center rounded-md border transition-transform ${
                      selected
                        ? 'scale-105 border-[#0F172A] ring-2 ring-[#E6F1FC]'
                        : 'border-transparent hover:scale-105'
                    }`}
                    style={{ backgroundColor: swatch.value }}
                  >
                    {selected ? <Check className="h-4 w-4 text-white" strokeWidth={2.5} /> : null}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="subject-description"
              className="block text-sm font-medium text-[#1E293B]"
            >
              Notes
            </label>
            <textarea
              id="subject-description"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Topics covered, lab section, or office hours..."
              maxLength={300}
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
              {submitting ? 'Saving...' : editingSubject ? 'Save changes' : 'Add subject'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
