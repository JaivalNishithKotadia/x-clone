export type AIProvider = 'grok' | 'gemini' | 'groq' | 'openrouter';

export interface PublicUser {
  id: string;
  username: string;
  handle: string;
  name: string;
  bio: string;
  avatarColor: string;
  isAI?: boolean;
  followers: string[];
  following: string[];
  onboarded: boolean;
  createdAt: string;
}

// Internal backend representation (NEVER send passwordHash to clients)
export interface StoredUser extends PublicUser {
  passwordHash?: string;
}

export interface AIMessageMeta {
  provider: AIProvider;
  model: string;
  routedByGrok?: boolean;
  taskType?: string;
  tokens?: number;
  latencyMs?: number;
}

export interface Post {
  id: string;
  authorId: string;
  text: string;
  parentPostId: string | null;
  repostOf: string | null;
  likes: string[];
  reposts: string[];
  bookmarks: string[];
  views: number;
  hashtags: string[];
  mentions: string[];
  aiMeta?: AIMessageMeta | null;
  createdAt: string;
}

export type NotificationType = 'like' | 'repost' | 'follow' | 'reply' | 'ai_reply';

export interface NotificationItem {
  id: string;
  recipientId: string;
  actorId: string;
  type: NotificationType;
  postId?: string;
  message?: string;
  read: boolean;
  createdAt: string;
}

export interface TrendItem {
  id: string;
  category: string;
  hashtag: string;
  postCount: number;
}

export interface NewsItem {
  id: string;
  category: string;
  title: string;
  timeAgo: string;
  postCount: string;
}