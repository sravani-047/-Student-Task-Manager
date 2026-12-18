import type { Request, Response } from 'express';
import { StudySession } from '../models/StudySession.ts';
import { Subject } from '../models/Subject.ts';
import { Task } from '../models/Task.ts';
import { addDaysIso, diffDaysIso, resolveTodayIso, toIsoDateUtc } from '../utils/dates.ts';

const SHORT_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function formatShortDay(iso: string): { label: string; shortDate: string } {
  const d = new Date(`${iso}T12:00:00.000Z`);
  return {
    label: SHORT_WEEKDAYS[d.getUTCDay()],
    shortDate: `${SHORT_MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`,
  };
}

export async function getDashboardSummary(req: Request, res: Response): Promise<void> {
  const todayIso = resolveTodayIso(req.query.today);
  const weekStartIso = addDaysIso(todayIso, -6);
  const upcomingEndIso = addDaysIso(todayIso, 14);

  const [tasks, subjects, sessions] = await Promise.all([
    Task.find().sort({ dueDate: 1 }).lean(),
    Subject.find().sort({ name: 1 }).lean(),
    StudySession.find().sort({ scheduledDate: 1, startTime: 1 }).lean(),
  ]);

  const colorMap = new Map<string, string>();
  for (const s of subjects) {
    colorMap.set(String(s._id), s.color);
  }

  let completedTasks = 0;
  let pendingTasks = 0;
  let inProgressTasks = 0;
  let overdueTasks = 0;

  const normalizedTasks = tasks.map((task) => {
    const dueIso = toIsoDateUtc(new Date(task.dueDate));
    const subjectId = task.subject ? String(task.subject) : null;
    const isOverdue = task.status !== 'Completed' && dueIso < todayIso;

    if (task.status === 'Completed') {
      completedTasks += 1;
    } else if (task.status === 'In Progress') {
      inProgressTasks += 1;
    } else {
      pendingTasks += 1;
    }
    if (isOverdue) {
      overdueTasks += 1;
    }

    return {
      _id: String(task._id),
      title: task.title,
      description: task.description,
      subject: subjectId,
      subjectName: task.subjectName,
      subjectColor: (subjectId && colorMap.get(subjectId)) || '#2589D8',
      category: task.category,
      dueDate: dueIso,
      priority: task.priority,
      status: task.status,
      estimatedMinutes: task.estimatedMinutes,
      isOverdue,
      completedAt: task.completedAt ? new Date(task.completedAt).toISOString() : null,
      createdAt: new Date(task.createdAt).toISOString(),
      updatedAt: new Date(task.updatedAt).toISOString(),
    };
  });

  const totalTasks = normalizedTasks.length;
  const openTasks = totalTasks - completedTasks;
  const completionPercentage =
    totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  const todayTasks = normalizedTasks.filter(
    (t) => t.dueDate === todayIso || (t.isOverdue && t.status !== 'Completed')
  );
  const dueTodayOnly = normalizedTasks.filter((t) => t.dueDate === todayIso);

  const upcomingDeadlines = normalizedTasks
    .filter((t) => t.status !== 'Completed' && t.dueDate <= upcomingEndIso)
    .slice(0, 8);

  const todaySessions = sessions
    .filter((s) => s.scheduledDate === todayIso)
    .map((s) => {
      const subjectId = s.subject ? String(s.subject) : null;
      return {
        _id: String(s._id),
        title: s.title,
        subject: subjectId,
        subjectName: s.subjectName,
        subjectColor: (subjectId && colorMap.get(subjectId)) || '#2589D8',
        task: s.task ? String(s.task) : null,
        scheduledDate: s.scheduledDate,
        startTime: s.startTime,
        endTime: s.endTime,
        durationMinutes: s.durationMinutes,
        notes: s.notes,
        completed: s.completed,
      };
    });

  // Weekly productivity across the last 7 days (including today).
  const weeklyMap = new Map<
    string,
    {
      date: string;
      day: string;
      shortDate: string;
      tasksCompleted: number;
      tasksDue: number;
      studyMinutes: number;
      studyHours: number;
      sessionsCompleted: number;
    }
  >();

  for (let offset = 0; offset < 7; offset += 1) {
    const iso = addDaysIso(weekStartIso, offset);
    const { label, shortDate } = formatShortDay(iso);
    weeklyMap.set(iso, {
      date: iso,
      day: label,
      shortDate,
      tasksCompleted: 0,
      tasksDue: 0,
      studyMinutes: 0,
      studyHours: 0,
      sessionsCompleted: 0,
    });
  }

  for (const task of normalizedTasks) {
    const dueBucket = weeklyMap.get(task.dueDate);
    if (dueBucket) {
      dueBucket.tasksDue += 1;
    }
    if (task.status === 'Completed' && task.completedAt) {
      const completedIso = task.completedAt.slice(0, 10);
      const compBucket = weeklyMap.get(completedIso);
      if (compBucket) {
        compBucket.tasksCompleted += 1;
      }
    }
  }

  let totalStudyMinutesLogged = 0;
  let totalStudySessionsCompleted = 0;
  for (const session of sessions) {
    if (session.completed) {
      totalStudyMinutesLogged += session.durationMinutes;
      totalStudySessionsCompleted += 1;
      const bucket = weeklyMap.get(session.scheduledDate);
      if (bucket) {
        bucket.studyMinutes += session.durationMinutes;
        bucket.sessionsCompleted += 1;
      }
    }
  }

  const weeklyProductivity = Array.from(weeklyMap.values()).map((entry) => ({
    ...entry,
    studyHours: Number((entry.studyMinutes / 60).toFixed(1)),
  }));

  // Subject breakdown
  const subjectBreakdown = subjects.map((subject) => {
    const id = String(subject._id);
    const subjectTasks = normalizedTasks.filter((t) => t.subject === id);
    const total = subjectTasks.length;
    const completed = subjectTasks.filter((t) => t.status === 'Completed').length;
    const overdue = subjectTasks.filter((t) => t.isOverdue).length;
    const studyMins = sessions
      .filter((s) => s.completed && s.subject && String(s.subject) === id)
      .reduce((acc, s) => acc + s.durationMinutes, 0);

    return {
      _id: id,
      name: subject.name,
      code: subject.code,
      color: subject.color,
      targetHoursPerWeek: subject.targetHoursPerWeek,
      total,
      completed,
      remaining: total - completed,
      overdue,
      completionRate: total > 0 ? Math.round((completed / total) * 100) : 0,
      studyHours: Number((studyMins / 60).toFixed(1)),
    };
  });

  // Priority breakdown
  const priorities: Array<'High' | 'Medium' | 'Low'> = ['High', 'Medium', 'Low'];
  const priorityBreakdown = priorities.map((priority) => {
    const matching = normalizedTasks.filter((t) => t.priority === priority);
    const completed = matching.filter((t) => t.status === 'Completed').length;
    return {
      priority,
      total: matching.length,
      completed,
      remaining: matching.length - completed,
    };
  });

  // Status breakdown (separates overdue open items for clarity on donut chart)
  const onTrackInProgress = normalizedTasks.filter(
    (t) => t.status === 'In Progress' && !t.isOverdue
  ).length;
  const onTrackPending = normalizedTasks.filter(
    (t) => t.status === 'Pending' && !t.isOverdue
  ).length;

  const statusBreakdown = [
    { name: 'Completed', value: completedTasks, color: '#5B46D9' },
    { name: 'In Progress', value: onTrackInProgress, color: '#2589D8' },
    { name: 'Pending', value: onTrackPending, color: '#94A3B8' },
    { name: 'Overdue', value: overdueTasks, color: '#DC2626' },
  ];

  // Category breakdown
  const categoryCounts = new Map<string, { total: number; completed: number }>();
  for (const task of normalizedTasks) {
    const prev = categoryCounts.get(task.category) ?? { total: 0, completed: 0 };
    prev.total += 1;
    if (task.status === 'Completed') prev.completed += 1;
    categoryCounts.set(task.category, prev);
  }
  const categoryBreakdown = Array.from(categoryCounts.entries())
    .map(([category, counts]) => ({ category, ...counts }))
    .sort((a, b) => b.total - a.total);

  res.json({
    success: true,
    data: {
      today: todayIso,
      stats: {
        totalTasks,
        completedTasks,
        pendingTasks: openTasks,
        pendingOnlyTasks: pendingTasks,
        inProgressTasks,
        overdueTasks,
        dueTodayCount: dueTodayOnly.length,
        completionPercentage,
        totalSubjects: subjects.length,
        totalStudyMinutesLogged,
        totalStudySessionsCompleted,
      },
      todayTasks,
      upcomingDeadlines,
      todaySessions,
      weeklyProductivity,
      subjectBreakdown,
      priorityBreakdown,
      statusBreakdown,
      categoryBreakdown,
    },
  });
}

