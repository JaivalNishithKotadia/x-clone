import mongoose, { Document, Schema, Types } from 'mongoose';
import { PublicUser } from '../types';

export interface UserDocument extends Document {
  _id: Types.ObjectId;
  username: string;
  passwordHash?: string;
  handle: string;
  name: string;
  bio: string;
  avatarColor: string;
  isAI: boolean;
  followers: Types.ObjectId[];
  following: Types.ObjectId[];
  onboarded: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<UserDocument>(
  {
    username: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String },
    handle: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true, maxlength: 50 },
    bio: { type: String, default: '', maxlength: 160 },
    avatarColor: { type: String, default: '#1D9BF0' },
    isAI: { type: Boolean, default: false },
    followers: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    following: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    onboarded: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const UserModel = mongoose.model<UserDocument>('User', UserSchema);

export function toPublicUser(doc: UserDocument): PublicUser {
  return {
    id: doc._id.toString(),
    username: doc.username,
    handle: doc.handle,
    name: doc.name,
    bio: doc.bio || '',
    avatarColor: doc.avatarColor,
    isAI: doc.isAI || undefined,
    followers: doc.followers.map((id) => id.toString()),
    following: doc.following.map((id) => id.toString()),
    onboarded: doc.onboarded,
    createdAt: doc.createdAt.toISOString(),
  };
}