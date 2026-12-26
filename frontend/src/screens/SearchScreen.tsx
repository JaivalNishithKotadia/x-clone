import React, { useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Keyboard,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { MainTabParamList, RootStackParamList } from '../navigation/types';
import { useApp } from '../context/AppContext';
import { NewsItem, User } from '../types';
import { AvatarBadge } from '../components/AvatarBadge';
import { PostCard } from '../components/PostCard';
import { COLORS, FONT_SIZES, RADIUS, SPACING } from '../theme/theme';

type SearchResultTab = 'posts' | 'people';

// Picks a clean search term when the user taps a "Today's News" card
function getNewsSearchTerm(item: NewsItem): string {
  const lower = item.title.toLowerCase();
  if (lower.includes('react native') || lower.includes('expo')) return '#ReactNative';
  if (lower.includes('ai') || lower.includes('model')) return '#AI';
  if (lower.includes('campus') || lower.includes('sprint')) return 'campus';
  return item.category;
}

export function SearchScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<MainTabParamList, 'Search'>>();

  const {
    users,
    currentUser,
    posts,
    trends,
    news,
    getUserById,
    toggleFollow,
    incrementViews,
  } = useApp();

  const [query, setQuery] = useState('');
  const [resultTab, setResultTab] = useState<SearchResultTab>('posts');

  // Sync incoming #hashtag taps routed from Home, PostThread, or Profile
  useEffect(() => {
    const incoming = route.params?.initialQuery;
    if (incoming) {
      setQuery(incoming);
      setResultTab('posts');
    }
  }, [route.params?.initialQuery]);

  const trimmedQuery = query.trim();
  const isSearching = trimmedQuery.length > 0;

  // Live case-insensitive post search (text, #hashtags, @mentions, or author name/handle)
  const matchingPosts = useMemo(() => {
    if (!trimmedQuery) return [];
    const needle = trimmedQuery.toLowerCase();
    const cleanTag = needle.replace(/^#/, '');
    const cleanHandle = needle.replace(/^@/, '');

    return posts.filter((post) => {
      // Skip repost wrappers so original posts don't appear twice in search results
      if (post.repostOf !== null) return false;

      if (post.text.toLowerCase().includes(needle)) return true;
      if (post.hashtags.some((tag) => tag.toLowerCase().includes(cleanTag))) return true;
      if (post.mentions.some((m) => m.toLowerCase().includes(cleanHandle))) return true;

      const author = getUserById(post.authorId);
      if (
        author &&
        (author.name.toLowerCase().includes(needle) ||
          author.handle.toLowerCase().includes(cleanHandle))
      ) {
        return true;
      }

      return false;
    });
  }, [posts, trimmedQuery, getUserById]);

  // Live case-insensitive user search (display name, @handle, bio)
  const matchingUsers = useMemo(() => {
    if (!trimmedQuery) return [];
    const needle = trimmedQuery.toLowerCase();
    const cleanHandle = needle.replace(/^[@#]/, '');

    return users.filter(
      (user) =>
        user.name.toLowerCase().includes(needle) ||
        user.handle.toLowerCase().includes(cleanHandle) ||
        user.bio.toLowerCase().includes(needle)
    );
  }, [users, trimmedQuery]);

  // Suggested accounts for Explore mode (exclude self, prioritize accounts not yet followed)
  const discoverUsers = useMemo(() => {
    const others = users.filter((u) => u.id !== currentUser?.id);
    const followingSet = new Set(currentUser?.following ?? []);
    return [...others].sort((a, b) => {
      const aFollowed = followingSet.has(a.id) ? 1 : 0;
      const bFollowed = followingSet.has(b.id) ? 1 : 0;
      return aFollowed - bFollowed;
    });
  }, [users, currentUser]);

  const handleOpenPost = (postId: string) => {
    Keyboard.dismiss();
    incrementViews(postId);
    navigation.navigate('PostThread', { postId });
  };

  const handleOpenAuthor = (handle: string) => {
    Keyboard.dismiss();
    navigation.navigate('UserProfile', { handle });
  };

  const handleSelectQuery = (newQuery: string, tab: SearchResultTab = 'posts') => {
    Keyboard.dismiss();
    setQuery(newQuery);
    setResultTab(tab);
  };

  const handleClearSearch = () => {
    setQuery('');
    Keyboard.dismiss();
  };

  const renderUserRow = (user: User) => {
    const isMe = currentUser?.id === user.id;
    const isFollowing = currentUser?.following.includes(user.id) ?? false;

    return (
      <TouchableOpacity
        key={user.id}
        style={styles.userRow}
        onPress={() => handleOpenAuthor(user.handle)}
        activeOpacity={0.75}
      >
        <AvatarBadge
          name={user.name}
          color={user.avatarColor}
          isAI={user.isAI}
          size={44}
        />

        <View style={styles.userInfo}>
          <View style={styles.nameRow}>
            <Text style={styles.userName} numberOfLines={1}>
              {user.name}
            </Text>
            {user.isAI && (
              <View style={styles.aiChip}>
                <Text style={styles.aiChipText}>AI</Text>
              </View>
            )}
          </View>
          <Text style={styles.userHandle}>@{user.handle}</Text>
          {user.bio ? (
            <Text style={styles.userBio} numberOfLines={2}>
              {user.bio}
            </Text>
          ) : null}
        </View>

        {!isMe && (
          <TouchableOpacity
            style={isFollowing ? styles.followingPill : styles.followPill}
            onPress={() => toggleFollow(user.id)}
            activeOpacity={0.8}
          >
            <Text
              style={
                isFollowing ? styles.followingPillText : styles.followPillText
              }
            >
              {isFollowing ? 'Following' : 'Follow'}
            </Text>
          </TouchableOpacity>
        )}
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Sticky Search Header (Kept outside FlatList so keyboard focus never drops) */}
      <View style={styles.searchHeader}>
        <View style={styles.searchInputWrap}>
          <Ionicons name="search" size={18} color={COLORS.textSecondary} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search X (users, posts, #hashtags)"
            placeholderTextColor={COLORS.textSecondary}
            value={query}
            onChangeText={setQuery}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
          />
          {isSearching && (
            <TouchableOpacity
              onPress={handleClearSearch}
              hitSlop={10}
              accessibilityLabel="Clear search"
            >
              <Ionicons name="close-circle" size={18} color={COLORS.textSecondary} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {isSearching ? (
        /* ---------------- ACTIVE SEARCH RESULTS MODE ---------------- */
        <View style={styles.flex}>
          {/* Result Type Tabs: Posts | People */}
          <View style={styles.tabsRow}>
            <TouchableOpacity
              style={styles.tabBtn}
              onPress={() => setResultTab('posts')}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.tabLabel,
                  resultTab === 'posts' && styles.tabLabelActive,
                ]}
              >
                Posts ({matchingPosts.length})
              </Text>
              {resultTab === 'posts' && <View style={styles.tabIndicator} />}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.tabBtn}
              onPress={() => setResultTab('people')}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.tabLabel,
                  resultTab === 'people' && styles.tabLabelActive,
                ]}
              >
                People ({matchingUsers.length})
              </Text>
              {resultTab === 'people' && <View style={styles.tabIndicator} />}
            </TouchableOpacity>
          </View>

          {resultTab === 'posts' ? (
            <FlatList
              data={matchingPosts}
              keyExtractor={(item) => item.id}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item }) => (
                <PostCard
                  post={item}
                  onPressPost={handleOpenPost}
                  onPressAuthor={handleOpenAuthor}
                  onPressHashtag={(tag) => handleSelectQuery(tag, 'posts')}
                />
              )}
              ListEmptyComponent={
                <View style={styles.emptyState}>
                  <Ionicons
                    name="search-outline"
                    size={36}
                    color={COLORS.textSecondary}
                  />
                  <Text style={styles.emptyTitle}>
                    No posts found for "{trimmedQuery}"
                  </Text>
                  <Text style={styles.emptySubtitle}>
                    Try another keyword, #hashtag, or switch to the People tab.
                  </Text>
                </View>
              }
              contentContainerStyle={styles.listContent}
            />
          ) : (
            <FlatList
              data={matchingUsers}
              keyExtractor={(item) => item.id}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item }) => renderUserRow(item)}
              ListEmptyComponent={
                <View style={styles.emptyState}>
                  <Ionicons
                    name="people-outline"
                    size={36}
                    color={COLORS.textSecondary}
                  />
                  <Text style={styles.emptyTitle}>
                    No people found for "{trimmedQuery}"
                  </Text>
                  <Text style={styles.emptySubtitle}>
                    Try searching for @grok, @gemini, @groq, or a username.
                  </Text>
                </View>
              }
              contentContainerStyle={styles.listContent}
            />
          )}
        </View>
      ) : (
        /* ---------------- EXPLORE DISCOVERY MODE ---------------- */
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.exploreContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* Section 1: Today's News */}
          <View style={styles.sectionBlock}>
            <Text style={styles.sectionTitle}>Today's News</Text>
            {news.map((item) => (
              <TouchableOpacity
                key={item.id}
                style={styles.newsRow}
                onPress={() => handleSelectQuery(getNewsSearchTerm(item), 'posts')}
                activeOpacity={0.7}
              >
                <Text style={styles.metaText}>
                  {item.category} · {item.timeAgo}
                </Text>
                <Text style={styles.newsHeadline}>{item.title}</Text>
                <Text style={styles.metaText}>{item.postCount}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Section 2: Trending Hashtags */}
          <View style={styles.sectionBlock}>
            <Text style={styles.sectionTitle}>Trending</Text>
            {trends.map((trend, index) => (
              <TouchableOpacity
                key={trend.id}
                style={styles.trendRow}
                onPress={() => handleSelectQuery(trend.hashtag, 'posts')}
                activeOpacity={0.7}
              >
                <View style={styles.flex}>
                  <Text style={styles.metaText}>
                    {index + 1} · {trend.category}
                  </Text>
                  <Text style={styles.trendHashtag}>{trend.hashtag}</Text>
                  <Text style={styles.metaText}>
                    {trend.postCount.toLocaleString()} posts
                  </Text>
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color={COLORS.textSecondary}
                />
              </TouchableOpacity>
            ))}
          </View>

          {/* Section 3: Discover Accounts (Humans + AI) */}
          <View style={styles.sectionBlock}>
            <Text style={styles.sectionTitle}>Who to follow</Text>
            {discoverUsers.slice(0, 5).map((user) => renderUserRow(user))}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  flex: {
    flex: 1,
  },
  searchHeader: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    backgroundColor: COLORS.background,
  },
  searchInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.surfaceSubtle,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.pill,
    paddingHorizontal: SPACING.md,
    height: 42,
  },
  searchInput: {
    flex: 1,
    fontSize: FONT_SIZES.sm,
    color: COLORS.textPrimary,
    paddingVertical: 0, // Keeps Android text vertically centered inside the pill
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
    width: 64,
    height: 3,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.accent,
  },
  listContent: {
    paddingBottom: SPACING.xl,
  },
  exploreContent: {
    paddingBottom: SPACING.xl,
  },
  sectionBlock: {
    borderBottomWidth: 6,
    borderBottomColor: COLORS.surfaceSubtle,
  },
  sectionTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '800',
    color: COLORS.textPrimary,
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.lg,
    paddingBottom: SPACING.sm,
  },
  newsRow: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    gap: 4,
  },
  newsHeadline: {
    fontSize: FONT_SIZES.md,
    fontWeight: '700',
    lineHeight: 20,
    color: COLORS.textPrimary,
  },
  trendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  trendHashtag: {
    fontSize: FONT_SIZES.md,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginVertical: 2,
  },
  metaText: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.md,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  userInfo: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  userName: {
    fontSize: FONT_SIZES.md,
    fontWeight: '700',
    color: COLORS.textPrimary,
    flexShrink: 1,
  },
  aiChip: {
    backgroundColor: COLORS.accentLight,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: RADIUS.sm,
  },
  aiChipText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.accent,
  },
  userHandle: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
  },
  userBio: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textPrimary,
    marginTop: 4,
    lineHeight: 17,
  },
  followPill: {
    backgroundColor: COLORS.textPrimary,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: RADIUS.pill,
    marginTop: 4,
  },
  followingPill: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: RADIUS.pill,
    marginTop: 4,
  },
  followPillText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '700',
    color: COLORS.white,
  },
  followingPillText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  emptyState: {
    paddingHorizontal: SPACING.xl,
    paddingVertical: 56,
    alignItems: 'center',
    gap: SPACING.xs,
  },
  emptyTitle: {
    fontSize: FONT_SIZES.md,
    fontWeight: '700',
    color: COLORS.textPrimary,
    textAlign: 'center',
    marginTop: SPACING.xs,
  },
  emptySubtitle: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
});