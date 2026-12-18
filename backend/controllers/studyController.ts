import type { Request, Response } from 'express';
import mongoose from 'mongoose';
import { HttpError } from '../middleware/errorHandler.ts';
import {
  createStudySessionSchema,
  updateStudySessionSchema,
} from '../middleware/validate.ts';
import { StudySession } from '../models/StudySession.ts';
import { Subject } from '../models/Subject.ts';
import { Task } from '../models/Task.ts';
import {
  escapeRegex,
  getQueryString,
  ISO_DATE_RE,
  isValidObjectId,
  timeToMinutes,
} from '../utils/dates.ts';

async function resolveSessionSubject(
  subjectId: string | null | undefined,
  subjectName: string | undefined
): Promise<{ subject: mongoose.Types.ObjectId | null; subjectName: string }> {
  if (subjectId) {
    const found = await Subject.findById(subjectId).lean();
    if (!found) {
      throw new HttpError(400, 'Selected subject was not found.', {
        subjectId: 'Please select a valid subject.',
      });
    }
    return { subject: found._id, subjectName: found.name };
  }
  const trimmed = subjectName?.trim();
  if (!trimmed) {
    return { subject: null, subjectName: 'General Study' };
  }
  const match = await Subject.findOne({
    name: { $regex: new RegExp(`^${escapeRegex(trimmed)}$`, 'i') },
  }).lean();
  return match
    ? { subject: match._id, subjectName: match.name }
    : { subject: null, subjectName: trimmed };
}

export async function listStudySessions(req: Request, res: Response): Promise<void> {
  const filter: Record<string, unknown> = {};

  const date = getQueryString(req.query.date);
  const from = getQueryString(req.query.from);
  const to = getQueryString(req.query.to);

  if (date && ISO_DATE_RE.test(date)) {
    filter.scheduledDate = date;
  } else if ((from && ISO_DATE_RE.test(from)) || (to && ISO_DATE_RE.test(to))) {
    const range: Record<string, string> = {};
    if (from && ISO_DATE_RE.test(from)) range.$gte = from;
    if (to && ISO_DATE_RE.test(to)) range.$lte = to;
    filter.scheduledDate = range;
  }

  const subjectParam = getQueryString(req.query.subject);
  if (subjectParam && isValidObjectId(subjectParam)) {
    filter.subject = new mongoose.Types.ObjectId(subjectParam);
  }

  const [sessions, subjects] = await Promise.all([
    StudySession.find(filter)
      .sort({ scheduledDate: 1, startTime: 1 })
      .populate('task', 'title status dueDate')
      .lean(),
    Subject.find().select('_id color').lean(),
  ]);

  const colorMap = new Map<string, string>();
  for (const s of subjects) {
    colorMap.set(String(s._id), s.color);
  }

  const data = sessions.map((session) => {
    const subjectId = session.subject ? String(session.subject) : null;
    const populatedTask =
      session.task && typeof session.task === 'object' && 'title' in session.task
        ? (session.task as unknown as { _id: unknown; title: string; status: string })
        : null;

    return {
      _id: String(session._id),
      title: session.title,
      subject: subjectId,
      subjectName: session.subjectName,
      subjectColor: (subjectId && colorMap.get(subjectId)) || '#2589D8',
      task: populatedTask ? String(populatedTask._id) : null,
      taskTitle: populatedTask ? populatedTask.title : null,
      scheduledDate: session.scheduledDate,
      startTime: session.startTime,
      endTime: session.endTime,
      durationMinutes: session.durationMinutes,
      notes: session.notes,
      completed: session.completed,
      completedAt: session.completedAt ? new Date(session.completedAt).toISOString() : null,
      createdAt: new Date(session.createdAt).toISOString(),
    };
  });

  res.json({ success: true, data });
}

