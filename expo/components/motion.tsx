import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Platform,
  Pressable,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

// Standalone transform/opacity animations only — safe to run on the native
// thread. The map's posMap/edge geometry stays on the JS driver (see
// app/(tabs)/mindmap.tsx); these helpers never touch those values.
export const USE_NATIVE = Platform.OS !== 'web';

// Spring presets translated from the native-app-designer skill's cheat sheet.
// response/damping → RN's tension/friction, tuned to read "decisive, organic".
export const SPRING = {
  snappy: { friction: 7, tension: 180 } as const, // button press
  smooth: { friction: 8, tension: 60 } as const, // entrances / glide
  lively: { friction: 6, tension: 90 } as const, // pops / selection lift
};

type From = 'bottom' | 'top' | 'left' | 'right' | 'scale';

interface EntranceProps {
  children: React.ReactNode;
  /** stagger position in a list — each step delays the spring a little */
  index?: number;
  /** extra delay in ms before the entrance fires */
  delay?: number;
  /** per-index stagger step (ms) */
  stagger?: number;
  /** travel distance for slide-ins */
  distance?: number;
  from?: From;
  style?: StyleProp<ViewStyle>;
  pointerEventsNone?: boolean;
}

/**
 * Mounts its children with a springy fade + slide/scale. Purposeful motion:
 * content arrives instead of blinking into place. Restrained by default
 * (small travel, subtle scale) so it guides the eye without showing off.
 */
export function Entrance({
  children,
  index = 0,
  delay = 0,
  stagger = 65,
  distance = 14,
  from = 'bottom',
  style,
  pointerEventsNone,
}: EntranceProps) {
  const p = useRef(new Animated.Value(0)).current; // 0 hidden → 1 shown

  useEffect(() => {
    const d = delay + index * stagger;
    const run = Animated.sequence([
      Animated.delay(d),
      Animated.spring(p, { toValue: 1, friction: 8, tension: 62, useNativeDriver: USE_NATIVE }),
    ]);
    run.start();
    return () => run.stop();
  }, [p, delay, index, stagger]);

  const opacity = p.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolate: 'clamp' });
  const transform: any[] = [];
  switch (from) {
    case 'bottom':
      transform.push({ translateY: p.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] }) });
      break;
    case 'top':
      transform.push({ translateY: p.interpolate({ inputRange: [0, 1], outputRange: [-distance, 0] }) });
      break;
    case 'left':
      transform.push({ translateX: p.interpolate({ inputRange: [0, 1], outputRange: [-distance, 0] }) });
      break;
    case 'right':
      transform.push({ translateX: p.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] }) });
      break;
    case 'scale':
      transform.push({ scale: p.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) });
      break;
  }
  if (from !== 'scale') {
    transform.push({ scale: p.interpolate({ inputRange: [0, 1], outputRange: [0.985, 1] }) });
  }

  return (
    <Animated.View pointerEvents={pointerEventsNone ? 'none' : undefined} style={[style, { opacity, transform }]}>
      {children}
    </Animated.View>
  );
}

interface PressableScaleProps extends PressableProps {
  children: React.ReactNode;
  scaleTo?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * A Pressable that springs down on touch and back on release — immediate,
 * physical feedback (the skill's "0–100ms button press" tier). Drop-in for
 * TouchableOpacity where a scale reads better than a flat dim.
 */
export function PressableScale({
  children,
  scaleTo = 0.94,
  style,
  onPressIn,
  onPressOut,
  ...rest
}: PressableScaleProps) {
  const s = useRef(new Animated.Value(1)).current;
  return (
    <Pressable
      onPressIn={(e) => {
        Animated.spring(s, { toValue: scaleTo, useNativeDriver: USE_NATIVE, ...SPRING.snappy }).start();
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        Animated.spring(s, { toValue: 1, useNativeDriver: USE_NATIVE, friction: 5, tension: 160 }).start();
        onPressOut?.(e);
      }}
      {...rest}
    >
      <Animated.View style={[style, { transform: [{ scale: s }] }]}>{children}</Animated.View>
    </Pressable>
  );
}
