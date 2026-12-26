import mongoose, { Document, Schema, Types } from 'mongoose';
import { AIMessageMeta, Post } from '../types';

export interface PostDocument extends Document {
  _id: Types.ObjectId;
  authorId: Types.ObjectId;
  text: string;
  parentPostId: Types.ObjectId | null;
  repostOf: Types.ObjectId | null;
  likes: Types.ObjectId[];
  reposts: Types.ObjectId[];
  bookmarks: Types.ObjectId[];
  views: number;
  hashtags: string[];
  mentions: string[];
  aiMeta?: AIMessageMeta | null;
  isPending: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const PostSchema = new Schema<PostDocument>(
  {
    authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    text: { type: String, default: '', maxlength: 1000 },
    parentPostId: { type: Schema.Types.ObjectId, ref: 'Post', default: null },
    repostOf: { type: Schema.Types.ObjectId, ref: 'Post', default: null },
    likes: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    reposts: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    bookmarks: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    views: { type: Number, default: 1 },
    hashtags: { type: [String], default: [] },
    mentions: { type: [String], default: [] },
    aiMeta: { type: Schema.Types.Mixed, default: null },
    isPending: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const PostModel = mongoose.model<PostDocument>('Post', PostSchema);

export function toPublicPost(doc: PostDocument): Post {
  return {
    id: doc._id.toString(),
    authorId: doc.authorId.toString(),
    text: doc.text || '',
    parentPostId: doc.parentPostId ? doc.parentPostId.toString() : null,
    repostOf: doc.repostOf ? doc.repostOf.toString() : null,
    likes: doc.likes.map((id) => id.toString()),
    reposts: doc.reposts.map((id) => id.toString()),
    bookmarks: doc.bookmarks.map((id) => id.toString()),
    views: doc.views || 0,
    hashtags: doc.hashtags || [],
    mentions: doc.mentions || [],
    aiMeta: doc.aiMeta || null,
    createdAt: doc.createdAt.toISOString(),
  };
}