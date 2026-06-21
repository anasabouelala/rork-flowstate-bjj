import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Clock, Flame, Users, Target, Trash2, Edit3 } from 'lucide-react-native';
import Colors from '@/constants/colors';
import { TrainingSession } from '@/types';
import { PressableScale } from '@/components/motion';

interface SessionCardProps {
  session: TrainingSession;
  onPress?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
}

export default function SessionCard({ session, onPress, onEdit, onDelete }: SessionCardProps) {
  const getIntensityColor = (intensity: number) => {
    if (intensity <= 3) return Colors.intensity.low;
    if (intensity <= 6) return Colors.intensity.medium;
    return Colors.intensity.high;
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (date.toDateString() === today.toDateString()) return 'Today';
    if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
    return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  };

  const formatDuration = (mins: number) => {
    const hours = Math.floor(mins / 60);
    const minutes = mins % 60;
    if (hours > 0) return `${hours}h ${minutes}m`;
    return `${minutes}m`;
  };

  return (
    <PressableScale style={styles.container} onPress={onPress} scaleTo={0.97}>
      <View style={styles.header}>
        <View style={styles.dateContainer}>
          <Text style={styles.date}>{formatDate(session.date)}</Text>
          <View style={[styles.typeBadge, { backgroundColor: session.type === 'gi' ? `${Colors.dark.gi}20` : `${Colors.dark.noGi}20` }]}>
            <Text style={[styles.typeText, { color: session.type === 'gi' ? Colors.dark.gi : Colors.dark.noGi }]}>
              {session.type === 'gi' ? 'Gi' : 'No-Gi'}
            </Text>
          </View>
        </View>
        <View style={styles.actions}>
          {onEdit && (
            <TouchableOpacity onPress={onEdit} style={styles.actionButton} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Edit3 size={16} color={Colors.dark.accent} />
            </TouchableOpacity>
          )}
          {onDelete && (
            <TouchableOpacity onPress={onDelete} style={styles.actionButton} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Trash2 size={16} color={Colors.dark.error} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      <View style={styles.stats}>
        <View style={styles.stat}>
          <View style={styles.statIcon}>
            <Clock size={14} color={Colors.dark.accent} />
          </View>
          <Text style={styles.statValue}>{formatDuration(session.duration)}</Text>
        </View>
        <View style={styles.stat}>
          <View style={[styles.statIcon, { backgroundColor: `${getIntensityColor(session.intensity)}20` }]}>
            <Flame size={14} color={getIntensityColor(session.intensity)} />
          </View>
          <Text style={[styles.statValue, { color: getIntensityColor(session.intensity) }]}>
            {session.intensity}/10
          </Text>
        </View>
        <View style={styles.stat}>
          <View style={styles.statIcon}>
            <Users size={14} color={Colors.dark.accentPurple} />
          </View>
          <Text style={styles.statValue}>{session.partners.length}</Text>
        </View>
        <View style={styles.stat}>
          <View style={[styles.statIcon, { backgroundColor: `${Colors.dark.success}20` }]}>
            <Target size={14} color={Colors.dark.success} />
          </View>
          <Text style={[styles.statValue, { color: Colors.dark.success }]}>
            {session.subsGiven}/{session.subsCaught}
          </Text>
        </View>
      </View>

      {session.notes && (
        <Text style={styles.notes} numberOfLines={1}>{session.notes}</Text>
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.dark.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.dark.cardBorder,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  dateContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  date: {
    fontSize: 15,
    fontWeight: '600' as const,
    color: Colors.dark.text,
  },
  typeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  typeText: {
    fontSize: 11,
    fontWeight: '700' as const,
    textTransform: 'uppercase',
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
  },
  actionButton: {
    padding: 4,
  },
  stats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  stat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statIcon: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: `${Colors.dark.accent}20`,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statValue: {
    fontSize: 13,
    fontWeight: '600' as const,
    color: Colors.dark.text,
  },
  notes: {
    marginTop: 12,
    fontSize: 13,
    color: Colors.dark.textSecondary,
    fontStyle: 'italic',
  },
});