export async function getNotifications(req: Request, res: Response): Promise<void> {
  const todayIso = resolveTodayIso(req.query.today);
  const [tasks, subjects] = await Promise.all([
    Task.find().sort({ dueDate: 1 }).lean(),
    Subject.find().select('_id color').lean(),
  ]);

  const colorMap = new Map<string, string>();
  for (const s of subjects) {
    colorMap.set(String(s._id), s.color);
  }

  interface NotificationItem {
    id: string;
    taskId: string;
    type: 'overdue' | 'due_today' | 'approaching' | 'completed';
    title: string;
    message: string;
    subjectName: string;
    subjectColor: string;
    priority: string;
    category: string;
    dueDate: string;
    daysDelta: number;
    timestamp: string;
  }

  const overdue: NotificationItem[] = [];
  const approaching: NotificationItem[] = [];
  const completed: NotificationItem[] = [];

  for (const task of tasks) {
    const dueIso = toIsoDateUtc(new Date(task.dueDate));
    const subjectId = task.subject ? String(task.subject) : null;
    const subjectColor = (subjectId && colorMap.get(subjectId)) || '#2589D8';
    const delta = diffDaysIso(todayIso, dueIso);

    if (task.status === 'Completed') {
      if (task.completedAt) {
        const compIso = toIsoDateUtc(new Date(task.completedAt));
        if (diffDaysIso(compIso, todayIso) <= 14) {
          completed.push({
            id: `completed-${String(task._id)}`,
            taskId: String(task._id),
            type: 'completed',
            title: task.title,
            message: `Completed for ${task.subjectName}.`,
            subjectName: task.subjectName,
            subjectColor,
            priority: task.priority,
            category: task.category,
            dueDate: dueIso,
            daysDelta: delta,
            timestamp: new Date(task.completedAt).toISOString(),
          });
        }
      }
      continue;
    }

    if (delta < 0) {
      const late = Math.abs(delta);
      overdue.push({
        id: `overdue-${String(task._id)}-${dueIso}`,
        taskId: String(task._id),
        type: 'overdue',
        title: task.title,
        message: late === 1 ? 'Overdue by 1 day.' : `Overdue by ${late} days.`,
        subjectName: task.subjectName,
        subjectColor,
        priority: task.priority,
        category: task.category,
        dueDate: dueIso,
        daysDelta: delta,
        timestamp: new Date(task.dueDate).toISOString(),
      });
    } else if (delta === 0) {
      approaching.push({
        id: `today-${String(task._id)}-${dueIso}`,
        taskId: String(task._id),
        type: 'due_today',
        title: task.title,
        message: 'Due today.',
        subjectName: task.subjectName,
        subjectColor,
        priority: task.priority,
        category: task.category,
        dueDate: dueIso,
        daysDelta: 0,
        timestamp: new Date(task.dueDate).toISOString(),
      });
    } else if (delta <= 7) {
      approaching.push({
        id: `soon-${String(task._id)}-${dueIso}`,
        taskId: String(task._id),
        type: 'approaching',
        title: task.title,
        message: delta === 1 ? 'Due tomorrow.' : `Due in ${delta} days.`,
        subjectName: task.subjectName,
        subjectColor,
        priority: task.priority,
        category: task.category,
        dueDate: dueIso,
        daysDelta: delta,
        timestamp: new Date(task.dueDate).toISOString(),
      });
    }
  }

  completed.sort((a, b) => b.timestamp.localeCompare(a.timestamp));

  const urgentCount =
    overdue.length + approaching.filter((item) => item.daysDelta <= 2).length;

  res.json({
    success: true,
    data: {
      today: todayIso,
      counts: {
        overdue: overdue.length,
        approaching: approaching.length,
        completed: completed.length,
        urgent: urgentCount,
      },
      overdue,
      approaching,
      completed: completed.slice(0, 12),
    },
  });
}
