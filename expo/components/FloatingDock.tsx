import React, { useRef, useEffect } from 'react';
import { View, TouchableOpacity, StyleSheet, Animated, Platform } from 'react-native';
import { BlurView } from 'expo-blur';
import { Home, Dumbbell, BookOpen, Bot, User, Network } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import Colors from '@/constants/colors';
import { useLanguage } from '@/context/LanguageContext';

interface FloatingDockProps {
  activeTab: string;
  onTabPress: (tab: string) => void;
}

export default function FloatingDock({ activeTab, onTabPress }: FloatingDockProps) {
  const { t } = useLanguage();
  
  const tabs = [
    { key: 'index', icon: Home, label: t.tabs.dashboard },
    { key: 'training', icon: Dumbbell, label: t.tabs.training },
    { key: 'vault', icon: BookOpen, label: t.tabs.vault },
    { key: 'mindmap', icon: Network, label: t.tabs.strategy },
    { key: 'coach', icon: Bot, label: t.tabs.coach },
    { key: 'profile', icon: User, label: t.tabs.profile },
  ];

  const scaleAnims = useRef(tabs.map(() => new Animated.Value(1))).current;
  const glowAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(glowAnim, {
          toValue: 1,
          duration: 2000,
          useNativeDriver: false,
        }),
        Animated.timing(glowAnim, {
          toValue: 0,
          duration: 2000,
          useNativeDriver: false,
        }),
      ])
    ).start();
  }, [glowAnim]);

  const handlePress = (tab: string, index: number) => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }

    Animated.sequence([
      Animated.timing(scaleAnims[index], {
        toValue: 0.85,
        duration: 80,
        useNativeDriver: true,
      }),
      Animated.timing(scaleAnims[index], {
        toValue: 1,
        duration: 80,
        useNativeDriver: true,
      }),
    ]).start();

    onTabPress(tab);
  };

  const glowOpacity = glowAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.3, 0.6],
  });

  const DockContainer = Platform.OS === 'web' ? View : BlurView;
  const containerProps =
    Platform.OS === 'web' ? { style: [styles.dock, styles.webDock] } : { intensity: 40, tint: 'dark' as const, style: styles.dock };

  return (
    <View style={styles.container}>
      <Animated.View style={[styles.glowEffect, { opacity: glowOpacity }]} />
      <DockContainer {...containerProps}>
        <View style={styles.dockInner}>
          {tabs.map((tab, index) => {
            const isActive = activeTab === tab.key || (activeTab === '(home)' && tab.key === 'index');
            const Icon = tab.icon;

            return (
              <TouchableOpacity
                key={tab.key}
                onPress={() => handlePress(tab.key, index)}
                activeOpacity={0.7}
                style={styles.tabButton}
              >
                <Animated.View
                  style={[
                    styles.iconContainer,
                    isActive && styles.activeIconContainer,
                    { transform: [{ scale: scaleAnims[index] }] },
                  ]}
                >
                  <Icon
                    size={22}
                    color={isActive ? Colors.dark.accent : Colors.dark.textMuted}
                    strokeWidth={isActive ? 2.5 : 2}
                  />
                  {isActive && <View style={styles.activeDot} />}
                </Animated.View>
              </TouchableOpacity>
            );
          })}
        </View>
      </DockContainer>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 24,
    left: 20,
    right: 20,
    alignItems: 'center',
  },
  glowEffect: {
    position: 'absolute',
    bottom: 0,
    left: 20,
    right: 20,
    height: 70,
    borderRadius: 35,
    backgroundColor: Colors.dark.accent,
    shadowColor: Colors.dark.accent,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 30,
  },
  dock: {
    borderRadius: 35,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  webDock: {
    backgroundColor: 'rgba(22, 22, 26, 0.9)',
  },
  dockInner: {
    flexDirection: 'row',
    paddingHorizontal: 8,
    paddingVertical: 12,
    gap: 4,
  },
  tabButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  iconContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  activeIconContainer: {
    backgroundColor: 'rgba(0, 212, 255, 0.15)',
  },
  activeDot: {
    position: 'absolute',
    bottom: 2,
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.dark.accent,
  },
});
