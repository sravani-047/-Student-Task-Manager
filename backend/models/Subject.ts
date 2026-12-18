import mongoose, { Schema } from 'mongoose';

export interface ISubject {
  name: string;
  code: string;
  instructor: string;
  color: string;
  targetHoursPerWeek: number;
  description: string;
  createdAt: Date;
  updatedAt: Date;
}

const subjectSchema = new Schema<ISubject>(
  {
    name: {
      type: String,
      required: [true, 'Subject name is required'],
      trim: true,
      unique: true,
      minlength: [2, 'Subject name must be at least 2 characters'],
      maxlength: [80, 'Subject name cannot exceed 80 characters'],
    },
    code: {
      type: String,
      trim: true,
      maxlength: [20, 'Course code cannot exceed 20 characters'],
      default: '',
    },
    instructor: {
      type: String,
      trim: true,
      maxlength: [80, 'Instructor name cannot exceed 80 characters'],
      default: '',
    },
    color: {
      type: String,
      trim: true,
      match: [/^#[0-9A-Fa-f]{6}$/, 'Color must be a valid hex value'],
      default: '#5B46D9',
    },
    targetHoursPerWeek: {
      type: Number,
      min: [0, 'Target hours cannot be negative'],
      max: [60, 'Target hours cannot exceed 60 per week'],
      default: 6,
    },
    description: {
      type: String,
      trim: true,
      maxlength: [300, 'Description cannot exceed 300 characters'],
      default: '',
    },
  },
  { timestamps: true }
);

export const Subject =
  (mongoose.models.Subject as mongoose.Model<ISubject>) ||
  mongoose.model<ISubject>('Subject', subjectSchema);
