import React, { useRef, useEffect, useState } from 'react';
import { View, TouchableOpacity, StyleSheet, Animated, Platform, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Home, Dumbbell, BookOpen, Bot, User, Network } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import Colors from '@/constants/colors';
import { useLanguage } from '@/context/LanguageContext';

interface FloatingDockProps {
  activeTab: string;
  onTabPress: (tab: string) => void;
}

const USE_NATIVE = Platform.OS !== 'web';

export default function FloatingDock({ activeTab, onTabPress }: FloatingDockProps) {
  const { t } = useLanguage();
  const insets = useSafeAreaInsets();
  // Sit clear ABOVE the Android system nav bar (3-button or gesture) instead of
  // being covered by it — bottom inset is that bar's height.
  const bottomOffset = Math.max(insets.bottom, 10) + 8;

  const tabs = [
    { key: 'index', icon: Home, label: t.tabs.dashboard },
    { key: 'training', icon: Dumbbell, label: t.tabs.training },
    { key: 'vault', icon: BookOpen, label: t.tabs.vault },
    { key: 'mindmap', icon: Network, label: t.tabs.strategy },
    { key: 'coach', icon: Bot, label: t.tabs.coach },
    { key: 'profile', icon: User, label: t.tabs.profile },
  ];

  const activeIndex = Math.max(
    0,
    tabs.findIndex((tab) => tab.key === activeTab || (activeTab === '(home)' && tab.key === 'index')),
  );

  const scaleAnims = useRef(tabs.map(() => new Animated.Value(1))).current;
  // per-icon "lift" — springs to 1 on the active tab, 0 otherwise, so the live
  // icon floats up a hair above its neighbours.
  const liftAnims = useRef(tabs.map((_, i) => new Animated.Value(i === activeIndex ? 1 : 0))).current;
  const glowAnim = useRef(new Animated.Value(0)).current;

  // The highlight pill physically slides to the selected tab instead of the
  // active background snapping on/off — measured layouts keep it exact across
  // languages/label widths.
  const layouts = useRef<{ x: number; width: number }[]>([]).current;
  const indX = useRef(new Animated.Value(0)).current;
  const indW = useRef(new Animated.Value(0)).current;
  const [placed, setPlaced] = useState(false);

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(glowAnim, { toValue: 1, duration: 2000, useNativeDriver: false }),
        Animated.timing(glowAnim, { toValue: 0, duration: 2000, useNativeDriver: false }),
      ]),
    ).start();
  }, [glowAnim]);

  useEffect(() => {
    const l = layouts[activeIndex];
    if (l) {
      Animated.parallel([
        Animated.spring(indX, { toValue: l.x, friction: 9, tension: 90, useNativeDriver: false }),
        Animated.spring(indW, { toValue: l.width, friction: 9, tension: 90, useNativeDriver: false }),
      ]).start();
    }
    liftAnims.forEach((v, i) => {
      Animated.spring(v, { toValue: i === activeIndex ? 1 : 0, friction: 6, tension: 120, useNativeDriver: USE_NATIVE }).start();
    });
  }, [activeIndex, placed, indX, indW, liftAnims, layouts]);

  const onTabLayout = (index: number) => (e: LayoutChangeEvent) => {
    const { x, width } = e.nativeEvent.layout;
    layouts[index] = { x, width };
    if (index === activeIndex && !placed) {
      indX.setValue(x);
      indW.setValue(width);
      setPlaced(true);
    }
  };

  const handlePress = (tab: string, index: number) => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }

    // quick squish + springy recover — physical tap feedback
    Animated.sequence([
      Animated.timing(scaleAnims[index], { toValue: 0.82, duration: 70, useNativeDriver: USE_NATIVE }),
      Animated.spring(scaleAnims[index], { toValue: 1, friction: 4, tension: 200, useNativeDriver: USE_NATIVE }),
    ]).start();

    onTabPress(tab);
  };

  const glowOpacity = glowAnim.interpolate({ inputRange: [0, 1], outputRange: [0.3, 0.6] });

  return (
    <View style={[styles.container, { bottom: bottomOffset }]}>
      <Animated.View style={[styles.glowEffect, { opacity: glowOpacity }]} />
      <View style={styles.dock}>
        <View style={styles.dockInner}>
          {/* sliding active highlight */}
          {placed && (
            <Animated.View
              pointerEvents="none"
              style={[styles.pill, { width: indW, transform: [{ translateX: indX }] }]}
            />
          )}
          {tabs.map((tab, index) => {
            const isActive = index === activeIndex;
            const Icon = tab.icon;
            const lift = liftAnims[index];

            return (
              <TouchableOpacity
                key={tab.key}
                onPress={() => handlePress(tab.key, index)}
                activeOpacity={0.7}
                style={styles.tabButton}
                onLayout={onTabLayout(index)}
              >
                <Animated.View
                  style={[
                    styles.iconContainer,
                    {
                      transform: [
                        { scale: scaleAnims[index] },
                        { translateY: lift.interpolate({ inputRange: [0, 1], outputRange: [0, -3] }) },
                      ],
                    },
                  ]}
                >
                  <Icon
                    size={22}
                    color={isActive ? Colors.dark.onAccent : Colors.dark.textMuted}
                    strokeWidth={isActive ? 2.6 : 2.1}
                  />
                  <Animated.View style={[styles.activeDot, { opacity: lift, transform: [{ scale: lift }] }]} />
                </Animated.View>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 24,
    left: 16,
    right: 16,
  },
  glowEffect: {
    position: 'absolute',
    bottom: 2,
    left: 24,
    right: 24,
    height: 60,
    borderRadius: 30,
    backgroundColor: Colors.dark.accent,
    shadowColor: Colors.dark.accent,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 20,
  },
  dock: {
    alignSelf: 'stretch', // fill the container width so 6 tabs always fit
    borderRadius: 28,
    overflow: 'hidden',
    backgroundColor: Colors.dark.surface,
    borderWidth: 1,
    borderColor: Colors.dark.cardBorder,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.4,
    shadowRadius: 22,
    elevation: 10,
  },
  dockInner: {
    flexDirection: 'row',
    paddingHorizontal: 5,
    paddingVertical: 9,
    position: 'relative',
  },
  pill: {
    position: 'absolute',
    top: 6,
    bottom: 6,
    left: 0,
    borderRadius: 18,
    backgroundColor: Colors.dark.accent, // filled championship gold
    shadowColor: Colors.dark.accent,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.45,
    shadowRadius: 14,
    elevation: 6,
  },
  tabButton: {
    flex: 1, // distribute evenly across the available width (no overflow/crop)
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  iconContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 42,
    height: 42,
    borderRadius: 21,
  },
  activeDot: {
    position: 'absolute',
    bottom: 1,
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.dark.onAccent,
  },
});
