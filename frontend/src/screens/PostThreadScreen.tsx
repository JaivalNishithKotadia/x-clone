import React, { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  ActivityIndicator
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { RootStackParamList } from '../navigation/types';
import { useApp } from '../context/AppContext';
import { AvatarBadge } from '../components/AvatarBadge';
import { RichText } from '../components/RichText';
import { PostCard } from '../components/PostCard';
import { COLORS, FONT_SIZES, RADIUS, SPACING } from '../theme/theme';

type Props = NativeStackScreenProps<RootStackParamList, 'PostThread'>;

const MAX_CHARS = 280;
const AI_QUICK_TAGS = ['@grok', '@gemini', '@groq', '@openrouter'];
const AI_MENTION_REGEX = /(?:^|\s)@(grok|gemini|groq|openrouter)\b/i;

// Formats full X thread timestamp: e.g., "2:15 PM · Dec 20, 2026"
function formatFullTimestamp(isoDate: string): string {
  const date = new Date(isoDate);
  const timePart = date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
  const datePart = date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  return `${timePart} · ${datePart}`;
}

export function PostThreadScreen({ route, navigation }: Props) {
  const { postId } = route.params;
  const {
    currentUser,
    getPostById,
    getUserById,
    getRepliesForPost,
    createPost,
    toggleLike,
    toggleRepost,
    toggleBookmark,
    deletePost,
    incrementViews,
  } = useApp();

  const [replyText, setReplyText] = useState('');
  const [replyError, setReplyError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const mentionedAI = replyText.match(AI_MENTION_REGEX)?.[1]?.toLowerCase() ?? null;
  // Resolve the focal post (defensively unwrap if a repost ID was ever passed)
  const rawPost = getPostById(postId);
  const focalPost = rawPost?.repostOf ? getPostById(rawPost.repostOf) : rawPost;
  const author = focalPost ? getUserById(focalPost.authorId) : undefined;

  // If this focal post is itself a reply, fetch its parent so the user sees thread context
  const parentPost = focalPost?.parentPostId
    ? getPostById(focalPost.parentPostId)
    : undefined;

  const replies = useMemo(
    () => (focalPost ? getRepliesForPost(focalPost.id) : []),
    [focalPost, getRepliesForPost]
  );

  // Graceful fallback if the post was deleted or not found
  if (!focalPost || !author) {
    return (
      <View style={styles.notFoundContainer}>
        <Ionicons name="chatbubble-ellipses-outline" size={40} color={COLORS.textSecondary} />
        <Text style={styles.notFoundTitle}>Post not available</Text>
        <Text style={styles.notFoundSub}>
          This post may have been deleted.
        </Text>
        <TouchableOpacity
          style={styles.backPill}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.backPillText}>Go back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const isLiked = currentUser ? focalPost.likes.includes(currentUser.id) : false;
  const isReposted = currentUser ? focalPost.reposts.includes(currentUser.id) : false;
  const isBookmarked = currentUser ? focalPost.bookmarks.includes(currentUser.id) : false;
  const isOwnPost = currentUser?.id === focalPost.authorId;

  const remaining = MAX_CHARS - replyText.length;
  const isOverLimit = remaining < 0;
  const canReply = replyText.trim().length > 0 && !isOverLimit;

  const handleOpenAuthor = (handle: string) => {
    navigation.navigate('UserProfile', { handle });
  };

  const handleOpenHashtag = (hashtag: string) => {
    navigation.navigate('MainTabs', {
      screen: 'Search',
      params: { initialQuery: hashtag },
    });
  };

  const handleOpenNestedPost = (targetPostId: string) => {
    incrementViews(targetPostId);
    navigation.push('PostThread', { postId: targetPostId });
  };

  const handleDeleteFocalPost = () => {
    Alert.alert(
      'Delete post?',
      'This cannot be undone and will remove the post from X.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            deletePost(focalPost.id);
            navigation.goBack();
          },
        },
      ]
    );
  };

  const handleSendReply = async () => {
  if (!canReply || submitting) return;
  setReplyError(null);
  setSubmitting(true);
  const result = await createPost(replyText, focalPost.id);
  setSubmitting(false);
  if (!result.ok) {
    setReplyError(result.error ?? 'Could not send reply.');
    return;
  }
  if (result.aiError) {
      Alert.alert(
        'Reply posted',
        `Your reply was saved, but @${mentionedAI ?? 'AI'} could not respond: ${result.aiError}`
      );
    }
  setReplyText('');
};

  const insertAITag = (tag: string) => {
    setReplyText((prev) => {
      if (prev.length === 0) return `${tag} `;
      const needsSpace = !prev.endsWith(' ') && !prev.endsWith('\n');
      return `${prev}${needsSpace ? ' ' : ''}${tag} `;
    });
  };

  const renderThreadHeader = () => (
    <View>
      {/* Optional Parent Post (shown when viewing a reply directly) */}
      {parentPost && (
        <View style={styles.parentWrapper}>
          <PostCard
            post={parentPost}
            onPressPost={handleOpenNestedPost}
            onPressAuthor={handleOpenAuthor}
            onPressHashtag={handleOpenHashtag}
          />
          <View style={styles.threadConnectorRow}>
            <View style={styles.threadLine} />
            <Text style={styles.replyingContextText}>Replying in thread</Text>
          </View>
        </View>
      )}

      {/* Expanded Focal Post Card */}
      <View style={styles.focalCard}>
        {/* Author Header Row */}
        <View style={styles.focalHeader}>
          <TouchableOpacity
            style={styles.focalAuthorRow}
            onPress={() => handleOpenAuthor(author.handle)}
            activeOpacity={0.75}
          >
            <AvatarBadge
              name={author.name}
              color={author.avatarColor}
              isAI={author.isAI}
              size={46}
            />
            <View style={styles.focalAuthorInfo}>
              <View style={styles.nameWithBadge}>
                <Text style={styles.focalAuthorName} numberOfLines={1}>
                  {author.name}
                </Text>
                {author.isAI && (
                  <View style={styles.aiTagChip}>
                    <Text style={styles.aiTagChipText}>AI</Text>
                  </View>
                )}
              </View>
              <Text style={styles.focalHandle}>@{author.handle}</Text>
            </View>
          </TouchableOpacity>

          {isOwnPost && (
            <TouchableOpacity
              onPress={handleDeleteFocalPost}
              hitSlop={10}
              accessibilityLabel="Delete post"
            >
              <Ionicons name="trash-outline" size={20} color={COLORS.textSecondary} />
            </TouchableOpacity>
          )}
        </View>

        {/* AI Provenance Badge (if generated by an LLM / @grok) */}
        {focalPost.aiMeta && (
          <View style={styles.modelPill}>
            <Ionicons name="sparkles" size={13} color={COLORS.accent} />
            <Text style={styles.modelPillText}>
              {focalPost.aiMeta.routedByGrok
                ? `@grok (${focalPost.aiMeta.taskType ?? 'auto'}) → ${focalPost.aiMeta.model}`
                : `Generated by ${focalPost.aiMeta.model}`}
              {focalPost.aiMeta.latencyMs ? ` · ${focalPost.aiMeta.latencyMs}ms` : ''}
            </Text>
          </View>
        )}

        {/* Enlarged Post Body */}
        <View style={styles.focalBodyWrap}>
          <RichText
            text={focalPost.text}
            style={styles.focalBodyText}
            onPressMention={handleOpenAuthor}
            onPressHashtag={handleOpenHashtag}
          />
        </View>

        {/* Full Timestamp + Views */}
        <Text style={styles.timestampText}>
          {formatFullTimestamp(focalPost.createdAt)} ·{' '}
          <Text style={styles.viewsBold}>{focalPost.views}</Text> Views
        </Text>

        {/* Metrics Summary Bar */}
        <View style={styles.metricsRow}>
          <Text style={styles.metricItem}>
            <Text style={styles.metricCount}>{replies.length}</Text> Replies
          </Text>
          <Text style={styles.metricItem}>
            <Text style={styles.metricCount}>{focalPost.reposts.length}</Text> Reposts
          </Text>
          <Text style={styles.metricItem}>
            <Text style={styles.metricCount}>{focalPost.likes.length}</Text> Likes
          </Text>
          <Text style={styles.metricItem}>
            <Text style={styles.metricCount}>{focalPost.bookmarks.length}</Text> Bookmarks
          </Text>
        </View>

        {/* Interactive Action Icons */}
        <View style={styles.actionsBar}>
          <TouchableOpacity
            style={styles.actionIconBtn}
            onPress={() => toggleRepost(focalPost.id)}
            hitSlop={10}
          >
            <Ionicons
              name="repeat"
              size={22}
              color={isReposted ? COLORS.repost : COLORS.textSecondary}
            />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionIconBtn}
            onPress={() => toggleLike(focalPost.id)}
            hitSlop={10}
          >
            <Ionicons
              name={isLiked ? 'heart' : 'heart-outline'}
              size={21}
              color={isLiked ? COLORS.like : COLORS.textSecondary}
            />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionIconBtn}
            onPress={() => toggleBookmark(focalPost.id)}
            hitSlop={10}
          >
            <Ionicons
              name={isBookmarked ? 'bookmark' : 'bookmark-outline'}
              size={20}
              color={isBookmarked ? COLORS.accent : COLORS.textSecondary}
            />
          </TouchableOpacity>
        </View>
      </View>

      {/* Replies Section Divider */}
      <View style={styles.repliesHeader}>
        <Text style={styles.repliesHeaderText}>
          Replies ({replies.length})
        </Text>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 88 : 80}
      >
        {/* Unified Scrollable Thread + Replies */}
        <FlatList
          data={replies}
          keyExtractor={(item) => item.id}
          ListHeaderComponent={renderThreadHeader}
          renderItem={({ item }) => (
            <PostCard
              post={item}
              onPressPost={handleOpenNestedPost}
              onPressAuthor={handleOpenAuthor}
              onPressHashtag={handleOpenHashtag}
            />
          )}
          ListEmptyComponent={
            <View style={styles.emptyReplies}>
              <Text style={styles.emptyRepliesText}>
                No replies yet. Start the conversation or tag @grok below!
              </Text>
            </View>
          }
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.listContent}
        />
        {submitting && mentionedAI && (
          <View style={styles.aiThinkingBanner}>
            <ActivityIndicator size="small" color={COLORS.accent} />
            <Text style={styles.aiThinkingText}>
              @{mentionedAI} is reading this thread and generating a reply...
            </Text>
          </View>
        )}
        {/* Sticky Bottom Reply Composer */}
        <View style={styles.composerContainer}>
          <View style={styles.replyingToRow}>
            <Text style={styles.replyingToLabel}>
              Replying to <Text style={styles.replyingToHandle}>@{author.handle}</Text>
            </Text>
            <Text
              style={[
                styles.charCounter,
                isOverLimit && { color: COLORS.danger },
              ]}
            >
              {replyText.length}/{MAX_CHARS}
            </Text>
          </View>

          {replyError && <Text style={styles.replyError}>{replyError}</Text>}

          {/* One-Tap AI Mention Chips */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.aiChipsRow}
            keyboardShouldPersistTaps="handled"
          >
            {AI_QUICK_TAGS.map((tag) => (
              <TouchableOpacity
                key={tag}
                style={styles.aiChipBtn}
                onPress={() => insertAITag(tag)}
                activeOpacity={0.75}
              >
                <Text style={styles.aiChipText}>{tag}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <View style={styles.inputRow}>
            <AvatarBadge
              name={currentUser?.name ?? 'U'}
              color={currentUser?.avatarColor ?? COLORS.accent}
              size={34}
            />
            <TextInput
              style={styles.replyInput}
              placeholder="Post your reply..."
              placeholderTextColor={COLORS.textSecondary}
              value={replyText}
              onChangeText={(val) => {
                setReplyText(val);
                if (replyError) setReplyError(null);
              }}
              multiline
            />
            <TouchableOpacity
              style={[styles.replyBtn, !canReply && styles.replyBtnDisabled]}
              onPress={handleSendReply}
              disabled={!canReply || submitting}
              activeOpacity={0.85}
            >
              <Text style={styles.replyBtnText}>{submitting ? '...' : 'Reply'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  flex: {
    flex: 1,
  },
  listContent: {
    paddingBottom: SPACING.xl,
  },
  notFoundContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xl,
    gap: SPACING.sm,
  },
  notFoundTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  notFoundSub: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
  },
  backPill: {
    marginTop: SPACING.sm,
    paddingHorizontal: SPACING.xl,
    paddingVertical: 10,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.textPrimary,
  },
  backPillText: {
    color: COLORS.white,
    fontWeight: '700',
    fontSize: FONT_SIZES.sm,
  },
  parentWrapper: {
    backgroundColor: COLORS.background,
  },
  threadConnectorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
    paddingVertical: 4,
    gap: SPACING.md,
  },
  threadLine: {
    width: 2,
    height: 18,
    backgroundColor: COLORS.border,
    marginLeft: 20,
  },
  replyingContextText: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
  },
  focalCard: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.sm,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    backgroundColor: COLORS.background,
  },
  focalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  focalAuthorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    flex: 1,
  },
  focalAuthorInfo: {
    flex: 1,
  },
  nameWithBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  focalAuthorName: {
    fontSize: FONT_SIZES.md,
    fontWeight: '700',
    color: COLORS.textPrimary,
    flexShrink: 1,
  },
  aiTagChip: {
    backgroundColor: COLORS.accentLight,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: RADIUS.sm,
  },
  aiTagChipText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.accent,
  },
  aiThinkingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    backgroundColor: COLORS.accentLight,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  aiThinkingText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '600',
    color: COLORS.accent,
    flex: 1,
  },
  focalHandle: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
  },
  modelPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    marginTop: SPACING.md,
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
  focalBodyWrap: {
    marginTop: SPACING.md,
  },
  focalBodyText: {
    fontSize: 18,
    lineHeight: 25,
    color: COLORS.textPrimary,
  },
  timestampText: {
    marginTop: SPACING.md,
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
  },
  viewsBold: {
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  metricsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.lg,
    marginTop: SPACING.md,
    paddingVertical: SPACING.md,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: COLORS.border,
  },
  metricItem: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
  },
  metricCount: {
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  actionsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingVertical: SPACING.sm,
  },
  actionIconBtn: {
    padding: 6,
  },
  repliesHeader: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    backgroundColor: COLORS.surfaceSubtle,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  repliesHeaderText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '700',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  emptyReplies: {
    paddingHorizontal: SPACING.xl,
    paddingVertical: 40,
    alignItems: 'center',
  },
  emptyRepliesText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  composerContainer: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: COLORS.background,
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.sm,
  },
  replyingToRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  replyingToLabel: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
  },
  replyingToHandle: {
    color: COLORS.accent,
    fontWeight: '600',
  },
  charCounter: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  replyError: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.danger,
    marginBottom: 4,
  },
  aiChipsRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: SPACING.sm,
  },
  aiChipBtn: {
    backgroundColor: COLORS.accentLight,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
  },
  aiChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.accent,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: SPACING.sm,
  },
  replyInput: {
    flex: 1,
    maxHeight: 96,
    minHeight: 38,
    paddingHorizontal: SPACING.md,
    paddingVertical: 8,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.surfaceSubtle,
    borderWidth: 1,
    borderColor: COLORS.border,
    fontSize: FONT_SIZES.sm,
    color: COLORS.textPrimary,
  },
  replyBtn: {
    backgroundColor: COLORS.accent,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: RADIUS.pill,
  },
  replyBtnDisabled: {
    opacity: 0.45,
  },
  replyBtnText: {
    color: COLORS.white,
    fontSize: FONT_SIZES.sm,
    fontWeight: '700',
  },
});