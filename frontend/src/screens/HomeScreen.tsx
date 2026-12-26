import React, { useMemo, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../context/AppContext';
import { RootStackParamList } from '../navigation/types';
import { AvatarBadge } from '../components/AvatarBadge';
import { PostCard } from '../components/PostCard';
import { ComposePostModal } from '../components/ComposePostModal';
import { COLORS, FONT_SIZES, RADIUS, SPACING } from '../theme/theme';

type FeedTab = 'foryou' | 'following';

export function HomeScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const {
    currentUser,
    posts,
    pendingPosts,
    loadPendingPosts,
    refreshFeed,
    incrementViews,
    getPostById,
  } = useApp();

  const [activeTab, setActiveTab] = useState<FeedTab>('foryou');
  const [refreshing, setRefreshing] = useState(false);
  const [composerVisible, setComposerVisible] = useState(false);

  // Filter top-level timeline posts (replies belong inside PostThread, not the main feed)
  const feedPosts = useMemo(() => {
    const topLevelPosts = posts.filter((post) => {
      if (post.parentPostId !== null) return false;
      // Guard against orphaned repost wrappers whose original post was deleted
      if (post.repostOf && !getPostById(post.repostOf)) return false;
      return true;
    });

    if (activeTab === 'foryou') {
      return topLevelPosts;
    }

    // "Following" tab: show posts/reposts by accounts the user follows + their own posts
    const followingSet = new Set(currentUser?.following ?? []);
    return topLevelPosts.filter(
      (post) =>
        post.authorId === currentUser?.id || followingSet.has(post.authorId)
    );
  }, [posts, activeTab, currentUser, getPostById]);

  const handlePullToRefresh = async () => {
  setRefreshing(true);
  await refreshFeed();
  setRefreshing(false);
};

  const handleOpenPost = (postId: string) => {
    incrementViews(postId);
    navigation.navigate('PostThread', { postId });
  };

  const handleOpenAuthor = (handle: string) => {
    navigation.navigate('UserProfile', { handle });
  };

  const handleOpenHashtag = (hashtag: string) => {
    navigation.navigate('MainTabs', {
      screen: 'Search',
      params: { initialQuery: hashtag },
    });
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Top Bar: User Avatar (Profile shortcut) | X Logo | Bookmarks Shortcut */}
      <View style={styles.topHeader}>
        <TouchableOpacity
          onPress={() => navigation.navigate('MainTabs', { screen: 'Profile' })}
          hitSlop={8}
          accessibilityLabel="Open my profile"
        >
          <AvatarBadge
            name={currentUser?.name ?? 'U'}
            color={currentUser?.avatarColor ?? COLORS.accent}
            size={32}
          />
        </TouchableOpacity>

        <Text style={styles.xLogo}>𝕏</Text>

        <TouchableOpacity
          onPress={() => navigation.navigate('Bookmarks')}
          hitSlop={10}
          accessibilityLabel="Open Bookmarks"
        >
          <Ionicons name="bookmark-outline" size={22} color={COLORS.textPrimary} />
        </TouchableOpacity>
      </View>

      {/* Feed Tabs: For you | Following */}
      <View style={styles.tabsRow}>
        <TouchableOpacity
          style={styles.tabBtn}
          onPress={() => setActiveTab('foryou')}
          activeOpacity={0.7}
        >
          <Text
            style={[
              styles.tabLabel,
              activeTab === 'foryou' && styles.tabLabelActive,
            ]}
          >
            For you
          </Text>
          {activeTab === 'foryou' && <View style={styles.tabIndicator} />}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.tabBtn}
          onPress={() => setActiveTab('following')}
          activeOpacity={0.7}
        >
          <Text
            style={[
              styles.tabLabel,
              activeTab === 'following' && styles.tabLabelActive,
            ]}
          >
            Following
          </Text>
          {activeTab === 'following' && <View style={styles.tabIndicator} />}
        </TouchableOpacity>
      </View>

      {/* Main Feed List */}
      <FlatList
        data={feedPosts}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <PostCard
            post={item}
            onPressPost={handleOpenPost}
            onPressAuthor={handleOpenAuthor}
            onPressHashtag={handleOpenHashtag}
          />
        )}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handlePullToRefresh}
            tintColor={COLORS.accent}
            colors={[COLORS.accent]}
          />
        }
        ListHeaderComponent={
          pendingPosts.length > 0 ? (
            <TouchableOpacity
              style={styles.newPostsBanner}
              onPress={loadPendingPosts}
              activeOpacity={0.75}
            >
              <Text style={styles.newPostsText}>
                Show {pendingPosts.length} new{' '}
                {pendingPosts.length === 1 ? 'post' : 'posts'}
              </Text>
            </TouchableOpacity>
          ) : undefined
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>
              {activeTab === 'following'
                ? 'Your Following feed is quiet'
                : 'No posts yet'}
            </Text>
            <Text style={styles.emptySubtitle}>
              {activeTab === 'following'
                ? 'Follow accounts from Explore or tap + to publish your first post.'
                : 'Tap the + button below to share what is happening.'}
            </Text>
          </View>
        }
        contentContainerStyle={styles.listContent}
      />

      {/* Floating + Post Action Button (Required by App Track) */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => setComposerVisible(true)}
        activeOpacity={0.85}
        accessibilityLabel="Compose new post"
      >
        <Ionicons name="add" size={28} color={COLORS.white} />
      </TouchableOpacity>

      {/* Text Post Composer Modal */}
      <ComposePostModal
        visible={composerVisible}
        onClose={() => setComposerVisible(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
  },
  xLogo: {
    fontSize: 26,
    fontWeight: '800',
    color: COLORS.textPrimary,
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
    fontSize: FONT_SIZES.md,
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
    width: 64,
    height: 3,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.accent,
  },
  newPostsBanner: {
    paddingVertical: SPACING.md,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    backgroundColor: COLORS.background,
  },
  newPostsText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: COLORS.accent,
  },
  listContent: {
    paddingBottom: 92, // Prevents the floating + button from covering the last post's action bar
  },
  emptyState: {
    paddingHorizontal: SPACING.xl,
    paddingVertical: 64,
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 5,
    elevation: 5,
  },
});