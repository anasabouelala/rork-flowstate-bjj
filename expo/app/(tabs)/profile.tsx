import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Modal, Platform } from 'react-native';
import { Image } from 'expo-image';
import { BlurView } from 'expo-blur';
import { 
  Settings, 
  Trophy, 
  Calendar, 
  TrendingUp, 
  ChevronRight,
  Bell,
  Moon,
  Shield,
  HelpCircle,
  LogOut,
  Globe,
  Check,
  X
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import Colors from '@/constants/colors';
import { useApp } from '@/context/AppContext';
import { useLanguage } from '@/context/LanguageContext';
import GlassCard from '@/components/GlassCard';
import BeltBadge from '@/components/BeltBadge';
import { Entrance, PressableScale } from '@/components/motion';
import { Fonts } from '@/lib/typography';
import { BeltRank } from '@/types';
import { Language } from '@/constants/translations';

const beltRanks: BeltRank[] = ['white', 'blue', 'purple', 'brown', 'black'];

export default function ProfileScreen() {
  const { user, updateUser, stats } = useApp();
  const { t, language, setLanguage, getLanguageName, availableLanguages, rtl } = useLanguage();
  const [showLanguageModal, setShowLanguageModal] = useState(false);

  const calculateJourneyDays = () => {
    const start = new Date(user.startDate);
    const now = new Date();
    const diff = now.getTime() - start.getTime();
    return Math.floor(diff / (1000 * 60 * 60 * 24));
  };

  const handleBeltChange = (direction: 'up' | 'down') => {
    const currentIndex = beltRanks.indexOf(user.beltRank);
    if (direction === 'up' && currentIndex < beltRanks.length - 1) {
      updateUser({ beltRank: beltRanks[currentIndex + 1], stripes: 0 });
    } else if (direction === 'down' && currentIndex > 0) {
      updateUser({ beltRank: beltRanks[currentIndex - 1], stripes: 0 });
    }
  };

  const handleStripeChange = (stripes: number) => {
    if (stripes >= 0 && stripes <= 4) {
      updateUser({ stripes });
    }
  };

  const handleLanguageSelect = (lang: Language) => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    setLanguage(lang);
    setShowLanguageModal(false);
  };

  const settingsItems = [
    { icon: Globe, label: t.profile.language, value: getLanguageName(language), action: () => setShowLanguageModal(true) },
    { icon: Bell, label: t.profile.notifications, value: t.profile.on },
    { icon: Moon, label: t.profile.darkMode, value: t.profile.always },
    { icon: Shield, label: t.profile.privacy, value: '' },
    { icon: HelpCircle, label: t.profile.helpSupport, value: '' },
  ];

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
          <Text style={[styles.title, rtl && styles.textRtl]}>{t.profile.profile}</Text>
          <TouchableOpacity style={styles.settingsButton}>
            <Settings size={22} color={Colors.dark.textSecondary} />
          </TouchableOpacity>
        </View>
      </Entrance>

      <Entrance from="scale">
        <View style={styles.profileSection}>
          <View style={styles.avatarContainer}>
            <Image source={{ uri: user.avatarUrl }} style={styles.avatar} />
            <View style={styles.editBadge}>
              <Text style={styles.editBadgeText}>{t.common.edit}</Text>
            </View>
          </View>
          <Text style={styles.name}>{user.name}</Text>
          {user.academy && <Text style={styles.academy}>{user.academy}</Text>}
        </View>
      </Entrance>

      <Entrance index={1}>
      <GlassCard style={styles.beltCard}>
        <Text style={styles.cardLabel}>{t.profile.currentRank}</Text>
        <View style={styles.beltRow}>
          <PressableScale
            style={styles.beltArrow}
            onPress={() => handleBeltChange('down')}
          >
            <Text style={styles.arrowText}>◀</Text>
          </PressableScale>
          <View style={styles.beltCenter}>
            <Entrance key={user.beltRank} from="scale">
              <BeltBadge rank={user.beltRank} stripes={user.stripes} size="large" />
            </Entrance>
            <Text style={styles.beltName}>
              {getBeltName(user.beltRank)} {t.dashboard.belt}
            </Text>
          </View>
          <PressableScale
            style={styles.beltArrow}
            onPress={() => handleBeltChange('up')}
          >
            <Text style={styles.arrowText}>▶</Text>
          </PressableScale>
        </View>
        <View style={styles.stripesSection}>
          <Text style={styles.stripesLabel}>{t.profile.stripes}</Text>
          <View style={styles.stripesRow}>
            {[0, 1, 2, 3, 4].map((stripe) => (
              <PressableScale
                key={stripe}
                scaleTo={0.88}
                style={[
                  styles.stripeButton,
                  user.stripes >= stripe && stripe > 0 && styles.stripeActive,
                ]}
                onPress={() => handleStripeChange(stripe)}
              >
                <Text style={[
                  styles.stripeText,
                  user.stripes >= stripe && stripe > 0 && styles.stripeTextActive,
                ]}>
                  {stripe}
                </Text>
              </PressableScale>
            ))}
          </View>
        </View>
      </GlassCard>
      </Entrance>

      <View style={styles.statsGrid}>
        <Entrance index={2} style={styles.statCardWrap}>
          <GlassCard style={styles.statCard}>
            <Calendar size={20} color={Colors.dark.accent} />
            <Text style={styles.statValue}>{calculateJourneyDays()}</Text>
            <Text style={styles.statLabel}>{t.profile.daysTraining}</Text>
          </GlassCard>
        </Entrance>
        <Entrance index={3} style={styles.statCardWrap}>
          <GlassCard style={styles.statCard}>
            <Trophy size={20} color={Colors.dark.accentGreen} />
            <Text style={[styles.statValue, { color: Colors.dark.accentGreen }]}>
              {stats.totalSubs}
            </Text>
            <Text style={styles.statLabel}>{t.profile.totalSubs}</Text>
          </GlassCard>
        </Entrance>
        <Entrance index={4} style={styles.statCardWrap}>
          <GlassCard style={styles.statCard}>
            <TrendingUp size={20} color={Colors.dark.accentPurple} />
            <Text style={[styles.statValue, { color: Colors.dark.accentPurple }]}>
              {Math.floor(stats.totalDuration / 60)}
            </Text>
            <Text style={styles.statLabel}>{t.profile.hoursTrained}</Text>
          </GlassCard>
        </Entrance>
      </View>

      <Entrance index={5}>
      <GlassCard style={styles.settingsCard} noPadding>
        {settingsItems.map((item, index) => {
          const Icon = item.icon;
          return (
            <TouchableOpacity 
              key={index} 
              style={[styles.settingsItem, rtl && styles.settingsItemRtl]}
              onPress={item.action}
            >
              <View style={[styles.settingsLeft, rtl && styles.settingsLeftRtl]}>
                <View style={styles.settingsIconBg}>
                  <Icon size={18} color={Colors.dark.accent} />
                </View>
                <Text style={[styles.settingsLabel, rtl && styles.textRtl]}>{item.label}</Text>
              </View>
              <View style={[styles.settingsRight, rtl && styles.settingsRightRtl]}>
                {item.value && <Text style={styles.settingsValue}>{item.value}</Text>}
                <ChevronRight size={18} color={Colors.dark.textMuted} style={rtl ? { transform: [{ rotate: '180deg' }] } : undefined} />
              </View>
            </TouchableOpacity>
          );
        })}
      </GlassCard>
      </Entrance>

      <Entrance index={6}>
        <PressableScale style={styles.logoutButton} scaleTo={0.97}>
          <LogOut size={18} color={Colors.dark.error} />
          <Text style={styles.logoutText}>{t.profile.signOut}</Text>
        </PressableScale>
      </Entrance>

      <Text style={styles.version}>FlowState BJJ v1.0.0</Text>

      <View style={styles.bottomPadding} />

      <Modal visible={showLanguageModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          {Platform.OS !== 'web' ? (
            <BlurView intensity={20} tint="dark" style={StyleSheet.absoluteFill} />
          ) : (
            <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.7)' }]} />
          )}
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{t.profile.selectLanguage}</Text>
              <TouchableOpacity onPress={() => setShowLanguageModal(false)}>
                <X size={24} color={Colors.dark.text} />
              </TouchableOpacity>
            </View>

            <View style={styles.languageList}>
              {availableLanguages.map((lang) => (
                <TouchableOpacity
                  key={lang}
                  style={[
                    styles.languageItem,
                    language === lang && styles.languageItemActive,
                  ]}
                  onPress={() => handleLanguageSelect(lang)}
                >
                  <View style={styles.languageInfo}>
                    <Text style={[
                      styles.languageName,
                      language === lang && styles.languageNameActive,
                    ]}>
                      {getLanguageName(lang)}
                    </Text>
                    <Text style={styles.languageCode}>{lang.toUpperCase()}</Text>
                  </View>
                  {language === lang && (
                    <View style={styles.checkIcon}>
                      <Check size={18} color={Colors.dark.onAccent} />
                    </View>
                  )}
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>
      </Modal>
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
  title: {
    fontFamily: Fonts.display,
    fontSize: 32,
    color: Colors.dark.text,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  textRtl: {
    textAlign: 'right',
  },
  settingsButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.dark.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileSection: {
    alignItems: 'center',
    paddingVertical: 16,
  },
  avatarContainer: {
    position: 'relative',
    marginBottom: 16,
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 3,
    borderColor: Colors.dark.accent,
  },
  editBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: Colors.dark.accent,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  editBadgeText: {
    fontSize: 11,
    fontWeight: '600' as const,
    color: Colors.dark.onAccent,
  },
  name: {
    fontFamily: Fonts.display,
    fontSize: 28,
    color: Colors.dark.text,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  academy: {
    fontSize: 15,
    color: Colors.dark.textSecondary,
    marginTop: 4,
  },
  beltCard: {
    marginHorizontal: 16,
    marginTop: 8,
  },
  cardLabel: {
    fontSize: 12,
    fontWeight: '600' as const,
    color: Colors.dark.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 1,
    textAlign: 'center',
    marginBottom: 16,
  },
  beltRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 20,
  },
  beltArrow: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.dark.surfaceLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowText: {
    fontSize: 16,
    color: Colors.dark.textSecondary,
  },
  beltCenter: {
    alignItems: 'center',
    gap: 8,
  },
  beltName: {
    fontFamily: Fonts.display,
    fontSize: 22,
    color: Colors.dark.text,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  stripesSection: {
    marginTop: 20,
    alignItems: 'center',
  },
  stripesLabel: {
    fontSize: 13,
    color: Colors.dark.textSecondary,
    marginBottom: 12,
  },
  stripesRow: {
    flexDirection: 'row',
    gap: 10,
  },
  stripeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.dark.surfaceLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stripeActive: {
    backgroundColor: Colors.dark.accent,
  },
  stripeText: {
    fontSize: 16,
    fontWeight: '600' as const,
    color: Colors.dark.textSecondary,
  },
  stripeTextActive: {
    color: Colors.dark.onAccent,
  },
  statsGrid: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 10,
    marginTop: 16,
  },
  statCardWrap: {
    flex: 1,
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 20,
  },
  statValue: {
    fontFamily: Fonts.display,
    fontSize: 30,
    color: Colors.dark.text,
    marginTop: 8,
  },
  statLabel: {
    fontSize: 11,
    color: Colors.dark.textMuted,
    marginTop: 4,
    textAlign: 'center',
  },
  settingsCard: {
    marginHorizontal: 16,
    marginTop: 16,
  },
  settingsItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.dark.cardBorder,
  },
  settingsItemRtl: {
    flexDirection: 'row-reverse',
  },
  settingsLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  settingsLeftRtl: {
    flexDirection: 'row-reverse',
  },
  settingsIconBg: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: `${Colors.dark.accent}15`,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingsLabel: {
    fontSize: 15,
    color: Colors.dark.text,
  },
  settingsRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  settingsRightRtl: {
    flexDirection: 'row-reverse',
  },
  settingsValue: {
    fontSize: 14,
    color: Colors.dark.textMuted,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginHorizontal: 16,
    marginTop: 20,
    paddingVertical: 16,
    borderRadius: 14,
    backgroundColor: `${Colors.dark.error}15`,
    borderWidth: 1,
    borderColor: `${Colors.dark.error}30`,
  },
  logoutText: {
    fontSize: 15,
    fontWeight: '600' as const,
    color: Colors.dark.error,
  },
  version: {
    textAlign: 'center',
    fontSize: 12,
    color: Colors.dark.textMuted,
    marginTop: 20,
  },
  bottomPadding: {
    height: 40,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    width: '85%',
    maxWidth: 340,
    backgroundColor: Colors.dark.surface,
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: Colors.dark.cardBorder,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700' as const,
    color: Colors.dark.text,
  },
  languageList: {
    gap: 10,
  },
  languageItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 14,
    backgroundColor: Colors.dark.surfaceLight,
    borderWidth: 1,
    borderColor: Colors.dark.cardBorder,
  },
  languageItemActive: {
    backgroundColor: `${Colors.dark.accent}15`,
    borderColor: Colors.dark.accent,
  },
  languageInfo: {
    gap: 2,
  },
  languageName: {
    fontSize: 16,
    fontWeight: '600' as const,
    color: Colors.dark.text,
  },
  languageNameActive: {
    color: Colors.dark.accent,
  },
  languageCode: {
    fontSize: 12,
    color: Colors.dark.textMuted,
  },
  checkIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.dark.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
