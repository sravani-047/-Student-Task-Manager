import type { Request, Response } from 'express';
import mongoose from 'mongoose';
import { HttpError } from '../middleware/errorHandler.ts';
import { createTaskSchema, updateTaskSchema } from '../middleware/validate.ts';
import { StudySession } from '../models/StudySession.ts';
import { Subject } from '../models/Subject.ts';
import {
  TASK_CATEGORIES,
  TASK_PRIORITIES,
  TASK_STATUSES,
  Task,
  type TaskCategory,
  type TaskPriority,
  type TaskStatus,
} from '../models/Task.ts';
import {
  endOfDayUtc,
  escapeRegex,
  getQueryString,
  ISO_DATE_RE,
  isValidObjectId,
  parseDueDate,
  resolveTodayIso,
  startOfDayUtc,
  toIsoDateUtc,
} from '../utils/dates.ts';

function serializeTask(
  doc: {
    _id: unknown;
    title: string;
    description: string;
    subject: unknown;
    subjectName: string;
    category: TaskCategory;
    dueDate: Date;
    priority: TaskPriority;
    status: TaskStatus;
    estimatedMinutes: number;
    completedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
  },
  todayIso: string,
  colorMap?: Map<string, string>
) {
  const dueIso = toIsoDateUtc(new Date(doc.dueDate));
  const subjectId = doc.subject ? String(doc.subject) : null;
  const isOverdue = doc.status !== 'Completed' && dueIso < todayIso;
  return {
    _id: String(doc._id),
    title: doc.title,
    description: doc.description,
    subject: subjectId,
    subjectName: doc.subjectName,
    subjectColor: (subjectId && colorMap?.get(subjectId)) || '#2589D8',
    category: doc.category,
    dueDate: dueIso,
    priority: doc.priority,
    status: doc.status,
    estimatedMinutes: doc.estimatedMinutes,
    isOverdue,
    completedAt: doc.completedAt ? new Date(doc.completedAt).toISOString() : null,
    createdAt: new Date(doc.createdAt).toISOString(),
    updatedAt: new Date(doc.updatedAt).toISOString(),
  };
}

async function resolveSubjectAssignment(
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

  const trimmedName = subjectName?.trim();
  if (!trimmedName) {
    throw new HttpError(400, 'Please select or enter a subject.', {
      subjectName: 'Subject is required.',
    });
  }

  const existingByName = await Subject.findOne({
    name: { $regex: new RegExp(`^${escapeRegex(trimmedName)}$`, 'i') },
  }).lean();

  if (existingByName) {
    return { subject: existingByName._id, subjectName: existingByName.name };
  }

  // Create the subject record automatically when the student enters a new subject name.
  const palette = ['#5B46D9', '#2589D8', '#0D9488', '#7C3AED', '#0284C7', '#4F46E5'];
  const count = await Subject.countDocuments();
  const created = await Subject.create({
    name: trimmedName,
    color: palette[count % palette.length],
  });
  return { subject: created._id, subjectName: created.name };
}

const PRIORITY_RANK: Record<TaskPriority, number> = {
  High: 3,
  Medium: 2,
  Low: 1,
};

export async function listTasks(req: Request, res: Response): Promise<void> {
  const todayIso = resolveTodayIso(req.query.today);
  const filter: Record<string, unknown> = {};

  const search = getQueryString(req.query.search);
  if (search) {
    const safeSearch = escapeRegex(search.slice(0, 100));
    filter.$or = [
      { title: { $regex: new RegExp(safeSearch, 'i') } },
      { subjectName: { $regex: new RegExp(safeSearch, 'i') } },
      { description: { $regex: new RegExp(safeSearch, 'i') } },
    ];
  }

  const subjectParam = getQueryString(req.query.subject);
  if (subjectParam && subjectParam !== 'all') {
    const looksLikeId = /^[a-fA-F0-9]{24}$/.test(subjectParam);
    if (looksLikeId) {
      filter.subject = new mongoose.Types.ObjectId(subjectParam);
    } else {
      filter.subjectName = {
        $regex: new RegExp(`^${escapeRegex(subjectParam.slice(0, 80))}$`, 'i'),
      };
    }
  }

  const priorityParam = getQueryString(req.query.priority);
  if (priorityParam && (TASK_PRIORITIES as readonly string[]).includes(priorityParam)) {
    filter.priority = priorityParam;
  }

  const statusParam = getQueryString(req.query.status);
  if (statusParam === 'Overdue') {
    filter.status = { $ne: 'Completed' };
    filter.dueDate = { $lt: startOfDayUtc(todayIso) };
  } else if (statusParam === 'Open') {
    filter.status = { $ne: 'Completed' };
  } else if (statusParam && (TASK_STATUSES as readonly string[]).includes(statusParam)) {
    filter.status = statusParam;
  }

  const categoryParam = getQueryString(req.query.category);
  if (categoryParam && (TASK_CATEGORIES as readonly string[]).includes(categoryParam)) {
    filter.category = categoryParam;
  }

  const fromParam = getQueryString(req.query.from);
  const toParam = getQueryString(req.query.to);
  if (fromParam && ISO_DATE_RE.test(fromParam)) {
    filter.dueDate = {
      ...(typeof filter.dueDate === 'object' && filter.dueDate !== null ? filter.dueDate : {}),
      $gte: startOfDayUtc(fromParam),
    };
  }
  if (toParam && ISO_DATE_RE.test(toParam)) {
    filter.dueDate = {
      ...(typeof filter.dueDate === 'object' && filter.dueDate !== null ? filter.dueDate : {}),
      $lte: endOfDayUtc(toParam),
    };
  }

  const sortBy = getQueryString(req.query.sortBy) || 'dueDate';
  const sortOrder = getQueryString(req.query.sortOrder) === 'desc' ? -1 : 1;

  const sortMap: Record<string, Record<string, 1 | -1>> = {
    dueDate: { dueDate: sortOrder, createdAt: -1 },
    title: { title: sortOrder },
    createdAt: { createdAt: sortOrder },
    status: { status: sortOrder, dueDate: 1 },
  };
  const dbSort = sortMap[sortBy] ?? { dueDate: 1, createdAt: -1 };

  const [tasks, subjects] = await Promise.all([
    Task.find(filter).sort(dbSort).lean(),
    Subject.find().select('_id color').lean(),
  ]);

  const colorMap = new Map<string, string>();
  for (const s of subjects) {
    colorMap.set(String(s._id), s.color);
  }

  const serialized = tasks.map((task) => serializeTask(task, todayIso, colorMap));

  if (sortBy === 'priority') {
    serialized.sort((a, b) => {
      const diff = (PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority]) * sortOrder;
      return diff !== 0 ? diff : a.dueDate.localeCompare(b.dueDate);
    });
  }

  res.json({ success: true, data: serialized, total: serialized.length });
}

