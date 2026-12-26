import React, { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../context/AppContext';
import { AvatarBadge } from '../components/AvatarBadge';
import { COLORS, FONT_SIZES, RADIUS, SPACING } from '../theme/theme';

export function OnboardingScreen() {
  const { currentUser, users, completeOnboarding, logout } = useApp();

  const [step, setStep] = useState<1 | 2>(1);
  const [submitting, setSubmitting] = useState(false);
  const [name, setName] = useState('');
  const [handle, setHandle] = useState(currentUser?.username ?? '');
  const [bio, setBio] = useState('');
  // Pre-select @grok by default so new users can explore AI threads right away (still toggleable)
  const [selectedFollowIds, setSelectedFollowIds] = useState<string[]>(['ai_grok']);
  const [error, setError] = useState<string | null>(null);

  // Suggest all other accounts (AI + seeded human accounts)
  const suggestedUsers = useMemo(
    () => users.filter((u) => u.id !== currentUser?.id),
    [users, currentUser]
  );

  const handleNextStep = () => {
    setError(null);
    const cleanName = name.trim();
    const cleanHandle = handle.trim().toLowerCase().replace(/^@/, '');

    if (!cleanName) {
      setError('Please enter a display name.');
      return;
    }
    if (!/^[a-z0-9_]{3,20}$/.test(cleanHandle)) {
      setError('Handle must be 3–20 characters using only letters, numbers, and underscores.');
      return;
    }

    const taken = users.some(
      (u) => u.id !== currentUser?.id && u.handle.toLowerCase() === cleanHandle
    );
    if (taken) {
      setError(`@${cleanHandle} is already taken. Try another handle.`);
      return;
    }

    setHandle(cleanHandle);
    setStep(2);
  };

  const toggleSelectAccount = (userId: string) => {
    setSelectedFollowIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const handleFinish = async () => {
  if (submitting) return;
  setError(null);
  setSubmitting(true);
  const result = await completeOnboarding(name, handle, bio, selectedFollowIds);
  setSubmitting(false);
  if (!result.ok) {
    setError(result.error ?? 'Could not complete onboarding.');
    setStep(1);
  }
};
  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Top Wizard Header */}
      <View style={styles.topBar}>
        {step === 2 ? (
          <TouchableOpacity onPress={() => setStep(1)} hitSlop={10}>
            <Ionicons name="arrow-back" size={22} color={COLORS.textPrimary} />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity onPress={logout} hitSlop={10}>
            <Text style={styles.cancelText}>Sign out</Text>
          </TouchableOpacity>
        )}

        <Text style={styles.stepIndicator}>Step {step} of 2</Text>
        <View style={{ width: 52 }} />
      </View>

      {/* Progress Bar */}
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: step === 1 ? '50%' : '100%' }]} />
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {step === 1 ? (
          /* ---------------- STEP 1: PROFILE DETAILS ---------------- */
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={styles.heading}>Set up your profile</Text>
            <Text style={styles.subheading}>
              Choose how people see you on X. Your @handle must be unique.
            </Text>

            {error && (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle-outline" size={18} color={COLORS.danger} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            {/* Live Avatar Preview */}
            <View style={styles.avatarPreviewRow}>
              <AvatarBadge
                name={name || currentUser?.username || 'X'}
                color={currentUser?.avatarColor ?? COLORS.accent}
                size={64}
              />
              <View style={styles.flex}>
                <Text style={styles.previewName}>{name.trim() || 'Your Name'}</Text>
                <Text style={styles.previewHandle}>
                  @{handle.trim().replace(/^@/, '') || 'your_handle'}
                </Text>
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Display Name *</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Rohan Sharma"
                placeholderTextColor={COLORS.textSecondary}
                value={name}
                onChangeText={(text) => {
                  setName(text);
                  if (error) setError(null);
                }}
                maxLength={50}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Unique @handle *</Text>
              <View style={styles.handleInputRow}>
                <Text style={styles.atPrefix}>@</Text>
                <TextInput
                  style={styles.handleInput}
                  placeholder="your_handle"
                  placeholderTextColor={COLORS.textSecondary}
                  value={handle}
                  onChangeText={(text) => {
                    setHandle(text.replace(/^@/, ''));
                    if (error) setError(null);
                  }}
                  autoCapitalize="none"
                  autoCorrect={false}
                  maxLength={20}
                />
              </View>
            </View>

            <View style={styles.inputGroup}>
              <View style={styles.bioLabelRow}>
                <Text style={styles.label}>Bio</Text>
                <Text style={styles.charCount}>{bio.length}/160</Text>
              </View>
              <TextInput
                style={[styles.input, styles.bioInput]}
                placeholder="Tell people what you build, study, or follow..."
                placeholderTextColor={COLORS.textSecondary}
                value={bio}
                onChangeText={setBio}
                multiline
                maxLength={160}
                textAlignVertical="top"
              />
            </View>

            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={handleNextStep}
              activeOpacity={0.85}
            >
              <Text style={styles.primaryBtnText}>Next: Choose accounts to follow</Text>
            </TouchableOpacity>
          </ScrollView>
        ) : (
          /* ---------------- STEP 2: WHO TO FOLLOW ---------------- */
          <View style={styles.flex}>
            <ScrollView contentContainerStyle={styles.scrollContent}>
              <Text style={styles.heading}>Who to follow</Text>
              <Text style={styles.subheading}>
                Follow accounts to populate your Following feed. You can also tag AI handles like @grok anytime.
              </Text>

              {suggestedUsers.map((account) => {
                const isSelected = selectedFollowIds.includes(account.id);
                return (
                  <View key={account.id} style={styles.accountRow}>
                    <AvatarBadge
                      name={account.name}
                      color={account.avatarColor}
                      isAI={account.isAI}
                      size={44}
                    />
                    <View style={styles.accountInfo}>
                      <View style={styles.nameLine}>
                        <Text style={styles.accountName} numberOfLines={1}>
                          {account.name}
                        </Text>
                        {account.isAI && (
                          <View style={styles.aiChip}>
                            <Text style={styles.aiChipText}>AI</Text>
                          </View>
                        )}
                      </View>
                      <Text style={styles.accountHandle}>@{account.handle}</Text>
                      {account.bio ? (
                        <Text style={styles.accountBio} numberOfLines={2}>
                          {account.bio}
                        </Text>
                      ) : null}
                    </View>

                    <TouchableOpacity
                      style={[
                        styles.followPill,
                        isSelected && styles.followingPill,
                      ]}
                      onPress={() => toggleSelectAccount(account.id)}
                      activeOpacity={0.8}
                    >
                      <Text
                        style={[
                          styles.followPillText,
                          isSelected && styles.followingPillText,
                        ]}
                      >
                        {isSelected ? 'Following' : 'Follow'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                );
              })}
            </ScrollView>

            {/* Sticky Bottom Finish Button */}
            <View style={styles.bottomBar}>
              <TouchableOpacity
                style={styles.accentBtn}
                onPress={handleFinish}
                activeOpacity={0.85}
                disabled={submitting}
              >
                <Text style={styles.primaryBtnText}>
                 {submitting ? 'Saving...' : 'Finish (${selectedFollowIds.length} following)'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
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
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
  },
  cancelText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  stepIndicator: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  progressTrack: {
    height: 3,
    backgroundColor: COLORS.border,
    width: '100%',
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.accent,
  },
  scrollContent: {
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.lg,
  },
  heading: {
    fontSize: FONT_SIZES.xxl,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },
  subheading: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    marginBottom: SPACING.xl,
    lineHeight: 20,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: '#FFF0F1',
    borderWidth: 1,
    borderColor: '#FFD6DA',
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    marginBottom: SPACING.lg,
  },
  errorText: {
    flex: 1,
    fontSize: FONT_SIZES.sm,
    color: COLORS.danger,
  },
  avatarPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    padding: SPACING.md,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceSubtle,
    marginBottom: SPACING.xl,
  },
  previewName: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  previewHandle: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
  },
  inputGroup: {
    marginBottom: SPACING.lg,
  },
  label: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 6,
  },
  bioLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  charCount: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: 12,
    fontSize: FONT_SIZES.md,
    color: COLORS.textPrimary,
  },
  handleInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
  },
  atPrefix: {
    fontSize: FONT_SIZES.md,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginRight: 2,
  },
  handleInput: {
    flex: 1,
    paddingVertical: 12,
    fontSize: FONT_SIZES.md,
    color: COLORS.textPrimary,
  },
  bioInput: {
    minHeight: 88,
  },
  primaryBtn: {
    backgroundColor: COLORS.textPrimary,
    borderRadius: RADIUS.pill,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: SPACING.sm,
  },
  accentBtn: {
    backgroundColor: COLORS.accent,
    borderRadius: RADIUS.pill,
    paddingVertical: 14,
    alignItems: 'center',
  },
  primaryBtnText: {
    color: COLORS.white,
    fontSize: FONT_SIZES.md,
    fontWeight: '700',
  },
  accountRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.md,
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  accountInfo: {
    flex: 1,
  },
  nameLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  accountName: {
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
  accountHandle: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
  },
  accountBio: {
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
  },
  followPillText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '700',
    color: COLORS.white,
  },
  followingPillText: {
    color: COLORS.textPrimary,
  },
  bottomBar: {
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: COLORS.background,
  },
});