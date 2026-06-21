import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import Colors from '@/constants/colors';

interface GlassCardProps {
  children: React.ReactNode;
  style?: ViewStyle;
  intensity?: number;
  noPadding?: boolean;
}

// Tatami card: a warm espresso squircle (surface-2), 1px bone hairline, a soft
// warm shadow, and a faint lighter top edge so it feels sculpted. No blur — the
// design system reserves blur for the floating nav only.
export default function GlassCard({ children, style, noPadding }: GlassCardProps) {
  return (
    <View style={[styles.container, noPadding ? {} : styles.padding, style]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 18,
    backgroundColor: Colors.dark.surface,
    borderWidth: 1,
    borderColor: Colors.dark.cardBorder,
    borderTopColor: 'rgba(255,247,230,0.10)', // sculpted top highlight
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.45,
    shadowRadius: 18,
    elevation: 4,
  },
  padding: {
    padding: 16,
  },
});
