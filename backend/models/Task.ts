import mongoose, { Schema, type Types } from 'mongoose';

export const TASK_PRIORITIES = ['Low', 'Medium', 'High'] as const;
export const TASK_STATUSES = ['Pending', 'In Progress', 'Completed'] as const;
export const TASK_CATEGORIES = [
  'Assignment',
  'Exam',
  'Project',
  'Lab',
  'Reading',
  'Quiz',
  'Other',
] as const;

export type TaskPriority = (typeof TASK_PRIORITIES)[number];
export type TaskStatus = (typeof TASK_STATUSES)[number];
export type TaskCategory = (typeof TASK_CATEGORIES)[number];

export interface ITask {
  title: string;
  description: string;
  subject: Types.ObjectId | null;
  subjectName: string;
  category: TaskCategory;
  dueDate: Date;
  priority: TaskPriority;
  status: TaskStatus;
  estimatedMinutes: number;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const taskSchema = new Schema<ITask>(
  {
    title: {
      type: String,
      required: [true, 'Task title is required'],
      trim: true,
      minlength: [2, 'Task title must be at least 2 characters'],
      maxlength: [140, 'Task title cannot exceed 140 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1500, 'Description cannot exceed 1500 characters'],
      default: '',
    },
    subject: {
      type: Schema.Types.ObjectId,
      ref: 'Subject',
      default: null,
    },
    subjectName: {
      type: String,
      required: [true, 'Subject name is required'],
      trim: true,
      maxlength: [80, 'Subject name cannot exceed 80 characters'],
    },
    category: {
      type: String,
      enum: TASK_CATEGORIES,
      default: 'Assignment',
    },
    dueDate: {
      type: Date,
      required: [true, 'Due date is required'],
    },
    priority: {
      type: String,
      enum: TASK_PRIORITIES,
      default: 'Medium',
    },
    status: {
      type: String,
      enum: TASK_STATUSES,
      default: 'Pending',
    },
    estimatedMinutes: {
      type: Number,
      min: [5, 'Estimated duration must be at least 5 minutes'],
      max: [1440, 'Estimated duration cannot exceed 1440 minutes'],
      default: 60,
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

taskSchema.index({ dueDate: 1 });
taskSchema.index({ status: 1 });
taskSchema.index({ priority: 1 });
taskSchema.index({ subject: 1 });
taskSchema.index({ completedAt: -1 });

export const Task =
  (mongoose.models.Task as mongoose.Model<ITask>) ||
  mongoose.model<ITask>('Task', taskSchema);
