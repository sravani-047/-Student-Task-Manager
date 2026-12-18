import mongoose, { Schema, type Types } from 'mongoose';

export interface IStudySession {
  title: string;
  subject: Types.ObjectId | null;
  subjectName: string;
  task: Types.ObjectId | null;
  scheduledDate: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  notes: string;
  completed: boolean;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const studySessionSchema = new Schema<IStudySession>(
  {
    title: {
      type: String,
      required: [true, 'Study session title is required'],
      trim: true,
      minlength: [2, 'Title must be at least 2 characters'],
      maxlength: [140, 'Title cannot exceed 140 characters'],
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
    task: {
      type: Schema.Types.ObjectId,
      ref: 'Task',
      default: null,
    },
    scheduledDate: {
      type: String,
      required: [true, 'Scheduled date is required'],
      match: [/^\d{4}-\d{2}-\d{2}$/, 'Scheduled date must use YYYY-MM-DD format'],
    },
    startTime: {
      type: String,
      required: [true, 'Start time is required'],
      match: [/^\d{2}:\d{2}$/, 'Start time must use HH:MM format'],
    },
    endTime: {
      type: String,
      required: [true, 'End time is required'],
      match: [/^\d{2}:\d{2}$/, 'End time must use HH:MM format'],
    },
    durationMinutes: {
      type: Number,
      required: true,
      min: [5, 'Duration must be at least 5 minutes'],
      max: [720, 'Duration cannot exceed 720 minutes'],
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [500, 'Notes cannot exceed 500 characters'],
      default: '',
    },
    completed: {
      type: Boolean,
      default: false,
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

studySessionSchema.index({ scheduledDate: 1, startTime: 1 });
studySessionSchema.index({ subject: 1 });

export const StudySession =
  (mongoose.models.StudySession as mongoose.Model<IStudySession>) ||
  mongoose.model<IStudySession>('StudySession', studySessionSchema);
