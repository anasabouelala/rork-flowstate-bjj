import React, { useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { TrendingUp, Target, Clock, Flame } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import Colors from '@/constants/colors';
import { useApp } from '@/context/AppContext';
import { useLanguage } from '@/context/LanguageContext';
import GlassCard from '@/components/GlassCard';
import HeatMapCalendar from '@/components/HeatMapCalendar';
import RadarChart from '@/components/RadarChart';
import BeltBadge from '@/components/BeltBadge';
import { Entrance } from '@/components/motion';
import { Fonts } from '@/lib/typography';
import { getTrainingDays, calculateGameStats } from '@/mocks/data';
import { Language } from '@/constants/translations';

export default function DashboardScreen() {
  const { user, sessions, techniques, stats } = useApp();
  const { t, language, rtl } = useLanguage();
  const router = useRouter();

  const trainingDays = useMemo(() => getTrainingDays(sessions), [sessions]);
  const gameStats = useMemo(() => calculateGameStats(techniques), [techniques]);

  const getBeltName = (rank: string) => {
    const names: Record<string, Record<Language, string>> = {
      white: { en: 'White', fr: 'Blanche', ar: 'أبيض' },
      blue: { en: 'Blue', fr: 'Bleue', ar: 'أزرق' },
      purple: { en: 'Purple', fr: 'Violette', ar: 'بنفسجي' },
      brown: { en: 'Brown', fr: 'Marron', ar: 'بني' },
      black: { en: 'Black', fr: 'Noire', ar: 'أسود' },
    };
    return names[rank]?.[language] || rank;
  };

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <Entrance from="top">
        <View style={[styles.header, rtl && styles.headerRtl]}>
          <View style={rtl ? styles.headerLeftRtl : undefined}>
            <Text style={[styles.greeting, rtl && styles.textRtl]}>{t.dashboard.welcomeBack}</Text>
            <Text style={[styles.name, rtl && styles.textRtl]}>{user.name.split(' ')[0]}</Text>
          </View>
          <TouchableOpacity style={styles.avatarContainer}>
            <Image source={{ uri: user.avatarUrl }} style={styles.avatar} />
            <View style={styles.beltIndicator}>
              <View style={[styles.beltDot, { backgroundColor: Colors.belt[user.beltRank] }]} />
            </View>
          </TouchableOpacity>
        </View>
      </Entrance>

      <View style={styles.bentoGrid}>
        <Entrance index={1}>
        <View style={[styles.bentoRow, rtl && styles.bentoRowRtl]}>
          <GlassCard style={styles.statCard}>
            <View style={[styles.statHeader, rtl && styles.statHeaderRtl]}>
              <View style={[styles.iconBg, { backgroundColor: `${Colors.dark.accent}20` }]}>
                <TrendingUp size={18} color={Colors.dark.accent} />
              </View>
              <Text style={[styles.statLabel, rtl && styles.textRtl]}>{t.tabs.training}</Text>
            </View>
            <Text style={styles.statValue}>{stats.totalSessions}</Text>
            <Text style={[styles.statSub, rtl && styles.textRtl]}>{t.dashboard.last30Days}</Text>
          </GlassCard>

          <GlassCard style={styles.statCard}>
            <View style={[styles.statHeader, rtl && styles.statHeaderRtl]}>
              <View style={[styles.iconBg, { backgroundColor: `${Colors.dark.accentGreen}20` }]}>
                <Target size={18} color={Colors.dark.accentGreen} />
              </View>
              <Text style={[styles.statLabel, rtl && styles.textRtl]}>{t.dashboard.subRatio}</Text>
            </View>
            <Text style={[styles.statValue, { color: Colors.dark.accentGreen }]}>{stats.subRatio}:1</Text>
            <Text style={[styles.statSub, rtl && styles.textRtl]}>{stats.totalSubs} {t.dashboard.given} • {stats.totalCaught} {t.dashboard.caught}</Text>
          </GlassCard>
        </View>
        </Entrance>

        <Entrance index={2}>
        <View style={[styles.bentoRow, rtl && styles.bentoRowRtl]}>
          <GlassCard style={styles.statCard}>
            <View style={[styles.statHeader, rtl && styles.statHeaderRtl]}>
              <View style={[styles.iconBg, { backgroundColor: `${Colors.dark.accentPurple}20` }]}>
                <Clock size={18} color={Colors.dark.accentPurple} />
              </View>
              <Text style={[styles.statLabel, rtl && styles.textRtl]}>{t.dashboard.matTime}</Text>
            </View>
            <Text style={[styles.statValue, { color: Colors.dark.accentPurple }]}>
              {Math.floor(stats.totalDuration / 60)}h
            </Text>
            <Text style={[styles.statSub, rtl && styles.textRtl]}>{stats.totalDuration} {t.dashboard.minutesTotal}</Text>
          </GlassCard>

          <GlassCard style={styles.statCard}>
            <View style={[styles.statHeader, rtl && styles.statHeaderRtl]}>
              <View style={[styles.iconBg, { backgroundColor: `${Colors.dark.accentOrange}20` }]}>
                <Flame size={18} color={Colors.dark.accentOrange} />
              </View>
              <Text style={[styles.statLabel, rtl && styles.textRtl]}>{t.dashboard.avgIntensity}</Text>
            </View>
            <Text style={[styles.statValue, { color: Colors.dark.accentOrange }]}>
              {stats.avgIntensity.toFixed(1)}
            </Text>
            <Text style={[styles.statSub, rtl && styles.textRtl]}>{t.dashboard.outOf10}</Text>
          </GlassCard>
        </View>
        </Entrance>

        <Entrance index={3}>
        <GlassCard style={styles.calendarCard}>
          <View style={[styles.cardHeader, rtl && styles.cardHeaderRtl]}>
            <Text style={[styles.cardTitle, rtl && styles.textRtl]}>{t.dashboard.trainingConsistency}</Text>
            <View style={[styles.legendContainer, rtl && styles.legendContainerRtl]}>
              <Text style={styles.legendText}>{t.common.less}</Text>
              <View style={[styles.legend, rtl && styles.legendRtl]}>
                {[0, 1, 2, 3, 4].map((level) => (
                  <View
                    key={level}
                    style={[
                      styles.legendSquare,
                      { backgroundColor: Colors.heatMap[`level${level}` as keyof typeof Colors.heatMap] },
                    ]}
                  />
                ))}
              </View>
              <Text style={styles.legendText}>{t.common.more}</Text>
            </View>
          </View>
          <HeatMapCalendar trainingDays={trainingDays} />
        </GlassCard>
        </Entrance>

        <Entrance index={4}>
        <GlassCard style={styles.radarCard}>
          <View style={[styles.cardHeader, rtl && styles.cardHeaderRtl]}>
            <Text style={[styles.cardTitle, rtl && styles.textRtl]}>{t.dashboard.gameMap}</Text>
            <TouchableOpacity>
              <Text style={styles.seeAll}>{t.common.details}</Text>
            </TouchableOpacity>
          </View>
          <RadarChart stats={gameStats} size={220} />
          <View style={styles.radarLegend}>
            <View style={[styles.radarLegendItem, rtl && styles.radarLegendItemRtl]}>
              <View style={[styles.radarDot, { backgroundColor: Colors.dark.accent }]} />
              <Text style={styles.radarLegendText}>{techniques.length} {t.dashboard.techniquesLogged}</Text>
            </View>
          </View>
        </GlassCard>
        </Entrance>

      </View>

      <View style={styles.bottomPadding} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.dark.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  headerRtl: {
    flexDirection: 'row-reverse',
  },
  headerLeftRtl: {
    alignItems: 'flex-end',
  },
  greeting: {
    fontSize: 14,
    color: Colors.dark.textSecondary,
  },
  name: {
    fontFamily: Fonts.display,
    fontSize: 34,
    color: Colors.dark.text,
    marginTop: 2,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  textRtl: {
    textAlign: 'right',
  },
  avatarContainer: {
    position: 'relative',
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 2,
    borderColor: Colors.dark.accent,
  },
  beltIndicator: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: Colors.dark.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  beltDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  bentoGrid: {
    paddingHorizontal: 16,
    gap: 12,
  },
  bentoRow: {
    flexDirection: 'row',
    gap: 12,
  },
  bentoRowRtl: {
    flexDirection: 'row-reverse',
  },
  statCard: {
    flex: 1,
  },
  statHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  statHeaderRtl: {
    flexDirection: 'row-reverse',
  },
  iconBg: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statLabel: {
    fontSize: 11,
    color: Colors.dark.textMuted,
    fontWeight: '700' as const,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  statValue: {
    fontFamily: Fonts.display,
    fontSize: 36,
    color: Colors.dark.text,
    letterSpacing: 0.5,
  },
  statSub: {
    fontSize: 11,
    color: Colors.dark.textMuted,
    marginTop: 4,
  },
  calendarCard: {
    marginTop: 4,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  cardHeaderRtl: {
    flexDirection: 'row-reverse',
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '600' as const,
    color: Colors.dark.text,
  },
  legendContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendContainerRtl: {
    flexDirection: 'row-reverse',
  },
  legend: {
    flexDirection: 'row',
    gap: 3,
  },
  legendRtl: {
    flexDirection: 'row-reverse',
  },
  legendSquare: {
    width: 10,
    height: 10,
    borderRadius: 2,
  },
  legendText: {
    fontSize: 9,
    color: Colors.dark.textMuted,
  },
  seeAll: {
    fontSize: 13,
    color: Colors.dark.accent,
    fontWeight: '500' as const,
  },
  radarCard: {
    alignItems: 'center',
  },
  radarLegend: {
    marginTop: 8,
  },
  radarLegendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  radarLegendItemRtl: {
    flexDirection: 'row-reverse',
  },
  radarDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  radarLegendText: {
    fontSize: 12,
    color: Colors.dark.textSecondary,
  },
  bottomPadding: {
    height: 40,
  },
});
