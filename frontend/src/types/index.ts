export type AIProvider = 'grok' | 'gemini' | 'groq' | 'openrouter';

export interface User {
  id: string;
  username: string;       // Used for login
  password?: string;      // Present only in Stage 1 local auth; never exposed by backend in Stage 2+
  handle: string;         // Unique handle without '@', e.g., "grok" or "campus_dev"
  name: string;           // Display name, e.g., "Grok AI"
  bio: string;
  avatarColor: string;    // Background color for the user's initials badge
  isAI?: boolean;         // True for @grok, @gemini, @groq, @openrouter
  followers: string[];    // Array of user IDs following this user
  following: string[];    // Array of user IDs this user follows
  onboarded: boolean;     // False right after signup until Onboarding Wizard finishes
  createdAt: string;      // ISO date string for "Joined Month Year" on profiles
}

export interface AIMessageMeta {
  provider: AIProvider;   // Which provider handled it
  model: string;          // Exact model label, e.g., "gemini-2.0-flash" or "llama-3.3-70b"
  routedByGrok?: boolean; // True when @grok auto-routed the request
  taskType?: string;      // e.g., "coding", "reasoning", "factual"
  tokens?: number;
  latencyMs?: number;
}

export interface Post {
  id: string;
  authorId: string;
  text: string;
  parentPostId: string | null; // Non-null if this post is a reply in a thread
  repostOf: string | null;     // Non-null if this post is a repost of another post ID
  likes: string[];             // User IDs who liked this post
  reposts: string[];           // User IDs who reposted this post
  bookmarks: string[];         // User IDs who bookmarked this post
  views: number;               // Increments when viewed in feed/thread
  hashtags: string[];          // Extracted lowercase tags without '#', e.g., ["reactnative"]
  mentions: string[];          // Extracted lowercase handles without '@', e.g., ["grok"]
  aiMeta?: AIMessageMeta | null;
  createdAt: string;           // ISO timestamp
}

export type NotificationType = 'like' | 'repost' | 'follow' | 'reply' | 'ai_reply';

export interface NotificationItem {
  id: string;
  recipientId: string;    // User who receives the notification
  actorId: string;        // User (or AI) who triggered it
  type: NotificationType;
  postId?: string;        // Related post (omitted for 'follow')
  message?: string;       // Optional preview snippet
  read: boolean;
  createdAt: string;
}

export interface TrendItem {
  id: string;
  category: string;       // e.g., "Technology · Trending"
  hashtag: string;        // e.g., "#ReactNative"
  postCount: number;
}

export interface NewsItem {
  id: string;
  category: string;
  title: string;
  timeAgo: string;
  postCount: string;
}