import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IUser extends Document {
  email: string;
  passwordHash?: string;
  googleId?: string;
  displayName: string;
  role: 'creator' | 'admin';
  emailVerified: boolean;
  status: 'active' | 'locked' | 'disabled';
  lastLoginAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, default: null },
    googleId: { type: String, unique: true, sparse: true, default: null },
    displayName: { type: String, required: true },
    role: { type: String, enum: ['creator', 'admin'], default: 'creator' },
    emailVerified: { type: Boolean, default: false },
    status: { type: String, enum: ['active', 'locked', 'disabled'], default: 'active' },
    lastLoginAt: { type: Date, default: null },
  },
  { timestamps: true, toJSON: { virtuals: true, transform: (_doc, ret) => { const r = ret as Record<string, unknown>; r.id = r._id?.toString(); delete r._id; delete r.__v; delete r.passwordHash; return r; } } }
);

const User: Model<IUser> = mongoose.models.User || mongoose.model<IUser>('User', UserSchema);
export default User;
