import React from 'react';
import { StyleSheet, Text, TextStyle } from 'react-native';
import { COLORS, FONT_SIZES } from '../theme/theme';

interface RichTextProps {
  text: string;
  style?: TextStyle;
  onPressMention?: (handle: string) => void;
  onPressHashtag?: (hashtag: string) => void;
}

// Capturing group keeps #hashtags and @mentions in the split output array
const TOKEN_REGEX = /(#[a-zA-Z0-9_]+|@[a-zA-Z0-9_]+)/g;

export function RichText({
  text,
  style,
  onPressMention,
  onPressHashtag,
}: RichTextProps) {
  const parts = text.split(TOKEN_REGEX);

  return (
    <Text style={[styles.baseText, style]}>
      {parts.map((part, index) => {
        if (part.startsWith('@') && part.length > 1) {
          const handle = part.slice(1);
          return (
            <Text
              key={index}
              style={styles.accentToken}
              onPress={onPressMention ? () => onPressMention(handle) : undefined}
            >
              {part}
            </Text>
          );
        }

        if (part.startsWith('#') && part.length > 1) {
          return (
            <Text
              key={index}
              style={styles.accentToken}
              onPress={onPressHashtag ? () => onPressHashtag(part) : undefined}
            >
              {part}
            </Text>
          );
        }

        return <Text key={index}>{part}</Text>;
      })}
    </Text>
  );
}

const styles = StyleSheet.create({
  baseText: {
    fontSize: FONT_SIZES.md,
    lineHeight: 21,
    color: COLORS.textPrimary,
  },
  accentToken: {
    color: COLORS.accent,
    fontWeight: '500',
  },
});