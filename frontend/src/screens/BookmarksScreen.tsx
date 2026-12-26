import React, { useMemo } from 'react';
import {
  Alert,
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
import { useApp } from '../context/AppContext';
import { PostCard } from '../components/PostCard';
import { COLORS, FONT_SIZES, SPACING } from '../theme/theme';

export function BookmarksScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { currentUser, posts, toggleBookmark, incrementViews } = useApp();

  // Derive saved posts directly from AppContext so un-bookmarking updates immediately
  const bookmarkedPosts = useMemo(() => {
    if (!currentUser) return [];
    return posts.filter(
      (post) => post.repostOf === null && post.bookmarks.includes(currentUser.id)
    );
  }, [posts, currentUser]);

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

  const handleClearAll = () => {
    Alert.alert(
      'Clear all Bookmarks?',
      'This will remove all saved posts from your Bookmarks list.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear all',
          style: 'destructive',
          onPress: () => {
            bookmarkedPosts.forEach((post) => toggleBookmark(post.id));
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      {bookmarkedPosts.length > 0 && (
        <View style={styles.summaryBar}>
          <Text style={styles.summaryText}>
            {bookmarkedPosts.length} saved{' '}
            {bookmarkedPosts.length === 1 ? 'post' : 'posts'} · @{currentUser?.handle}
          </Text>
          <TouchableOpacity onPress={handleClearAll} hitSlop={8}>
            <Text style={styles.clearText}>Clear all</Text>
          </TouchableOpacity>
        </View>
      )}

      <FlatList
        data={bookmarkedPosts}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <PostCard
            post={item}
            onPressPost={handleOpenPost}
            onPressAuthor={handleOpenAuthor}
            onPressHashtag={handleOpenHashtag}
          />
        )}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons
              name="bookmark-outline"
              size={44}
              color={COLORS.textSecondary}
            />
            <Text style={styles.emptyTitle}>Save posts for later</Text>
            <Text style={styles.emptySubtitle}>
              Tap the bookmark icon on any post or @grok reply to keep it here for quick access.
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
  summaryBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    backgroundColor: COLORS.surfaceSubtle,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  summaryText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  clearText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '700',
    color: COLORS.danger,
  },
  listContent: {
    paddingBottom: SPACING.xl,
  },
  emptyState: {
    paddingHorizontal: SPACING.xl,
    paddingVertical: 72,
    alignItems: 'center',
    gap: SPACING.sm,
  },
  emptyTitle: {
    fontSize: FONT_SIZES.xl,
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