import { z } from 'zod';
import {
  TASK_CATEGORIES,
  TASK_PRIORITIES,
  TASK_STATUSES,
} from '../models/Task.ts';
import { ISO_DATE_RE, OBJECT_ID_RE, TIME_24H_RE, timeToMinutes } from '../utils/dates.ts';

const optionalObjectId = z
  .union([z.string().trim().regex(OBJECT_ID_RE, 'Invalid identifier'), z.literal(''), z.null()])
  .transform((val) => (val && val.length > 0 ? val : null))
  .optional();

export const createSubjectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Subject name must be at least 2 characters.')
    .max(80, 'Subject name cannot exceed 80 characters.'),
  code: z.string().trim().max(20, 'Course code cannot exceed 20 characters.').optional().default(''),
  instructor: z
    .string()
    .trim()
    .max(80, 'Instructor name cannot exceed 80 characters.')
    .optional()
    .default(''),
  color: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/, 'Color must be a valid 6-digit hex code.')
    .optional()
    .default('#5B46D9'),
  targetHoursPerWeek: z.coerce
    .number()
    .min(0, 'Weekly target hours cannot be negative.')
    .max(60, 'Weekly target hours cannot exceed 60.')
    .optional()
    .default(6),
  description: z
    .string()
    .trim()
    .max(300, 'Description cannot exceed 300 characters.')
    .optional()
    .default(''),
});

export const updateSubjectSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Subject name must be at least 2 characters.')
      .max(80, 'Subject name cannot exceed 80 characters.')
      .optional(),
    code: z.string().trim().max(20, 'Course code cannot exceed 20 characters.').optional(),
    instructor: z
      .string()
      .trim()
      .max(80, 'Instructor name cannot exceed 80 characters.')
      .optional(),
    color: z
      .string()
      .trim()
      .regex(/^#[0-9A-Fa-f]{6}$/, 'Color must be a valid 6-digit hex code.')
      .optional(),
    targetHoursPerWeek: z.coerce
      .number()
      .min(0, 'Weekly target hours cannot be negative.')
      .max(60, 'Weekly target hours cannot exceed 60.')
      .optional(),
    description: z
      .string()
      .trim()
      .max(300, 'Description cannot exceed 300 characters.')
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one field to update.',
  });

export const createTaskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, 'Task title must be at least 2 characters.')
    .max(140, 'Task title cannot exceed 140 characters.'),
  description: z
    .string()
    .trim()
    .max(1500, 'Description cannot exceed 1500 characters.')
    .optional()
    .default(''),
  subjectId: optionalObjectId,
  subjectName: z
    .string()
    .trim()
    .min(1, 'Please select or enter a subject.')
    .max(80, 'Subject name cannot exceed 80 characters.')
    .optional(),
  category: z.enum(TASK_CATEGORIES).optional().default('Assignment'),
  dueDate: z.string().trim().min(1, 'Due date is required.'),
  priority: z.enum(TASK_PRIORITIES).optional().default('Medium'),
  status: z.enum(TASK_STATUSES).optional().default('Pending'),
  estimatedMinutes: z.coerce
    .number()
    .int('Estimated time must be a whole number of minutes.')
    .min(5, 'Estimated time must be at least 5 minutes.')
    .max(1440, 'Estimated time cannot exceed 1440 minutes.')
    .optional()
    .default(60),
});

export const updateTaskSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(2, 'Task title must be at least 2 characters.')
      .max(140, 'Task title cannot exceed 140 characters.')
      .optional(),
    description: z
      .string()
      .trim()
      .max(1500, 'Description cannot exceed 1500 characters.')
      .optional(),
    subjectId: optionalObjectId,
    subjectName: z
      .string()
      .trim()
      .min(1, 'Subject name cannot be empty.')
      .max(80, 'Subject name cannot exceed 80 characters.')
      .optional(),
    category: z.enum(TASK_CATEGORIES).optional(),
    dueDate: z.string().trim().min(1, 'Due date is required.').optional(),
    priority: z.enum(TASK_PRIORITIES).optional(),
    status: z.enum(TASK_STATUSES).optional(),
    estimatedMinutes: z.coerce
      .number()
      .int('Estimated time must be a whole number of minutes.')
      .min(5, 'Estimated time must be at least 5 minutes.')
      .max(1440, 'Estimated time cannot exceed 1440 minutes.')
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one field to update.',
  });

const studyBaseSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, 'Session title must be at least 2 characters.')
    .max(140, 'Session title cannot exceed 140 characters.'),
  subjectId: optionalObjectId,
  subjectName: z
    .string()
    .trim()
    .min(1, 'Please select or enter a subject.')
    .max(80, 'Subject name cannot exceed 80 characters.')
    .optional(),
  taskId: optionalObjectId,
  scheduledDate: z
    .string()
    .trim()
    .regex(ISO_DATE_RE, 'Scheduled date must use YYYY-MM-DD format.'),
  startTime: z.string().trim().regex(TIME_24H_RE, 'Start time must use HH:MM format.'),
  endTime: z.string().trim().regex(TIME_24H_RE, 'End time must use HH:MM format.'),
  notes: z.string().trim().max(500, 'Notes cannot exceed 500 characters.').optional().default(''),
  completed: z.boolean().optional().default(false),
});

export const createStudySessionSchema = studyBaseSchema.superRefine((data, ctx) => {
  const diff = timeToMinutes(data.endTime) - timeToMinutes(data.startTime);
  if (diff < 5) {
    ctx.addIssue({
      code: 'custom',
      path: ['endTime'],
      message: 'End time must be at least 5 minutes after start time.',
    });
  } else if (diff > 720) {
    ctx.addIssue({
      code: 'custom',
      path: ['endTime'],
      message: 'A single study block cannot exceed 12 hours.',
    });
  }
});

export const updateStudySessionSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(2, 'Session title must be at least 2 characters.')
      .max(140, 'Session title cannot exceed 140 characters.')
      .optional(),
    subjectId: optionalObjectId,
    subjectName: z
      .string()
      .trim()
      .min(1, 'Subject name cannot be empty.')
      .max(80, 'Subject name cannot exceed 80 characters.')
      .optional(),
    taskId: optionalObjectId,
    scheduledDate: z
      .string()
      .trim()
      .regex(ISO_DATE_RE, 'Scheduled date must use YYYY-MM-DD format.')
      .optional(),
    startTime: z.string().trim().regex(TIME_24H_RE, 'Start time must use HH:MM format.').optional(),
    endTime: z.string().trim().regex(TIME_24H_RE, 'End time must use HH:MM format.').optional(),
    notes: z.string().trim().max(500, 'Notes cannot exceed 500 characters.').optional(),
    completed: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one field to update.',
  });
