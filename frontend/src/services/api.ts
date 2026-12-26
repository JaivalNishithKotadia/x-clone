import {
  NewsItem,
  NotificationItem,
  Post,
  TrendItem,
  User,
} from '../types';

const BASE = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:4000/api';
export const API_BASE_URL = BASE.replace(/\/+$/, '');

let authToken: string | null = null;

export function setApiAuthToken(token: string | null) {
  authToken = token;
}

async function request<T>(
  path: string,
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' = 'GET',
  body?: any,
  tokenOverride?: string
): Promise<T> {
  const token = tokenOverride || authToken;
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  if (body) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error(`Cannot reach server (${API_BASE_URL}). Check backend and frontend/.env.`);
  }

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }

  return data as T;
}

export const api = {
  signup: (username: string, password: string) =>
    request<{ ok: true; token: string; user: User }>('/auth/signup', 'POST', {
      username,
      password,
    }),

  login: (username: string, password: string) =>
    request<{ ok: true; token: string; user: User }>('/auth/login', 'POST', {
      username,
      password,
    }),

  getMe: (token?: string) =>
    request<{ ok: true; user: User }>('/auth/me', 'GET', undefined, token),

  getUsers: () => request<{ ok: true; users: User[] }>('/users'),

  completeOnboarding: (payload: {
    name: string;
    handle: string;
    bio: string;
    followUserIds: string[];
  }) => request<{ ok: true; user: User }>('/users/onboarding', 'PUT', payload),

  updateProfile: (payload: { name: string; bio: string }) =>
    request<{ ok: true; user: User }>('/users/profile', 'PUT', payload),

  toggleFollow: (targetUserId: string) =>
    request<{
      ok: true;
      following: boolean;
      currentUser: User;
      targetUser: User;
    }>(`/users/${targetUserId}/follow`, 'POST'),

  getPosts: () =>
    request<{
      ok: true;
      posts: Post[];
      pendingPosts: Post[];
      pendingCount: number;
    }>('/posts'),

  flushPendingPosts: () =>
    request<{
      ok: true;
      addedCount: number;
      addedPosts: Post[];
      pendingCount: number;
    }>('/posts/flush-pending', 'POST'),

  createPost: (text: string, parentPostId?: string | null) =>
    request<{
      ok: true;
      post: Post;
      aiReply: Post | null;
      aiError?: string | null;
    }>('/posts', 'POST', { text, parentPostId: parentPostId || null }),

  deletePost: (postId: string) =>
    request<{ ok: true; deletedId: string }>(`/posts/${postId}`, 'DELETE'),

  toggleLike: (postId: string) =>
    request<{ ok: true; liked: boolean; post: Post }>(
      `/posts/${postId}/like`,
      'POST'
    ),

  toggleRepost: (postId: string) =>
    request<{
      ok: true;
      reposted: boolean;
      post: Post;
      repostEntry: Post | null;
    }>(`/posts/${postId}/repost`, 'POST'),

  toggleBookmark: (postId: string) =>
    request<{ ok: true; bookmarked: boolean; post: Post }>(
      `/posts/${postId}/bookmark`,
      'POST'
    ),

  incrementView: (postId: string) =>
    request<{ ok: true; views: number }>(`/posts/${postId}/view`, 'POST'),

  getTrends: () =>
    request<{ ok: true; trends: TrendItem[]; news: NewsItem[] }>('/trends'),

  getNotifications: (token?: string) =>
    request<{
      ok: true;
      notifications: NotificationItem[];
      unreadCount: number;
    }>('/notifications', 'GET', undefined, token),

  markAllNotificationsRead: () =>
    request<{ ok: true; unreadCount: number }>('/notifications/read-all', 'PUT'),
};