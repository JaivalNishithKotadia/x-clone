import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  NewsItem,
  NotificationItem,
  Post,
  TrendItem,
  User,
} from '../types';
import { api, setApiAuthToken } from '../services/api';

const TOKEN_KEY = 'auth_token';

export interface ActionResult {
  ok: boolean;
  error?: string;
  aiError?: string;
}

interface AppContextValue {
  loading: boolean;
  users: User[];
  currentUser: User | null;
  posts: Post[];
  pendingPosts: Post[];
  notifications: NotificationItem[];
  trends: TrendItem[];
  news: NewsItem[];
  unreadNotificationCount: number;

  signup: (username: string, password: string) => Promise<ActionResult>;
  login: (usernameOrHandle: string, password: string) => Promise<ActionResult>;
  completeOnboarding: (
    name: string,
    handle: string,
    bio: string,
    followUserIds: string[]
  ) => Promise<ActionResult>;
  updateProfile: (name: string, bio: string) => Promise<ActionResult>;
  logout: () => Promise<void>;

  createPost: (text: string, parentPostId?: string | null) => Promise<ActionResult>;
  deletePost: (postId: string) => Promise<void>;
  toggleLike: (postId: string) => Promise<void>;
  toggleRepost: (postId: string) => Promise<void>;
  toggleBookmark: (postId: string) => Promise<void>;
  incrementViews: (postId: string) => Promise<void>;
  loadPendingPosts: () => Promise<void>;
  refreshFeed: () => Promise<void>;

  toggleFollow: (targetUserId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;

  getUserById: (userId: string) => User | undefined;
  getUserByHandle: (handle: string) => User | undefined;
  getPostById: (postId: string) => Post | undefined;
  getRepliesForPost: (postId: string) => Post[];
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState<User[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [pendingPosts, setPendingPosts] = useState<Post[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [trends, setTrends] = useState<TrendItem[]>([]);
  const [news, setNews] = useState<NewsItem[]>([]);

  const currentUser = users.find((u) => u.id === currentUserId) || null;

  const unreadNotificationCount = currentUser
    ? notifications.filter((n) => n.recipientId === currentUser.id && !n.read).length
    : 0;

  async function loadAllData(token?: string | null) {
    const [usersRes, postsRes, trendsRes] = await Promise.all([
      api.getUsers(),
      api.getPosts(),
      api.getTrends(),
    ]);

    setUsers(usersRes.users);
    setPosts(postsRes.posts);
    setPendingPosts(postsRes.pendingPosts);
    setTrends(trendsRes.trends);
    setNews(trendsRes.news);

    if (token) {
      const notifsRes = await api.getNotifications(token);
      setNotifications(notifsRes.notifications);
    }
  }

  // restore login session when app opens
  useEffect(() => {
    async function checkSavedLogin() {
      try {
        const savedToken = await AsyncStorage.getItem(TOKEN_KEY);
        if (!savedToken) return;

        setApiAuthToken(savedToken);
        const meRes = await api.getMe(savedToken);
        setCurrentUserId(meRes.user.id);
        await loadAllData(savedToken);
      } catch {
        await AsyncStorage.removeItem(TOKEN_KEY);
        setApiAuthToken(null);
        setCurrentUserId(null);
      } finally {
        setLoading(false);
      }
    }

    checkSavedLogin();
  }, []);

  function updateUserInList(updatedUser: User) {
    setUsers((prev) => {
      const exists = prev.some((u) => u.id === updatedUser.id);
      if (!exists) return [...prev, updatedUser];
      return prev.map((u) => (u.id === updatedUser.id ? updatedUser : u));
    });
  }

  const signup = async (username: string, password: string): Promise<ActionResult> => {
    try {
      const res = await api.signup(username, password);
      await AsyncStorage.setItem(TOKEN_KEY, res.token);
      setApiAuthToken(res.token);
      updateUserInList(res.user);
      setCurrentUserId(res.user.id);
      await loadAllData(res.token);
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err.message || 'Could not create account.' };
    }
  };

  const login = async (
    usernameOrHandle: string,
    password: string
  ): Promise<ActionResult> => {
    try {
      const res = await api.login(usernameOrHandle, password);
      await AsyncStorage.setItem(TOKEN_KEY, res.token);
      setApiAuthToken(res.token);
      updateUserInList(res.user);
      setCurrentUserId(res.user.id);
      await loadAllData(res.token);
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err.message || 'Could not log in.' };
    }
  };

  const completeOnboarding = async (
    name: string,
    handle: string,
    bio: string,
    followUserIds: string[]
  ): Promise<ActionResult> => {
    try {
      const res = await api.completeOnboarding({ name, handle, bio, followUserIds });
      updateUserInList(res.user);
      const usersRes = await api.getUsers();
      setUsers(usersRes.users);
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err.message || 'Could not complete onboarding.' };
    }
  };

