// Generates a simple unique ID for Stage 1 local state (MongoDB _id replaces this in Stage 3)
export function generateId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

// Extracts unique lowercase hashtags without '#' — e.g. "Love #ReactNative #Expo" -> ["reactnative", "expo"]
export function extractHashtags(text: string): string[] {
  const matches = text.match(/#([a-zA-Z0-9_]+)/g) || [];
  const cleaned = matches.map((tag) => tag.slice(1).toLowerCase());
  return Array.from(new Set(cleaned));
}

// Extracts unique lowercase mentions without '@' — e.g. "Hey @grok and @aarav_builds" -> ["grok", "aarav_builds"]
export function extractMentions(text: string): string[] {
  const matches = text.match(/@([a-zA-Z0-9_]+)/g) || [];
  const cleaned = matches.map((mention) => mention.slice(1).toLowerCase());
  return Array.from(new Set(cleaned));
}

// Converts an ISO date string into X-style relative timestamps: "now", "12m", "3h", "4d", or "Dec 19"
export function formatTimeAgo(isoDate: string): string {
  const diffSeconds = Math.floor((Date.now() - new Date(isoDate).getTime()) / 1000);

  if (diffSeconds < 60) return 'now';
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d`;

  return new Date(isoDate).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

// Formats account creation date for Profile screen: "Joined January 2026"
export function formatJoinDate(isoDate: string): string {
  const date = new Date(isoDate);
  const formatted = date.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
  return `Joined ${formatted}`;
}

// Extracts 1–2 uppercase initials for avatar badges — e.g. "Aarav Mehta" -> "AM"
export function getInitials(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return '?';
  const parts = trimmed.split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

// Deterministic avatar color picker for newly signed-up users
const AVATAR_PALETTE = ['#1D9BF0', '#00BA7C', '#7856FF', '#FF7A00', '#F91880', '#0F1419'];

export function pickAvatarColor(seedText: string): string {
  let hash = 0;
  for (let i = 0; i < seedText.length; i++) {
    hash = seedText.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_PALETTE[Math.abs(hash) % AVATAR_PALETTE.length];
}