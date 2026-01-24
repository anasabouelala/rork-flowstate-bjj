import React, { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Colors from '@/constants/colors';

interface HeatMapCalendarProps {
  trainingDays: Record<string, number>;
}

export default function HeatMapCalendar({ trainingDays }: HeatMapCalendarProps) {
  const weeks = useMemo(() => {
    const today = new Date();
    const weeksData: { date: string; level: number }[][] = [];
    
    for (let w = 11; w >= 0; w--) {
      const week: { date: string; level: number }[] = [];
      for (let d = 0; d < 7; d++) {
        const date = new Date(today);
        date.setDate(today.getDate() - (w * 7) + d - today.getDay());
        const dateStr = date.toISOString().split('T')[0];
        
        const intensity = trainingDays[dateStr] || 0;
        let level = 0;
        if (intensity > 0) level = 1;
        if (intensity >= 5) level = 2;
        if (intensity >= 7) level = 3;
        if (intensity >= 9) level = 4;
        
        week.push({ date: dateStr, level });
      }
      weeksData.push(week);
    }
    
    return weeksData;
  }, [trainingDays]);

  const getColor = (level: number) => {
    const colors = [
      Colors.heatMap.level0,
      Colors.heatMap.level1,
      Colors.heatMap.level2,
      Colors.heatMap.level3,
      Colors.heatMap.level4,
    ];
    return colors[level];
  };

  const days = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

  return (
    <View style={styles.container}>
      <View style={styles.daysColumn}>
        {days.map((day, i) => (
          <Text key={i} style={styles.dayLabel}>{day}</Text>
        ))}
      </View>
      <View style={styles.weeksContainer}>
        {weeks.map((week, weekIndex) => (
          <View key={weekIndex} style={styles.week}>
            {week.map((day, dayIndex) => (
              <View
                key={`${weekIndex}-${dayIndex}`}
                style={[
                  styles.day,
                  { backgroundColor: getColor(day.level) },
                  day.level > 0 && styles.activeDay,
                ]}
              />
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    gap: 4,
  },
  daysColumn: {
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
  dayLabel: {
    fontSize: 9,
    color: Colors.dark.textMuted,
    height: 12,
    textAlign: 'center',
  },
  weeksContainer: {
    flexDirection: 'row',
    gap: 3,
  },
  week: {
    gap: 3,
  },
  day: {
    width: 12,
    height: 12,
    borderRadius: 3,
  },
  activeDay: {
    shadowColor: Colors.dark.accent,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 4,
  },
});
