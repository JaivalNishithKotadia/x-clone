import React from 'react';
import {
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { Post } from '../types';
import { useApp } from '../context/AppContext';
import { COLORS, FONT_SIZES, RADIUS, SPACING } from '../theme/theme';

interface PostCardProps {
  post: Post;
  onPress?: () => void;
  onPressPost?: (postId: string) => void;
  onPressAuthor?: (arg: any) => void;
  onPressHashtag?: (tag: string) => void;
  onPressMention?: (handle: string) => void;
  onPressReply?: (arg: any) => void;
  isReply?: boolean;
  showReplyContext?: boolean;
}

function formatTimeAgo(dateStr: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000));
  if (diffSec < 60) return `${diffSec}s`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d`;
  return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function formatCount(num: number): string {
  if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
  return num > 0 ? String(num) : '';
}

export function PostCard({
  post,
  onPress,
  onPressPost,
  onPressAuthor,
  onPressHashtag,
  onPressMention,
  onPressReply,
}: PostCardProps) {
  const navigation = useNavigation<any>();
  const {
    currentUser,
    getUserById,
    getPostById,
    getRepliesForPost,
    toggleLike,
    toggleRepost,
    toggleBookmark,
    deletePost,
  } = useApp();

  // if this item is a repost wrapper, show the original post
  const isRepostWrapper = Boolean(post.repostOf);
  const displayPost = post.repostOf ? getPostById(post.repostOf) : post;
  if (!displayPost) return null;

  const reposter = isRepostWrapper ? getUserById(post.authorId) : null;
  const author = getUserById(displayPost.authorId);
  if (!author) return null;

  const repliesCount = getRepliesForPost(displayPost.id).length;
  const isLiked = currentUser ? displayPost.likes.includes(currentUser.id) : false;
  const isReposted = currentUser ? displayPost.reposts.includes(currentUser.id) : false;
  const isBookmarked = currentUser ? displayPost.bookmarks.includes(currentUser.id) : false;
  const isOwnPost = currentUser?.id === displayPost.authorId;

  const openThread = () => {
    if (onPress) {
      onPress();
    } else if (onPressPost) {
      onPressPost(displayPost.id);
    } else {
      navigation.navigate('PostThread', { postId: displayPost.id });
    }
  };

  const openAuthorProfile = () => {
    if (onPressAuthor) {
      onPressAuthor(author.id);
    } else {
      navigation.navigate('UserProfile', { userId: author.id, handle: author.handle });
    }
  };

  const handleHashtagPress = (tag: string) => {
    if (onPressHashtag) {
      onPressHashtag(tag);
    } else {
      navigation.navigate('MainTabs', {
        screen: 'Search',
        params: { initialQuery: tag },
      });
    }
  };

  const handleMentionPress = (mention: string) => {
    const cleanHandle = mention.replace(/^@/, '');
    if (onPressMention) {
      onPressMention(cleanHandle);
    } else {
      navigation.navigate('UserProfile', { handle: cleanHandle });
    }
  };

  const handleDeletePress = () => {
    Alert.alert('Delete post', 'Are you sure you want to delete this post?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => deletePost(displayPost.id),
      },
    ]);
  };

  const renderPostText = (text: string) => {
    const parts = text.split(/(#[a-zA-Z0-9_]+|@[a-zA-Z0-9_]+)/g);
    return (
      <Text style={styles.postText}>
        {parts.map((part, index) => {
          if (part.startsWith('#')) {
            return (
              <Text
                key={index}
                style={styles.linkText}
                onPress={() => handleHashtagPress(part)}
              >
                {part}
              </Text>
            );
          }
          if (part.startsWith('@')) {
            return (
              <Text
                key={index}
                style={styles.linkText}
                onPress={() => handleMentionPress(part)}
              >
                {part}
              </Text>
            );
          }
          return <Text key={index}>{part}</Text>;
        })}
      </Text>
    );
  };

  return (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.85}
      onPress={openThread}
    >
      {reposter && (
        <View style={styles.repostRow}>
          <Ionicons name="repeat" size={14} color={COLORS.textSecondary} />
          <Text style={styles.repostLabel}>
            {reposter.id === currentUser?.id ? 'You reposted' : `${reposter.name} reposted`}
          </Text>
        </View>
      )}

      <View style={styles.row}>
        <TouchableOpacity onPress={openAuthorProfile}>
          <View style={[styles.avatar, { backgroundColor: author.avatarColor }]}>
            {author.isAI ? (
              <Ionicons name="sparkles" size={18} color={COLORS.white} />
            ) : (
              <Text style={styles.avatarLetter}>
                {author.name.charAt(0).toUpperCase()}
              </Text>
            )}
          </View>
        </TouchableOpacity>

        <View style={styles.body}>
          <View style={styles.headerRow}>
            <TouchableOpacity style={styles.authorInfo} onPress={openAuthorProfile}>
              <Text style={styles.name} numberOfLines={1}>
                {author.name}
              </Text>
              {author.isAI && (
                <View style={styles.aiTag}>
                  <Text style={styles.aiTagText}>AI</Text>
                </View>
              )}
              <Text style={styles.handle} numberOfLines={1}>
                @{author.handle} · {formatTimeAgo(displayPost.createdAt)}
              </Text>
            </TouchableOpacity>

            {isOwnPost && (
              <TouchableOpacity onPress={handleDeletePress}>
                <Ionicons name="trash-outline" size={16} color={COLORS.textSecondary} />
              </TouchableOpacity>
            )}
          </View>

          {renderPostText(displayPost.text)}

          {displayPost.aiMeta && (
            <View style={styles.modelPill}>
              <Ionicons name="sparkles-outline" size={12} color={COLORS.aiBadgeText} />
              <Text style={styles.modelPillText} numberOfLines={1}>
                {displayPost.aiMeta.routedByGrok
                  ? `@grok · ${displayPost.aiMeta.taskType || 'auto'} → ${displayPost.aiMeta.model}`
                  : `${displayPost.aiMeta.provider} · ${displayPost.aiMeta.model}`}
                {displayPost.aiMeta.latencyMs ? ` · ${displayPost.aiMeta.latencyMs}ms` : ''}
              </Text>
            </View>
          )}

          <View style={styles.actionsRow}>
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => (onPressReply ? onPressReply(displayPost.id) : openThread())}
            >
              <Ionicons name="chatbubble-outline" size={17} color={COLORS.textSecondary} />
              <Text style={styles.actionCount}>{formatCount(repliesCount)}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => toggleRepost(displayPost.id)}
            >
              <Ionicons
                name="repeat"
                size={18}
                color={isReposted ? COLORS.repost : COLORS.textSecondary}
              />
              <Text style={[styles.actionCount, isReposted && { color: COLORS.repost }]}>
                {formatCount(displayPost.reposts.length)}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => toggleLike(displayPost.id)}
            >
              <Ionicons
                name={isLiked ? 'heart' : 'heart-outline'}
                size={18}
                color={isLiked ? COLORS.like : COLORS.textSecondary}
              />
              <Text style={[styles.actionCount, isLiked && { color: COLORS.like }]}>
                {formatCount(displayPost.likes.length)}
              </Text>
            </TouchableOpacity>

            <View style={styles.actionBtn}>
              <Ionicons name="stats-chart-outline" size={16} color={COLORS.textSecondary} />
              <Text style={styles.actionCount}>{formatCount(displayPost.views)}</Text>
            </View>

            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => toggleBookmark(displayPost.id)}
            >
              <Ionicons
                name={isBookmarked ? 'bookmark' : 'bookmark-outline'}
                size={17}
                color={isBookmarked ? COLORS.accent : COLORS.textSecondary}
              />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.background,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  repostRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
    marginLeft: 32,
  },
  repostLabel: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  row: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLetter: {
    color: COLORS.white,
    fontSize: FONT_SIZES.lg,
    fontWeight: '700',
  },
  body: {
    flex: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  authorInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 5,
    marginRight: 8,
  },
  name: {
    fontSize: FONT_SIZES.md,
    fontWeight: '700',
    color: COLORS.textPrimary,
    flexShrink: 1,
  },
  aiTag: {
    backgroundColor: COLORS.textPrimary,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  aiTagText: {
    color: COLORS.white,
    fontSize: 10,
    fontWeight: '700',
  },
  handle: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    flexShrink: 2,
  },
  postText: {
    fontSize: FONT_SIZES.md,
    lineHeight: 21,
    color: COLORS.textPrimary,
  },
  linkText: {
    color: COLORS.accent,
  },
  modelPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    marginTop: SPACING.sm,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.aiBadgeBg,
  },
  modelPillText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '600',
    color: COLORS.aiBadgeText,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: SPACING.md,
    paddingRight: SPACING.sm,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  actionCount: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
    minWidth: 14,
  },
});