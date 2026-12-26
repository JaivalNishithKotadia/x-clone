import mongoose, { Document, Schema, Types } from 'mongoose';
import { NotificationItem, NotificationType } from '../types';

export interface NotificationDocument extends Document {
  _id: Types.ObjectId;
  recipientId: Types.ObjectId;
  actorId: Types.ObjectId;
  type: NotificationType;
  postId?: Types.ObjectId | null;
  message?: string;
  read: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const NotificationSchema = new Schema<NotificationDocument>(
  {
    recipientId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    actorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    type: {
      type: String,
      enum: ['like', 'repost', 'follow', 'reply', 'ai_reply'],
      required: true,
    },
    postId: { type: Schema.Types.ObjectId, ref: 'Post', default: null },
    message: { type: String },
    read: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const NotificationModel = mongoose.model<NotificationDocument>(
  'Notification',
  NotificationSchema
);

export function toPublicNotification(doc: NotificationDocument): NotificationItem {
  return {
    id: doc._id.toString(),
    recipientId: doc.recipientId.toString(),
    actorId: doc.actorId.toString(),
    type: doc.type,
    postId: doc.postId ? doc.postId.toString() : undefined,
    message: doc.message,
    read: doc.read,
    createdAt: doc.createdAt.toISOString(),
  };
}