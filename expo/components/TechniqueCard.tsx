import React, { useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Linking, Animated, Platform } from 'react-native';
import { ExternalLink, Heart, Trash2 } from 'lucide-react-native';
import Colors from '@/constants/colors';
import { Technique, TechniqueCategory, TechniqueLevel } from '@/types';
import { PressableScale } from '@/components/motion';

const USE_NATIVE = Platform.OS !== 'web';

interface TechniqueCardProps {
  technique: Technique;
  onToggleFavorite: () => void;
  onDelete: () => void;
  onEdit: () => void;
}

const categoryColors: Record<TechniqueCategory, string> = {
  guard: Colors.dark.accent,
  passing: Colors.dark.accentGreen,
  submission: Colors.dark.error,
  takedown: Colors.dark.accentOrange,
  escape: Colors.dark.accentPurple,
  sweep: Colors.dark.warning,
};

const categoryLabels: Record<TechniqueCategory, string> = {
  guard: 'Guard',
  passing: 'Passing',
  submission: 'Submission',
  takedown: 'Takedown',
  escape: 'Escape',
  sweep: 'Sweep',
};

const levelColors: Record<TechniqueLevel, string> = {
  beginner: Colors.dark.accentGreen,
  intermediate: Colors.dark.warning,
  pro: Colors.dark.error,
};

const levelLabels: Record<TechniqueLevel, string> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  pro: 'Pro',
};

export default function TechniqueCard({ technique, onToggleFavorite, onDelete, onEdit }: TechniqueCardProps) {
  const handleOpenLink = () => {
    if (technique.resourceUrl) {
      Linking.openURL(technique.resourceUrl);
    }
  };

  const heartScale = useRef(new Animated.Value(1)).current;
  const handleFav = () => {
    // a little overshoot pop confirms the tap, then settles
    Animated.sequence([
      Animated.spring(heartScale, { toValue: 1.4, friction: 3, tension: 220, useNativeDriver: USE_NATIVE }),
      Animated.spring(heartScale, { toValue: 1, friction: 4, tension: 180, useNativeDriver: USE_NATIVE }),
    ]).start();
    onToggleFavorite();
  };

  const level = technique.level || 'beginner';

  return (
    <PressableScale style={styles.container} onPress={onEdit} scaleTo={0.96}>
      <View style={styles.content}>
        <View style={styles.header}>
          <View style={[styles.categoryBadge, { backgroundColor: `${categoryColors[technique.category]}20` }]}>
            <Text style={[styles.categoryText, { color: categoryColors[technique.category] }]}>
              {categoryLabels[technique.category]}
            </Text>
          </View>
          <View style={styles.actions}>
            <TouchableOpacity onPress={handleFav} style={styles.actionButton} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Animated.View style={{ transform: [{ scale: heartScale }] }}>
                <Heart
                  size={18}
                  color={technique.isFavorite ? Colors.dark.error : Colors.dark.textMuted}
                  fill={technique.isFavorite ? Colors.dark.error : 'transparent'}
                />
              </Animated.View>
            </TouchableOpacity>
            <TouchableOpacity onPress={onDelete} style={styles.actionButton} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Trash2 size={18} color={Colors.dark.textMuted} />
            </TouchableOpacity>
          </View>
        </View>
        <Text style={styles.name}>{technique.name}</Text>
        
        <View style={[styles.levelBadge, { backgroundColor: `${levelColors[level]}15` }]}>
          <View style={[styles.levelDot, { backgroundColor: levelColors[level] }]} />
          <Text style={[styles.levelText, { color: levelColors[level] }]}>
            {levelLabels[level]}
          </Text>
        </View>

        {technique.notes && (
          <Text style={styles.notes} numberOfLines={2}>{technique.notes}</Text>
        )}
        <View style={styles.footer}>
          <Text style={styles.date}>
            Added {new Date(technique.dateAdded).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
          </Text>
          {technique.resourceUrl && (
            <TouchableOpacity onPress={handleOpenLink} style={styles.linkButton} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <ExternalLink size={14} color={Colors.dark.accent} />
              <Text style={styles.linkText}>Watch</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.dark.card,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.dark.cardBorder,
  },
  content: {
    padding: 14,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  categoryBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  categoryText: {
    fontSize: 11,
    fontWeight: '600' as const,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    padding: 4,
  },
  name: {
    fontSize: 16,
    fontWeight: '700' as const,
    color: Colors.dark.text,
    marginBottom: 8,
  },
  levelBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    gap: 6,
    marginBottom: 8,
  },
  levelDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  levelText: {
    fontSize: 11,
    fontWeight: '600' as const,
  },
  notes: {
    fontSize: 13,
    color: Colors.dark.textSecondary,
    lineHeight: 18,
    marginBottom: 8,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  date: {
    fontSize: 11,
    color: Colors.dark.textMuted,
  },
  linkButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  linkText: {
    fontSize: 12,
    color: Colors.dark.accent,
    fontWeight: '600' as const,
  },
});
