import mongoose, { Schema } from 'mongoose';

export interface IAppMeta {
  key: string;
  value: unknown;
}

const appMetaSchema = new Schema<IAppMeta>(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    value: {
      type: Schema.Types.Mixed,
      required: true,
    },
  },
  { timestamps: true }
);

export const AppMeta =
  (mongoose.models.AppMeta as mongoose.Model<IAppMeta>) ||
  mongoose.model<IAppMeta>('AppMeta', appMetaSchema);
