import { PublicUser, StoredUser } from '../types';

export function generateId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

export function extractHashtags(text: string): string[] {
  const matches = text.match(/#([a-zA-Z0-9_]+)/g) || [];
  const cleaned = matches.map((tag) => tag.slice(1).toLowerCase());
  return Array.from(new Set(cleaned));
}

export function extractMentions(text: string): string[] {
  const matches = text.match(/@([a-zA-Z0-9_]+)/g) || [];
  const cleaned = matches.map((mention) => mention.slice(1).toLowerCase());
  return Array.from(new Set(cleaned));
}

const AVATAR_PALETTE = ['#1D9BF0', '#00BA7C', '#7856FF', '#FF7A00', '#F91880', '#0F1419'];

export function pickAvatarColor(seedText: string): string {
  let hash = 0;
  for (let i = 0; i < seedText.length; i++) {
    hash = seedText.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_PALETTE[Math.abs(hash) % AVATAR_PALETTE.length];
}

// Removes passwordHash so sensitive credentials can never leak in API responses
export function sanitizeUser(user: StoredUser): PublicUser {
  const { passwordHash: _removed, ...publicUser } = user;
  return publicUser;
}