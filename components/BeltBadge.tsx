import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Colors from '@/constants/colors';
import { BeltRank } from '@/types';

interface BeltBadgeProps {
  rank: BeltRank;
  stripes: number;
  size?: 'small' | 'medium' | 'large';
}

export default function BeltBadge({ rank, stripes, size = 'medium' }: BeltBadgeProps) {
  const sizeStyles = {
    small: { width: 60, height: 16, stripeWidth: 3, stripeGap: 2 },
    medium: { width: 90, height: 24, stripeWidth: 4, stripeGap: 3 },
    large: { width: 120, height: 32, stripeWidth: 6, stripeGap: 4 },
  };

  const { width, height, stripeWidth, stripeGap } = sizeStyles[size];

  return (
    <View style={[styles.container, { width, height, backgroundColor: Colors.belt[rank] }]}>
      <View style={styles.blackSection}>
        {[...Array(4)].map((_, i) => (
          <View
            key={i}
            style={[
              styles.stripe,
              {
                width: stripeWidth,
                marginHorizontal: stripeGap / 2,
                backgroundColor: i < stripes ? '#FFF' : 'transparent',
                borderWidth: i < stripes ? 0 : 1,
                borderColor: 'rgba(255,255,255,0.3)',
              },
            ]}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 4,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  blackSection: {
    backgroundColor: '#1A1A1A',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  stripe: {
    height: '70%',
    borderRadius: 1,
  },
});
