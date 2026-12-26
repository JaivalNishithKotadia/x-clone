import React, { useState } from 'react';
import {
  Alert,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useApp } from '../context/AppContext';
import { PostCard } from '../components/PostCard';
import { EditProfileModal } from '../components/EditProfileModal';
import { COLORS, FONT_SIZES, RADIUS, SPACING } from '../theme/theme';

type ProfileTab = 'posts' | 'replies' | 'likes';

export function ProfileScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const {
    currentUser,
    posts,
    getUserById,
    getUserByHandle,
    toggleFollow,
    logout,
  } = useApp();

  const [activeTab, setActiveTab] = useState<ProfileTab>('posts');
  const [editModalVisible, setEditModalVisible] = useState(false);

  const paramUserId = route.params?.userId;
  const paramHandle = route.params?.handle;
  const isTabScreen = !paramUserId && !paramHandle;

  const profileUser = paramUserId
    ? getUserById(paramUserId)
    : paramHandle
    ? getUserByHandle(paramHandle)
    : currentUser;

  if (!profileUser) {
    return (
      <SafeAreaView style={styles.emptyWrap}>
        <Text style={styles.emptyTitle}>User not found</Text>
      </SafeAreaView>
    );
  }

  const isOwnProfile = currentUser?.id === profileUser.id;
  const isFollowing = currentUser
    ? currentUser.following.includes(profileUser.id)
    : false;

  const filteredPosts = posts
    .filter((p) => {
      if (activeTab === 'posts') {
        return p.authorId === profileUser.id && p.parentPostId === null;
      }
      if (activeTab === 'replies') {
        return p.authorId === profileUser.id && p.parentPostId !== null;
      }
      return p.repostOf === null && p.likes.includes(profileUser.id);
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const joinedDate = new Date(profileUser.createdAt).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const handleLogout = () => {
    Alert.alert('Log out', 'Do you want to log out of your account?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log out', style: 'destructive', onPress: () => logout() },
    ]);
  };

  const renderHeader = () => (
    <View>
      <View style={[styles.banner, { backgroundColor: profileUser.avatarColor + '22' }]} />

      <View style={styles.profileInfo}>
        <View style={styles.avatarRow}>
          <View style={[styles.avatar, { backgroundColor: profileUser.avatarColor }]}>
            {profileUser.isAI ? (
              <Ionicons name="sparkles" size={30} color={COLORS.white} />
            ) : (
              <Text style={styles.avatarLetter}>
                {profileUser.name.charAt(0).toUpperCase()}
              </Text>
            )}
          </View>

          <View style={styles.headerButtons}>
            {isOwnProfile ? (
              <>
                <TouchableOpacity
                  style={styles.iconBtn}
                  onPress={() => navigation.navigate('Bookmarks')}
                >
                  <Ionicons name="bookmark-outline" size={18} color={COLORS.textPrimary} />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.outlineBtn}
                  onPress={() => setEditModalVisible(true)}
                >
                  <Text style={styles.outlineBtnText}>Edit profile</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.iconBtn} onPress={handleLogout}>
                  <Ionicons name="log-out-outline" size={18} color={COLORS.danger} />
                </TouchableOpacity>
              </>
            ) : (
              <TouchableOpacity
                style={isFollowing ? styles.outlineBtn : styles.followBtn}
                onPress={() => toggleFollow(profileUser.id)}
              >
                <Text style={isFollowing ? styles.outlineBtnText : styles.followBtnText}>
                  {isFollowing ? 'Following' : 'Follow'}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        <View style={styles.nameRow}>
          <Text style={styles.name}>{profileUser.name}</Text>
          {profileUser.isAI && (
            <View style={styles.aiBadge}>
              <Text style={styles.aiBadgeText}>AI</Text>
            </View>
          )}
        </View>

        <Text style={styles.handle}>@{profileUser.handle}</Text>

        {profileUser.bio ? <Text style={styles.bio}>{profileUser.bio}</Text> : null}

        <View style={styles.joinedRow}>
          <Ionicons name="calendar-outline" size={14} color={COLORS.textSecondary} />
          <Text style={styles.joinedText}>Joined {joinedDate}</Text>
        </View>

        <View style={styles.statsRow}>
          <Text style={styles.statText}>
            <Text style={styles.statNumber}>{profileUser.following.length}</Text> Following
          </Text>
          <Text style={styles.statText}>
            <Text style={styles.statNumber}>{profileUser.followers.length}</Text> Followers
          </Text>
        </View>
      </View>

      <View style={styles.tabsRow}>
        {(['posts', 'replies', 'likes'] as ProfileTab[]).map((tab) => {
          const isActive = activeTab === tab;
          const label = tab.charAt(0).toUpperCase() + tab.slice(1);
          return (
            <TouchableOpacity
              key={tab}
              style={styles.tabBtn}
              onPress={() => setActiveTab(tab)}
            >
              <Text style={[styles.tabText, isActive && styles.tabTextActive]}>
                {label}
              </Text>
              {isActive && <View style={styles.tabIndicator} />}
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );

  return (
    <SafeAreaView
      style={styles.container}
      edges={isTabScreen ? ['top'] : ['bottom']}
    >
      <FlatList
        data={filteredPosts}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <PostCard post={item} />}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={
          <View style={styles.emptyWrap}>
            <Text style={styles.emptyTitle}>Nothing here yet</Text>
            <Text style={styles.emptySubtitle}>
              {activeTab === 'posts'
                ? 'Posts will show up here.'
                : activeTab === 'replies'
                ? 'Replies will show up here.'
                : 'Liked posts will show up here.'}
            </Text>
          </View>
        }
      />

      {isOwnProfile && (
        <EditProfileModal
          visible={editModalVisible}
          onClose={() => setEditModalVisible(false)}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  banner: {
    height: 110,
  },
  profileInfo: {
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.md,
  },
  avatarRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginTop: -34,
    marginBottom: SPACING.sm,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 4,
    borderColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLetter: {
    color: COLORS.white,
    fontSize: 28,
    fontWeight: '700',
  },
  headerButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outlineBtn: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  outlineBtnText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  followBtn: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.textPrimary,
  },
  followBtnText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '700',
    color: COLORS.white,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  name: {
    fontSize: FONT_SIZES.xl,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  aiBadge: {
    backgroundColor: COLORS.textPrimary,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  aiBadgeText: {
    color: COLORS.white,
    fontSize: 10,
    fontWeight: '700',
  },
  handle: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  bio: {
    fontSize: FONT_SIZES.md,
    lineHeight: 20,
    color: COLORS.textPrimary,
    marginTop: SPACING.sm,
  },
  joinedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: SPACING.sm,
  },
  joinedText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
  },
  statsRow: {
    flexDirection: 'row',
    gap: SPACING.lg,
    marginTop: SPACING.sm,
  },
  statText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
  },
  statNumber: {
    fontWeight: '700',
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
  tabText: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  tabTextActive: {
    color: COLORS.textPrimary,
    fontWeight: '700',
  },
  tabIndicator: {
    position: 'absolute',
    bottom: 0,
    width: 54,
    height: 3,
    borderRadius: 2,
    backgroundColor: COLORS.accent,
  },
  emptyWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    paddingHorizontal: SPACING.xl,
  },
  emptyTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  emptySubtitle: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
});