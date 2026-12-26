import React, { useMemo, useState } from 'react';
import {
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { RootStackParamList } from '../navigation/types';
import { NotificationItem, NotificationType } from '../types';
import { useApp } from '../context/AppContext';
import { AvatarBadge } from '../components/AvatarBadge';
import { COLORS, FONT_SIZES, RADIUS, SPACING } from '../theme/theme';
import { formatTimeAgo } from '../utils/helpers';

type NotificationFilter = 'all' | 'mentions';

interface NotificationDisplayMeta {
  icon: keyof typeof Ionicons.glyphMap;
  iconColor: string;
  actionText: string;
}

function getNotificationDisplay(type: NotificationType): NotificationDisplayMeta {
  switch (type) {
    case 'like':
      return {
        icon: 'heart',
        iconColor: COLORS.like,
        actionText: 'liked your post',
      };
    case 'repost':
      return {
        icon: 'repeat',
        iconColor: COLORS.repost,
        actionText: 'reposted your post',
      };
    case 'follow':
      return {
        icon: 'person-add',
        iconColor: COLORS.accent,
        actionText: 'followed you',
      };
    case 'reply':
      return {
        icon: 'chatbubble',
        iconColor: COLORS.accent,
        actionText: 'replied to your post',
      };
    case 'ai_reply':
      return {
        icon: 'sparkles',
        iconColor: COLORS.accent,
        actionText: 'replied to your mention',
      };
  }
}

export function NotificationsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const {
    currentUser,
    notifications,
    unreadNotificationCount,
    getUserById,
    getPostById,
    markAllNotificationsRead,
    incrementViews,
  } = useApp();

  const [activeTab, setActiveTab] = useState<NotificationFilter>('all');

  // Filter notifications belonging to the logged-in user, newest first
  const myNotifications = useMemo(() => {
    if (!currentUser) return [];

    const filtered = notifications.filter((item) => {
      if (item.recipientId !== currentUser.id) return false;
      if (activeTab === 'mentions') {
        return item.type === 'ai_reply' || item.type === 'reply';
      }
      return true;
    });

    return [...filtered].sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [notifications, currentUser, activeTab]);

  const handlePressNotification = (item: NotificationItem) => {
    const actor = getUserById(item.actorId);

    if (item.type === 'follow') {
      if (actor) {
        navigation.navigate('UserProfile', { handle: actor.handle });
      }
      return;
    }

    if (item.postId) {
      incrementViews(item.postId);
      navigation.navigate('PostThread', { postId: item.postId });
    } else if (actor) {
      navigation.navigate('UserProfile', { handle: actor.handle });
    }
  };

  const renderItem = ({ item }: { item: NotificationItem }) => {
    const actor = getUserById(item.actorId);
    if (!actor) return null;

    const linkedPost = item.postId ? getPostById(item.postId) : undefined;
    const meta = getNotificationDisplay(item.type);
    const previewSnippet = item.message || linkedPost?.text;

    return (
      <TouchableOpacity
        style={[styles.row, !item.read && styles.unreadRow]}
        onPress={() => handlePressNotification(item)}
        activeOpacity={0.75}
      >
        {/* Left Event Type Icon */}
        <View style={styles.iconColumn}>
          <Ionicons name={meta.icon} size={22} color={meta.iconColor} />
        </View>

        {/* Right Actor Avatar, Description & Post Snippet */}
        <View style={styles.contentColumn}>
          <View style={styles.topRow}>
            <TouchableOpacity
              onPress={() =>
                navigation.navigate('UserProfile', { handle: actor.handle })
              }
              activeOpacity={0.75}
            >
              <AvatarBadge
                name={actor.name}
                color={actor.avatarColor}
                isAI={actor.isAI}
                size={34}
              />
            </TouchableOpacity>

            <View style={styles.metaRight}>
              {!item.read && <View style={styles.unreadDot} />}
              <Text style={styles.timeText}>{formatTimeAgo(item.createdAt)}</Text>
            </View>
          </View>

          <Text style={styles.descriptionText}>
            <Text style={styles.actorName}>{actor.name}</Text>{' '}
            <Text style={styles.actorHandle}>@{actor.handle}</Text>{' '}
            {meta.actionText}
          </Text>

          {previewSnippet ? (
            <Text style={styles.previewText} numberOfLines={2}>
              {previewSnippet}
            </Text>
          ) : null}
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Top Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Notifications</Text>

        {unreadNotificationCount > 0 && (
          <TouchableOpacity
            style={styles.markReadBtn}
            onPress={markAllNotificationsRead}
            activeOpacity={0.75}
          >
            <Ionicons
              name="checkmark-done-outline"
              size={16}
              color={COLORS.accent}
            />
            <Text style={styles.markReadText}>Mark all read</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Filter Tabs: All | AI & Replies */}
      <View style={styles.tabsRow}>
        <TouchableOpacity
          style={styles.tabBtn}
          onPress={() => setActiveTab('all')}
          activeOpacity={0.7}
        >
          <Text
            style={[
              styles.tabLabel,
              activeTab === 'all' && styles.tabLabelActive,
            ]}
          >
            All
          </Text>
          {activeTab === 'all' && <View style={styles.tabIndicator} />}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.tabBtn}
          onPress={() => setActiveTab('mentions')}
          activeOpacity={0.7}
        >
          <Text
            style={[
              styles.tabLabel,
              activeTab === 'mentions' && styles.tabLabelActive,
            ]}
          >
            AI & Replies
          </Text>
          {activeTab === 'mentions' && <View style={styles.tabIndicator} />}
        </TouchableOpacity>
      </View>

      {/* Notifications List */}
      <FlatList
        data={myNotifications}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons
              name="notifications-off-outline"
              size={40}
              color={COLORS.textSecondary}
            />
            <Text style={styles.emptyTitle}>Nothing to see here — yet</Text>
            <Text style={styles.emptySubtitle}>
              {activeTab === 'mentions'
                ? 'When someone replies to you or @grok answers your mention, it will show up here.'
                : 'Likes, reposts, follows, replies, and @grok responses will appear here.'}
            </Text>
          </View>
        }
        contentContainerStyle={styles.listContent}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
  },
  headerTitle: {
    fontSize: FONT_SIZES.xl,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  markReadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.accentLight,
  },
  markReadText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '700',
    color: COLORS.accent,
  },
  tabsRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: SPACING.md,
    position: 'relative',
  },
  tabLabel: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  tabLabelActive: {
    color: COLORS.textPrimary,
    fontWeight: '700',
  },
  tabIndicator: {
    position: 'absolute',
    bottom: 0,
    width: 68,
    height: 3,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.accent,
  },
  listContent: {
    paddingBottom: SPACING.xl,
  },
  row: {
    flexDirection: 'row',
    gap: SPACING.md,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    backgroundColor: COLORS.background,
  },
  unreadRow: {
    backgroundColor: '#F5FAFE',
  },
  iconColumn: {
    width: 30,
    alignItems: 'flex-end',
    paddingTop: 6,
  },
  contentColumn: {
    flex: 1,
    gap: 6,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  metaRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.accent,
  },
  timeText: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
  },
  descriptionText: {
    fontSize: FONT_SIZES.sm,
    lineHeight: 20,
    color: COLORS.textPrimary,
  },
  actorName: {
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  actorHandle: {
    color: COLORS.textSecondary,
  },
  previewText: {
    fontSize: FONT_SIZES.sm,
    lineHeight: 19,
    color: COLORS.textSecondary,
  },
  emptyState: {
    paddingHorizontal: SPACING.xl,
    paddingVertical: 64,
    alignItems: 'center',
    gap: SPACING.sm,
  },
  emptyTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '800',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
});