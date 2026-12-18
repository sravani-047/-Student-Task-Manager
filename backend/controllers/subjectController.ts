import type { Request, Response } from 'express';
import mongoose from 'mongoose';
import { HttpError } from '../middleware/errorHandler.ts';
import { createSubjectSchema, updateSubjectSchema } from '../middleware/validate.ts';
import { StudySession } from '../models/StudySession.ts';
import { Subject } from '../models/Subject.ts';
import { Task } from '../models/Task.ts';
import { escapeRegex, isValidObjectId, resolveTodayIso, startOfDayUtc } from '../utils/dates.ts';

export async function listSubjects(req: Request, res: Response): Promise<void> {
  const todayIso = resolveTodayIso(req.query.today);
  const todayStart = startOfDayUtc(todayIso);

  const [subjects, taskCounts, studyCounts] = await Promise.all([
    Subject.find().sort({ name: 1 }).lean(),
    Task.aggregate<{
      _id: mongoose.Types.ObjectId | null;
      subjectName: string;
      totalTasks: number;
      completedTasks: number;
      pendingTasks: number;
      inProgressTasks: number;
      overdueTasks: number;
    }>([
      {
        $group: {
          _id: '$subject',
          subjectName: { $first: '$subjectName' },
          totalTasks: { $sum: 1 },
          completedTasks: {
            $sum: { $cond: [{ $eq: ['$status', 'Completed'] }, 1, 0] },
          },
          pendingTasks: {
            $sum: { $cond: [{ $eq: ['$status', 'Pending'] }, 1, 0] },
          },
          inProgressTasks: {
            $sum: { $cond: [{ $eq: ['$status', 'In Progress'] }, 1, 0] },
          },
          overdueTasks: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $ne: ['$status', 'Completed'] },
                    { $lt: ['$dueDate', todayStart] },
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
    ]),
    StudySession.aggregate<{
      _id: mongoose.Types.ObjectId | null;
      completedMinutes: number;
    }>([
      { $match: { completed: true } },
      {
        $group: {
          _id: '$subject',
          completedMinutes: { $sum: '$durationMinutes' },
        },
      },
    ]),
  ]);

  const countById = new Map<
    string,
    {
      totalTasks: number;
      completedTasks: number;
      pendingTasks: number;
      inProgressTasks: number;
      overdueTasks: number;
    }
  >();

  for (const row of taskCounts) {
    if (row._id) {
      countById.set(String(row._id), {
        totalTasks: row.totalTasks,
        completedTasks: row.completedTasks,
        pendingTasks: row.pendingTasks,
        inProgressTasks: row.inProgressTasks,
        overdueTasks: row.overdueTasks,
      });
    }
  }

  const minutesById = new Map<string, number>();
  for (const row of studyCounts) {
    if (row._id) {
      minutesById.set(String(row._id), row.completedMinutes);
    }
  }

  const enriched = subjects.map((subject) => {
    const id = String(subject._id);
    const stats = countById.get(id) ?? {
      totalTasks: 0,
      completedTasks: 0,
      pendingTasks: 0,
      inProgressTasks: 0,
      overdueTasks: 0,
    };
    const completionRate =
      stats.totalTasks > 0 ? Math.round((stats.completedTasks / stats.totalTasks) * 100) : 0;

    return {
      ...subject,
      _id: id,
      ...stats,
      completionRate,
      completedStudyMinutes: minutesById.get(id) ?? 0,
    };
  });

  res.json({ success: true, data: enriched });
}

export async function getSubjectById(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    throw new HttpError(400, 'Invalid subject ID.');
  }

  const subject = await Subject.findById(id).lean();
  if (!subject) {
    throw new HttpError(404, 'Subject not found.');
  }

  const tasks = await Task.find({ subject: subject._id }).sort({ dueDate: 1 }).lean();
  res.json({
    success: true,
    data: {
      ...subject,
      _id: String(subject._id),
      tasks: tasks.map((t) => ({
        ...t,
        _id: String(t._id),
        subject: t.subject ? String(t.subject) : null,
      })),
    },
  });
}

export async function createSubject(req: Request, res: Response): Promise<void> {
  const parsed = createSubjectSchema.parse(req.body);

  const duplicate = await Subject.findOne({
    name: { $regex: new RegExp(`^${escapeRegex(parsed.name)}$`, 'i') },
  }).lean();
  if (duplicate) {
    throw new HttpError(409, `A subject named "${duplicate.name}" already exists.`, {
      name: 'This subject name is already in use.',
    });
  }

  const created = await Subject.create(parsed);
  res.status(201).json({
    success: true,
    message: `Subject "${created.name}" created.`,
    data: {
      ...created.toObject(),
      _id: String(created._id),
      totalTasks: 0,
      completedTasks: 0,
      pendingTasks: 0,
      inProgressTasks: 0,
      overdueTasks: 0,
      completionRate: 0,
      completedStudyMinutes: 0,
    },
  });
}

export async function updateSubject(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    throw new HttpError(400, 'Invalid subject ID.');
  }

  const parsed = updateSubjectSchema.parse(req.body);
  const existing = await Subject.findById(id);
  if (!existing) {
    throw new HttpError(404, 'Subject not found.');
  }

  if (parsed.name && parsed.name.toLowerCase() !== existing.name.toLowerCase()) {
    const duplicate = await Subject.findOne({
      _id: { $ne: existing._id },
      name: { $regex: new RegExp(`^${escapeRegex(parsed.name)}$`, 'i') },
    }).lean();
    if (duplicate) {
      throw new HttpError(409, `A subject named "${duplicate.name}" already exists.`, {
        name: 'This subject name is already in use.',
      });
    }
  }

  const previousName = existing.name;
  if (parsed.name !== undefined) existing.name = parsed.name;
  if (parsed.code !== undefined) existing.code = parsed.code;
  if (parsed.instructor !== undefined) existing.instructor = parsed.instructor;
  if (parsed.color !== undefined) existing.color = parsed.color;
  if (parsed.targetHoursPerWeek !== undefined) {
    existing.targetHoursPerWeek = parsed.targetHoursPerWeek;
  }
  if (parsed.description !== undefined) existing.description = parsed.description;

  await existing.save();

  // Keep denormalized subjectName fields synced across tasks and study sessions.
  if (parsed.name && parsed.name !== previousName) {
    await Promise.all([
      Task.updateMany({ subject: existing._id }, { $set: { subjectName: existing.name } }),
      StudySession.updateMany({ subject: existing._id }, { $set: { subjectName: existing.name } }),
    ]);
  }

  res.json({
    success: true,
    message: `Subject "${existing.name}" updated.`,
    data: {
      ...existing.toObject(),
      _id: String(existing._id),
    },
  });
}

export async function deleteSubject(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    throw new HttpError(400, 'Invalid subject ID.');
  }

  const subject = await Subject.findById(id);
  if (!subject) {
    throw new HttpError(404, 'Subject not found.');
  }

  const deleteTasksFlag = req.query.deleteTasks === 'true';

  if (deleteTasksFlag) {
    await Promise.all([
      Task.deleteMany({ subject: subject._id }),
      StudySession.deleteMany({ subject: subject._id }),
    ]);
  } else {
    // Preserve tasks and sessions by detaching the reference while keeping the label readable.
    await Promise.all([
      Task.updateMany({ subject: subject._id }, { $set: { subject: null } }),
      StudySession.updateMany({ subject: subject._id }, { $set: { subject: null } }),
    ]);
  }

  await subject.deleteOne();

  res.json({
    success: true,
    message: `Subject "${subject.name}" deleted.`,
  });
}
