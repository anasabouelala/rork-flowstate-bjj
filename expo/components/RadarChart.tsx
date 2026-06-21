import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Animated } from 'react-native';
import Svg, { Polygon, Line, Circle, Text as SvgText, G } from 'react-native-svg';
import Colors from '@/constants/colors';
import { GameStats } from '@/types';

const AnimatedG = Animated.createAnimatedComponent(G);

interface RadarChartProps {
  stats: GameStats;
  size?: number;
}

const categories = [
  { key: 'guard', label: 'Guard' },
  { key: 'passing', label: 'Passing' },
  { key: 'submission', label: 'Subs' },
  { key: 'takedown', label: 'Takedowns' },
  { key: 'escape', label: 'Escapes' },
  { key: 'sweep', label: 'Sweeps' },
];

export default function RadarChart({ stats, size = 200 }: RadarChartProps) {
  const center = size / 2;
  const radius = (size - 60) / 2;
  const levels = 4;

  // the plotted shape blooms out from the centre on mount (drives SVG props,
  // so it stays on the JS driver)
  const grow = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(grow, { toValue: 1, friction: 7, tension: 45, useNativeDriver: false }).start();
  }, [grow]);

  const maxValue = Math.max(...Object.values(stats), 5);

  const getPoint = (index: number, value: number) => {
    const angle = (Math.PI * 2 * index) / categories.length - Math.PI / 2;
    const normalizedValue = (value / maxValue) * radius;
    return {
      x: center + Math.cos(angle) * normalizedValue,
      y: center + Math.sin(angle) * normalizedValue,
    };
  };

  const getLabelPoint = (index: number) => {
    const angle = (Math.PI * 2 * index) / categories.length - Math.PI / 2;
    const labelRadius = radius + 25;
    return {
      x: center + Math.cos(angle) * labelRadius,
      y: center + Math.sin(angle) * labelRadius,
    };
  };

  const dataPoints = categories
    .map((cat, i) => {
      const point = getPoint(i, stats[cat.key as keyof GameStats]);
      return `${point.x},${point.y}`;
    })
    .join(' ');

  return (
    <View style={styles.container}>
      <Svg width={size} height={size}>
        {[...Array(levels)].map((_, levelIndex) => {
          const levelRadius = (radius / levels) * (levelIndex + 1);
          const levelPoints = categories
            .map((_, i) => {
              const angle = (Math.PI * 2 * i) / categories.length - Math.PI / 2;
              return `${center + Math.cos(angle) * levelRadius},${center + Math.sin(angle) * levelRadius}`;
            })
            .join(' ');
          return (
            <Polygon
              key={levelIndex}
              points={levelPoints}
              fill="none"
              stroke={Colors.dark.cardBorder}
              strokeWidth={1}
            />
          );
        })}

        {categories.map((_, i) => {
          const angle = (Math.PI * 2 * i) / categories.length - Math.PI / 2;
          const endX = center + Math.cos(angle) * radius;
          const endY = center + Math.sin(angle) * radius;
          return (
            <Line
              key={i}
              x1={center}
              y1={center}
              x2={endX}
              y2={endY}
              stroke={Colors.dark.cardBorder}
              strokeWidth={1}
            />
          );
        })}

        <AnimatedG scale={grow} originX={center} originY={center} opacity={grow}>
          <Polygon
            points={dataPoints}
            fill={`${Colors.dark.accent}40`}
            stroke={Colors.dark.accent}
            strokeWidth={2}
          />

          {categories.map((cat, i) => {
            const point = getPoint(i, stats[cat.key as keyof GameStats]);
            return (
              <Circle
                key={i}
                cx={point.x}
                cy={point.y}
                r={4}
                fill={Colors.dark.accent}
              />
            );
          })}
        </AnimatedG>

        {categories.map((cat, i) => {
          const labelPoint = getLabelPoint(i);
          return (
            <SvgText
              key={cat.key}
              x={labelPoint.x}
              y={labelPoint.y}
              fill={Colors.dark.textSecondary}
              fontSize={10}
              textAnchor="middle"
              alignmentBaseline="middle"
            >
              {cat.label}
            </SvgText>
          );
        })}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
