import React, { useRef } from 'react';
import { View, Text, StyleSheet, PanResponder, Animated, Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import Colors from '@/constants/colors';

interface IntensitySliderProps {
  value: number;
  onChange: (value: number) => void;
}

export default function IntensitySlider({ value, onChange }: IntensitySliderProps) {
  const sliderWidth = 280;
  const thumbSize = 28;
  const position = useRef(new Animated.Value(((value - 1) / 9) * (sliderWidth - thumbSize))).current;
  const lastValue = useRef(value);
  const grab = useRef(new Animated.Value(1)).current; // thumb swells while dragging

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        position.extractOffset();
        Animated.spring(grab, { toValue: 1.25, friction: 5, tension: 200, useNativeDriver: false }).start();
      },
      onPanResponderMove: (_, gestureState) => {
        const newPosition = Math.max(0, Math.min(sliderWidth - thumbSize, gestureState.dx + (position as any)._offset));
        position.setValue(newPosition - (position as any)._offset);
        
        const newValue = Math.round((newPosition / (sliderWidth - thumbSize)) * 9) + 1;
        if (newValue !== lastValue.current) {
          lastValue.current = newValue;
          onChange(newValue);
          if (Platform.OS !== 'web') {
            Haptics.selectionAsync();
          }
        }
      },
      onPanResponderRelease: () => {
        position.flattenOffset();
        Animated.spring(grab, { toValue: 1, friction: 4, tension: 180, useNativeDriver: false }).start();
      },
    })
  ).current;

  const getIntensityColor = () => {
    if (value <= 3) return Colors.intensity.low;
    if (value <= 6) return Colors.intensity.medium;
    return Colors.intensity.high;
  };

  const getIntensityLabel = () => {
    if (value <= 3) return 'Light';
    if (value <= 6) return 'Moderate';
    return 'Intense';
  };

  const filledWidth = position.interpolate({
    inputRange: [0, sliderWidth - thumbSize],
    outputRange: [thumbSize / 2, sliderWidth - thumbSize / 2],
    extrapolate: 'clamp',
  });

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.label}>Intensity</Text>
        <View style={styles.valueContainer}>
          <Text style={[styles.value, { color: getIntensityColor() }]}>{value}</Text>
          <Text style={styles.valueLabel}>{getIntensityLabel()}</Text>
        </View>
      </View>
      <View style={styles.sliderContainer}>
        <View style={styles.track}>
          <Animated.View 
            style={[
              styles.filledTrack, 
              { 
                width: filledWidth,
                backgroundColor: getIntensityColor(),
              }
            ]} 
          />
        </View>
        <Animated.View
          {...panResponder.panHandlers}
          style={[
            styles.thumb,
            {
              transform: [{ translateX: position }, { scale: grab }],
              backgroundColor: getIntensityColor(),
            },
          ]}
        >
          <Text style={styles.thumbText}>{value}</Text>
        </Animated.View>
      </View>
      <View style={styles.marks}>
        <Text style={styles.markText}>1</Text>
        <Text style={styles.markText}>5</Text>
        <Text style={styles.markText}>10</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  label: {
    fontSize: 14,
    color: Colors.dark.textSecondary,
    fontWeight: '500',
  },
  valueContainer: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  value: {
    fontSize: 24,
    fontWeight: '700',
  },
  valueLabel: {
    fontSize: 12,
    color: Colors.dark.textMuted,
  },
  sliderContainer: {
    height: 28,
    justifyContent: 'center',
    width: 280,
  },
  track: {
    height: 6,
    backgroundColor: Colors.dark.surfaceLight,
    borderRadius: 3,
    overflow: 'hidden',
  },
  filledTrack: {
    height: '100%',
    borderRadius: 3,
  },
  thumb: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  thumbText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },
  marks: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingHorizontal: 4,
    width: 280,
  },
  markText: {
    fontSize: 10,
    color: Colors.dark.textMuted,
  },
});
