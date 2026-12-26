import React, { useState } from 'react';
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
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../context/AppContext';
import { AvatarBadge } from './AvatarBadge';
import { COLORS, FONT_SIZES, RADIUS, SPACING } from '../theme/theme';
import { ActivityIndicator, Alert } from 'react-native';

interface ComposePostModalProps {
  visible: boolean;
  onClose: () => void;
}

const MAX_CHARS = 280;
const AI_QUICK_TAGS = ['@grok', '@gemini', '@groq', '@openrouter'];
const AI_MENTION_REGEX = /(?:^|\s)@(grok|gemini|groq|openrouter)\b/i;

export function ComposePostModal({ visible, onClose }: ComposePostModalProps) {
  const { currentUser, createPost } = useApp();
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const mentionedAI = text.match(AI_MENTION_REGEX)?.[1]?.toLowerCase() ?? null;
  const trimmedLength = text.trim().length;
  const remaining = MAX_CHARS - text.length;
  const isOverLimit = remaining < 0;
  const canSubmit = trimmedLength > 0 && !isOverLimit;

  const handleClose = () => {
    setError(null);
    onClose();
  };

  const handleSubmit = async () => {
  if (!canSubmit || submitting) return;
  setSubmitting(true);
  const result = await createPost(text);
  setSubmitting(false);
  if (!result.ok) {
    setError(result.error ?? 'Could not publish post.');
    return;
  }
  setText('');
  setError(null);
  if (result.aiError) {
      Alert.alert(
        'Post published',
        `Your post was saved, but @${mentionedAI ?? 'AI'} could not reply: ${result.aiError}`
      );
    }
  onClose();
};
  // Convenience helper to append an AI handle (e.g., "@grok ") cleanly into the composer
  const insertMention = (tag: string) => {
    setText((prev) => {
      if (prev.length === 0) return `${tag} `;
      const needsSpace = !prev.endsWith(' ') && !prev.endsWith('\n');
      return `${prev}${needsSpace ? ' ' : ''}${tag} `;
    });
  };

  const counterColor = isOverLimit
    ? COLORS.danger
    : remaining <= 20
      ? '#FF7A00'
      : COLORS.textSecondary;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={handleClose}
    >
      <SafeAreaView style={styles.safeArea}>
        {/* Top Modal Action Bar */}
        <View style={styles.topBar}>
          <TouchableOpacity onPress={handleClose} hitSlop={10}>
            <Text style={styles.cancelText}>Cancel</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.postBtn, !canSubmit && styles.postBtnDisabled]}
            onPress={handleSubmit}
            disabled={!canSubmit || submitting}
            activeOpacity={0.85}
          >
            <Text style={styles.postBtnText}>{submitting && mentionedAI && (
            <View style={styles.aiStatusBanner}>
              <ActivityIndicator size="small" color={COLORS.accent} />
              <Text style={styles.aiStatusText}>
                Asking @{mentionedAI}... waiting for live model response
              </Text>
            </View>
          )}</Text>
          </TouchableOpacity>
        </View>

        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.bodyContainer}
            keyboardShouldPersistTaps="handled"
          >
            {error && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            <View style={styles.composerRow}>
              <AvatarBadge
                name={currentUser?.name ?? 'User'}
                color={currentUser?.avatarColor ?? COLORS.accent}
                size={42}
              />

              <TextInput
                style={styles.textInput}
                placeholder="What is happening?! Tag @grok, @gemini, @groq, or #hashtags..."
                placeholderTextColor={COLORS.textSecondary}
                value={text}
                onChangeText={(value) => {
                  setText(value);
                  if (error) setError(null);
                }}
                multiline
                autoFocus
                textAlignVertical="top"
              />
            </View>
          </ScrollView>

          {/* Bottom Toolbar: Quick AI Mention Chips + Live 280-Char Counter */}
          <View style={styles.bottomToolbar}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipsRow}
              keyboardShouldPersistTaps="handled"
            >
              <Ionicons
                name="sparkles-outline"
                size={16}
                color={COLORS.accent}
                style={{ marginRight: 2 }}
              />
              {AI_QUICK_TAGS.map((tag) => (
                <TouchableOpacity
                  key={tag}
                  style={styles.tagChip}
                  onPress={() => insertMention(tag)}
                  activeOpacity={0.75}
                >
                  <Text style={styles.tagChipText}>{tag}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <View style={styles.counterWrap}>
              <Text style={[styles.counterText, { color: counterColor }]}>
                {text.length}/{MAX_CHARS}
              </Text>
              {isOverLimit && (
                <Text style={styles.overLimitHint}>({remaining})</Text>
              )}
            </View>
          </View>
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
    fontWeight: '500',
  },
  postBtn: {
    backgroundColor: COLORS.accent,
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
  },
  postBtnDisabled: {
    opacity: 0.45,
  },
  postBtnText: {
    color: COLORS.white,
    fontSize: FONT_SIZES.sm,
    fontWeight: '700',
  },
  bodyContainer: {
    padding: SPACING.lg,
    flexGrow: 1,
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
  composerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.md,
  },
  aiStatusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    backgroundColor: COLORS.accentLight,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  aiStatusText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '600',
    color: COLORS.accent,
  },
  textInput: {
    flex: 1,
    fontSize: FONT_SIZES.lg,
    lineHeight: 24,
    color: COLORS.textPrimary,
    minHeight: 160,
    paddingTop: 4,
  },
  bottomToolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: COLORS.background,
    gap: SPACING.sm,
  },
  chipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tagChip: {
    backgroundColor: COLORS.accentLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
  },
  tagChipText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '600',
    color: COLORS.accent,
  },
  counterWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingLeft: SPACING.xs,
  },
  counterText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '700',
  },
  overLimitHint: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '700',
    color: COLORS.danger,
  },
});