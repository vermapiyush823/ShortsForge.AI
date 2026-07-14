import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IChannel extends Document {
  userId: mongoose.Types.ObjectId;
  name: string;
  niche: string;
  description?: string;
  youtubeChannelId?: string;
  oauthCredentialId?: mongoose.Types.ObjectId;
  uploadSchedule?: Record<string, unknown>;
  defaults?: Record<string, unknown>;
  status: 'draft' | 'active' | 'warning' | 'disabled';
  createdAt: Date;
  updatedAt: Date;
}

const ChannelSchema = new Schema<IChannel>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true },
    niche: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    youtubeChannelId: { type: String, default: null },
    oauthCredentialId: { type: Schema.Types.ObjectId, ref: 'OAuthCredential', default: null },
    uploadSchedule: { type: Schema.Types.Mixed, default: null },
    defaults: { type: Schema.Types.Mixed, default: null },
    status: { type: String, enum: ['draft', 'active', 'warning', 'disabled'], default: 'draft', index: true },
  },
  { timestamps: true, toJSON: { virtuals: true, transform: (_doc, ret) => { const r = ret as Record<string, unknown>; r.id = r._id?.toString(); delete r._id; delete r.__v; return r; } } }
);

const Channel: Model<IChannel> = mongoose.models.Channel || mongoose.model<IChannel>('Channel', ChannelSchema);
export default Channel;