  const updateProfile = async (name: string, bio: string): Promise<ActionResult> => {
    try {
      const res = await api.updateProfile({ name, bio });
      updateUserInList(res.user);
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err.message || 'Could not update profile.' };
    }
  };

  const logout = async () => {
    await AsyncStorage.removeItem(TOKEN_KEY);
    setApiAuthToken(null);
    setCurrentUserId(null);
    setNotifications([]);
  };

  const createPost = async (
    text: string,
    parentPostId: string | null = null
  ): Promise<ActionResult> => {
    try {
      const res = await api.createPost(text, parentPostId);

      setPosts((prev) => {
        const newItems = res.aiReply ? [res.aiReply, res.post] : [res.post];
        return [...newItems, ...prev];
      });

      // update notifications and trends in background
      api.getNotifications().then((r) => setNotifications(r.notifications)).catch(() => {});
      api.getTrends().then((r) => setTrends(r.trends)).catch(() => {});

      return { ok: true, aiError: res.aiError || undefined };
    } catch (err: any) {
      return { ok: false, error: err.message || 'Could not publish post.' };
    }
  };

  const deletePost = async (postId: string) => {
    try {
      await api.deletePost(postId);
      setPosts((prev) => prev.filter((p) => p.id !== postId && p.repostOf !== postId));
    } catch (err: any) {
      console.log('Delete failed:', err.message);
    }
  };

  const toggleLike = async (postId: string) => {
    try {
      const res = await api.toggleLike(postId);
      setPosts((prev) => prev.map((p) => (p.id === res.post.id ? res.post : p)));
    } catch (err: any) {
      console.log('Like failed:', err.message);
    }
  };

  const toggleRepost = async (postId: string) => {
    if (!currentUser) return;
    try {
      const res = await api.toggleRepost(postId);
      setPosts((prev) => {
        const next = prev
          .filter((p) =>
            !res.reposted
              ? !(p.repostOf === res.post.id && p.authorId === currentUser.id)
              : true
          )
          .map((p) => (p.id === res.post.id ? res.post : p));

        return res.reposted && res.repostEntry ? [res.repostEntry, ...next] : next;
      });
    } catch (err: any) {
      console.log('Repost failed:', err.message);
    }
  };

  const toggleBookmark = async (postId: string) => {
    try {
      const res = await api.toggleBookmark(postId);
      setPosts((prev) => prev.map((p) => (p.id === res.post.id ? res.post : p)));
    } catch (err: any) {
      console.log('Bookmark failed:', err.message);
    }
  };

  const incrementViews = async (postId: string) => {
    try {
      const res = await api.incrementView(postId);
      setPosts((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, views: res.views } : p))
      );
    } catch {
      // ignore view count errors
    }
  };

  const loadPendingPosts = async () => {
    if (pendingPosts.length === 0) return;
    try {
      const res = await api.flushPendingPosts();
      if (res.addedPosts.length > 0) {
        setPosts((prev) => [...res.addedPosts, ...prev]);
      }
      setPendingPosts([]);
    } catch (err: any) {
      console.log('Could not load new posts:', err.message);
    }
  };

  const refreshFeed = async () => {
    try {
      if (pendingPosts.length > 0) {
        await api.flushPendingPosts();
      }
      const savedToken = await AsyncStorage.getItem(TOKEN_KEY);
      await loadAllData(savedToken);
    } catch (err: any) {
      console.log('Refresh failed:', err.message);
    }
  };

  const toggleFollow = async (targetUserId: string) => {
    try {
      const res = await api.toggleFollow(targetUserId);
      setUsers((prev) =>
        prev.map((u) => {
          if (u.id === res.currentUser.id) return res.currentUser;
          if (u.id === res.targetUser.id) return res.targetUser;
          return u;
        })
      );
    } catch (err: any) {
      console.log('Follow failed:', err.message);
    }
  };

  const markAllNotificationsRead = async () => {
    if (!currentUser) return;
    try {
      await api.markAllNotificationsRead();
      setNotifications((prev) =>
        prev.map((n) => (n.recipientId === currentUser.id ? { ...n, read: true } : n))
      );
    } catch (err: any) {
      console.log('Mark read failed:', err.message);
    }
  };

  const getUserById = (userId: string) => users.find((u) => u.id === userId);
  const getUserByHandle = (handle: string) =>
    users.find((u) => u.handle.toLowerCase() === handle.toLowerCase());
  const getPostById = (postId: string) => posts.find((p) => p.id === postId);
  const getRepliesForPost = (postId: string) =>
    posts
      .filter((p) => p.parentPostId === postId)
      .sort(
        (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      );

  return (
    <AppContext.Provider
      value={{
        loading,
        users,
        currentUser,
        posts,
        pendingPosts,
        notifications,
        trends,
        news,
        unreadNotificationCount,
        signup,
        login,
        completeOnboarding,
        updateProfile,
        logout,
        createPost,
        deletePost,
        toggleLike,
        toggleRepost,
        toggleBookmark,
        incrementViews,
        loadPendingPosts,
        refreshFeed,
        toggleFollow,
        markAllNotificationsRead,
        getUserById,
        getUserByHandle,
        getPostById,
        getRepliesForPost,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}