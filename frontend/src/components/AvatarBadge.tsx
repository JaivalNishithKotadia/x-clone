import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../theme/theme';
import { getInitials } from '../utils/helpers';

interface AvatarBadgeProps {
  name: string;
  color: string;
  size?: number;
  isAI?: boolean;
}

export function AvatarBadge({
  name,
  color,
  size = 42,
  isAI = false,
}: AvatarBadgeProps) {
  const fontSize = Math.max(12, Math.round(size * 0.38));

  return (
    <View
      style={[
        styles.circle,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color || COLORS.accent,
        },
      ]}
    >
      {isAI ? (
        <Ionicons name="sparkles" size={Math.round(size * 0.48)} color={COLORS.white} />
      ) : (
        <Text style={[styles.initials, { fontSize }]}>{getInitials(name)}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    color: COLORS.white,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
});