import React from 'react';
import { View, StyleSheet, ViewStyle, Platform } from 'react-native';
import { BlurView } from 'expo-blur';
import Colors from '@/constants/colors';

interface GlassCardProps {
  children: React.ReactNode;
  style?: ViewStyle;
  intensity?: number;
  noPadding?: boolean;
}

export default function GlassCard({ children, style, intensity = 20, noPadding }: GlassCardProps) {
  if (Platform.OS === 'web') {
    return (
      <View style={[styles.container, styles.webGlass, noPadding ? {} : styles.padding, style]}>
        {children}
      </View>
    );
  }

  return (
    <View style={[styles.container, style]}>
      <BlurView intensity={intensity} tint="dark" style={StyleSheet.absoluteFill} />
      <View style={[styles.overlay, noPadding ? {} : styles.padding]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.dark.cardBorder,
  },
  overlay: {
    backgroundColor: 'rgba(22, 22, 26, 0.75)',
  },
  webGlass: {
    backgroundColor: 'rgba(22, 22, 26, 0.85)',
    backdropFilter: 'blur(20px)',
  },
  padding: {
    padding: 16,
  },
});