export async function createStudySession(req: Request, res: Response): Promise<void> {
  const parsed = createStudySessionSchema.parse(req.body);
  const resolvedSubject = await resolveSessionSubject(parsed.subjectId, parsed.subjectName);

  let taskObjectId: mongoose.Types.ObjectId | null = null;
  if (parsed.taskId) {
    const taskDoc = await Task.findById(parsed.taskId).select('_id').lean();
    if (!taskDoc) {
      throw new HttpError(400, 'Linked task was not found.');
    }
    taskObjectId = taskDoc._id;
  }

  const durationMinutes = timeToMinutes(parsed.endTime) - timeToMinutes(parsed.startTime);

  const created = await StudySession.create({
    title: parsed.title,
    subject: resolvedSubject.subject,
    subjectName: resolvedSubject.subjectName,
    task: taskObjectId,
    scheduledDate: parsed.scheduledDate,
    startTime: parsed.startTime,
    endTime: parsed.endTime,
    durationMinutes,
    notes: parsed.notes,
    completed: parsed.completed,
    completedAt: parsed.completed ? new Date() : null,
  });

  res.status(201).json({
    success: true,
    message: `Study block "${created.title}" scheduled.`,
    data: {
      ...created.toObject(),
      _id: String(created._id),
      subject: created.subject ? String(created.subject) : null,
      task: created.task ? String(created.task) : null,
    },
  });
}

export async function updateStudySession(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    throw new HttpError(400, 'Invalid study session ID.');
  }

  const parsed = updateStudySessionSchema.parse(req.body);
  const existing = await StudySession.findById(id);
  if (!existing) {
    throw new HttpError(404, 'Study session not found.');
  }

  if (parsed.subjectId !== undefined || parsed.subjectName !== undefined) {
    const resolvedSubject = await resolveSessionSubject(parsed.subjectId, parsed.subjectName);
    existing.subject = resolvedSubject.subject;
    existing.subjectName = resolvedSubject.subjectName;
  }

  if (parsed.taskId !== undefined) {
    if (parsed.taskId === null) {
      existing.task = null;
    } else {
      const taskDoc = await Task.findById(parsed.taskId).select('_id').lean();
      if (!taskDoc) {
        throw new HttpError(400, 'Linked task was not found.');
      }
      existing.task = taskDoc._id;
    }
  }

  const nextStart = parsed.startTime ?? existing.startTime;
  const nextEnd = parsed.endTime ?? existing.endTime;
  const diff = timeToMinutes(nextEnd) - timeToMinutes(nextStart);
  if (diff < 5) {
    throw new HttpError(400, 'End time must be at least 5 minutes after start time.', {
      endTime: 'End time must be after start time.',
    });
  }
  if (diff > 720) {
    throw new HttpError(400, 'A single study block cannot exceed 12 hours.', {
      endTime: 'Session cannot exceed 12 hours.',
    });
  }

  if (parsed.title !== undefined) existing.title = parsed.title;
  if (parsed.scheduledDate !== undefined) existing.scheduledDate = parsed.scheduledDate;
  existing.startTime = nextStart;
  existing.endTime = nextEnd;
  existing.durationMinutes = diff;
  if (parsed.notes !== undefined) existing.notes = parsed.notes;

  if (parsed.completed !== undefined) {
    const wasCompleted = existing.completed;
    existing.completed = parsed.completed;
    if (parsed.completed && !wasCompleted) {
      existing.completedAt = new Date();
    } else if (!parsed.completed) {
      existing.completedAt = null;
    }
  }

  await existing.save();

  res.json({
    success: true,
    message:
      parsed.completed === true
        ? `Completed study block "${existing.title}".`
        : `Study block "${existing.title}" updated.`,
    data: {
      ...existing.toObject(),
      _id: String(existing._id),
      subject: existing.subject ? String(existing.subject) : null,
      task: existing.task ? String(existing.task) : null,
    },
  });
}

export async function deleteStudySession(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    throw new HttpError(400, 'Invalid study session ID.');
  }

  const deleted = await StudySession.findByIdAndDelete(id);
  if (!deleted) {
    throw new HttpError(404, 'Study session not found.');
  }

  res.json({
    success: true,
    message: `Study block "${deleted.title}" removed.`,
  });
}
