import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '../context/AppContext';
import { AvatarBadge } from './AvatarBadge';
import { COLORS, FONT_SIZES, RADIUS, SPACING } from '../theme/theme';

interface EditProfileModalProps {
  visible: boolean;
  onClose: () => void;
}

const MAX_NAME = 50;
const MAX_BIO = 160;

export function EditProfileModal({ visible, onClose }: EditProfileModalProps) {
  const { currentUser, updateProfile } = useApp();
  const [submitting, setSubmitting] = useState(false);
  const [name, setName] = useState(currentUser?.name ?? '');
  const [bio, setBio] = useState(currentUser?.bio ?? '');
  const [error, setError] = useState<string | null>(null);

  // Sync fresh saved values every time the modal opens
  useEffect(() => {
    if (visible && currentUser) {
      setName(currentUser.name);
      setBio(currentUser.bio);
      setError(null);
    }
  }, [visible, currentUser]);

  const canSave = name.trim().length > 0;

  const handleSave = async () => {
  if (submitting) return;
  setError(null);
  setSubmitting(true);
  const result = await updateProfile(name, bio);
  setSubmitting(false);
  if (!result.ok) {
    setError(result.error ?? 'Could not update profile.');
    return;
  }
  onClose();
};

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.safeArea}>
        {/* Top Modal Header */}
        <View style={styles.topBar}>
          <TouchableOpacity onPress={onClose} hitSlop={10}>
            <Text style={styles.cancelText}>Cancel</Text>
          </TouchableOpacity>

          <Text style={styles.headerTitle}>Edit profile</Text>

          <TouchableOpacity
            style={[styles.saveBtn, !canSave && styles.saveBtnDisabled]}
            onPress={handleSave}
           disabled={!canSave || submitting}
            activeOpacity={0.85}
            
          >
            <Text style={styles.saveBtnText}>{submitting ? 'Saving...' : 'Save'}</Text>
          </TouchableOpacity>
        </View>

        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
          >
            {/* Live Avatar & Handle Preview */}
            <View style={styles.previewCard}>
              <AvatarBadge
                name={name || currentUser?.name || 'U'}
                color={currentUser?.avatarColor ?? COLORS.accent}
                size={64}
              />
              <View style={styles.flex}>
                <Text style={styles.previewName} numberOfLines={1}>
                  {name.trim() || 'Display Name'}
                </Text>
                <Text style={styles.previewHandle}>@{currentUser?.handle}</Text>
              </View>
            </View>

            {error && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            {/* Display Name Field */}
            <View style={styles.fieldGroup}>
              <View style={styles.labelRow}>
                <Text style={styles.label}>Name</Text>
                <Text style={styles.counter}>
                  {name.length}/{MAX_NAME}
                </Text>
              </View>
              <TextInput
                style={styles.input}
                placeholder="Your display name"
                placeholderTextColor={COLORS.textSecondary}
                value={name}
                onChangeText={(val) => {
                  setName(val);
                  if (error) setError(null);
                }}
                maxLength={MAX_NAME}
              />
            </View>

            {/* Bio Field */}
            <View style={styles.fieldGroup}>
              <View style={styles.labelRow}>
                <Text style={styles.label}>Bio</Text>
                <Text style={styles.counter}>
                  {bio.length}/{MAX_BIO}
                </Text>
              </View>
              <TextInput
                style={[styles.input, styles.bioInput]}
                placeholder="Tell people about yourself..."
                placeholderTextColor={COLORS.textSecondary}
                value={bio}
                onChangeText={setBio}
                multiline
                maxLength={MAX_BIO}
                textAlignVertical="top"
              />
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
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
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  cancelText: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textPrimary,
  },
  headerTitle: {
    fontSize: FONT_SIZES.md,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  saveBtn: {
    backgroundColor: COLORS.textPrimary,
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: RADIUS.pill,
  },
  saveBtnDisabled: {
    opacity: 0.4,
  },
  saveBtnText: {
    color: COLORS.white,
    fontSize: FONT_SIZES.sm,
    fontWeight: '700',
  },
  content: {
    padding: SPACING.xl,
  },
  previewCard: {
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
  errorBox: {
    backgroundColor: '#FFF0F1',
    borderRadius: RADIUS.sm,
    padding: SPACING.sm,
    marginBottom: SPACING.md,
  },
  errorText: {
    color: COLORS.danger,
    fontSize: FONT_SIZES.xs,
  },
  fieldGroup: {
    marginBottom: SPACING.lg,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  label: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  counter: {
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
  bioInput: {
    minHeight: 100,
  },
});