export async function getTaskById(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    throw new HttpError(400, 'Invalid task ID.');
  }

  const task = await Task.findById(id).lean();
  if (!task) {
    throw new HttpError(404, 'Task not found.');
  }

  const todayIso = resolveTodayIso(req.query.today);
  const subjectDoc = task.subject ? await Subject.findById(task.subject).select('color').lean() : null;
  const colorMap = new Map<string, string>();
  if (task.subject && subjectDoc) {
    colorMap.set(String(task.subject), subjectDoc.color);
  }

  res.json({ success: true, data: serializeTask(task, todayIso, colorMap) });
}

export async function createTask(req: Request, res: Response): Promise<void> {
  const parsed = createTaskSchema.parse(req.body);
  const dueDate = parseDueDate(parsed.dueDate);
  if (!dueDate) {
    throw new HttpError(400, 'Please enter a valid due date.', {
      dueDate: 'Invalid date format.',
    });
  }

  const resolvedSubject = await resolveSubjectAssignment(parsed.subjectId, parsed.subjectName);
  const completedAt = parsed.status === 'Completed' ? new Date() : null;

  const created = await Task.create({
    title: parsed.title,
    description: parsed.description,
    subject: resolvedSubject.subject,
    subjectName: resolvedSubject.subjectName,
    category: parsed.category,
    dueDate,
    priority: parsed.priority,
    status: parsed.status,
    estimatedMinutes: parsed.estimatedMinutes,
    completedAt,
  });

  const subjectDoc = resolvedSubject.subject
    ? await Subject.findById(resolvedSubject.subject).select('color').lean()
    : null;
  const colorMap = new Map<string, string>();
  if (resolvedSubject.subject && subjectDoc) {
    colorMap.set(String(resolvedSubject.subject), subjectDoc.color);
  }

  const todayIso = resolveTodayIso(req.query.today);
  res.status(201).json({
    success: true,
    message: `Task "${created.title}" added.`,
    data: serializeTask(created.toObject(), todayIso, colorMap),
  });
}

export async function updateTask(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    throw new HttpError(400, 'Invalid task ID.');
  }

  const parsed = updateTaskSchema.parse(req.body);
  const existing = await Task.findById(id);
  if (!existing) {
    throw new HttpError(404, 'Task not found.');
  }

  if (parsed.subjectId !== undefined || parsed.subjectName !== undefined) {
    const resolvedSubject = await resolveSubjectAssignment(parsed.subjectId, parsed.subjectName);
    existing.subject = resolvedSubject.subject;
    existing.subjectName = resolvedSubject.subjectName;
  }

  if (parsed.dueDate !== undefined) {
    const dueDate = parseDueDate(parsed.dueDate);
    if (!dueDate) {
      throw new HttpError(400, 'Please enter a valid due date.', {
        dueDate: 'Invalid date format.',
      });
    }
    existing.dueDate = dueDate;
  }

  if (parsed.title !== undefined) existing.title = parsed.title;
  if (parsed.description !== undefined) existing.description = parsed.description;
  if (parsed.category !== undefined) existing.category = parsed.category;
  if (parsed.priority !== undefined) existing.priority = parsed.priority;
  if (parsed.estimatedMinutes !== undefined) existing.estimatedMinutes = parsed.estimatedMinutes;

  if (parsed.status !== undefined) {
    const wasCompleted = existing.status === 'Completed';
    existing.status = parsed.status;
    if (parsed.status === 'Completed' && !wasCompleted) {
      existing.completedAt = new Date();
    } else if (parsed.status !== 'Completed') {
      existing.completedAt = null;
    }
  }

  await existing.save();

  const subjectDoc = existing.subject
    ? await Subject.findById(existing.subject).select('color').lean()
    : null;
  const colorMap = new Map<string, string>();
  if (existing.subject && subjectDoc) {
    colorMap.set(String(existing.subject), subjectDoc.color);
  }

  const todayIso = resolveTodayIso(req.query.today);
  res.json({
    success: true,
    message:
      parsed.status === 'Completed'
        ? `Marked "${existing.title}" as completed.`
        : `Task "${existing.title}" updated.`,
    data: serializeTask(existing.toObject(), todayIso, colorMap),
  });
}

export async function deleteTask(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    throw new HttpError(400, 'Invalid task ID.');
  }

  const deleted = await Task.findByIdAndDelete(id);
  if (!deleted) {
    throw new HttpError(404, 'Task not found.');
  }

  await StudySession.updateMany({ task: deleted._id }, { $set: { task: null } });

  res.json({
    success: true,
    message: `Task "${deleted.title}" deleted.`,
  });
}
