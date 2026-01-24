import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { X, Check, Clock } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Colors from '@/constants/colors';
import { useApp } from '@/context/AppContext';
import { useLanguage } from '@/context/LanguageContext';
import GlassCard from '@/components/GlassCard';
import IntensitySlider from '@/components/IntensitySlider';
import { TrainingSession, SessionType } from '@/types';
import { partners as defaultPartners } from '@/mocks/data';

export default function AddSessionScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { addSession } = useApp();
  const { t } = useLanguage();

  const today = new Date();
  const [sessionType, setSessionType] = useState<SessionType>('gi');
  const [intensity, setIntensity] = useState(7);
  const [duration, setDuration] = useState('60');
  const [notes, setNotes] = useState('');
  const [selectedPartners, setSelectedPartners] = useState<string[]>([]);
  const [subsGiven, setSubsGiven] = useState('0');
  const [subsCaught, setSubsCaught] = useState('0');
  const [day, setDay] = useState(today.getDate().toString());
  const [month, setMonth] = useState((today.getMonth() + 1).toString());
  const [year, setYear] = useState(today.getFullYear().toString());

  const togglePartner = (partner: string) => {
    if (Platform.OS !== 'web') {
      Haptics.selectionAsync();
    }
    setSelectedPartners((prev) =>
      prev.includes(partner)
        ? prev.filter((p) => p !== partner)
        : [...prev, partner]
    );
  };

  const handleSave = () => {
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }

    const dayNum = parseInt(day) || 1;
    const monthNum = parseInt(month) || 1;
    const yearNum = parseInt(year) || today.getFullYear();
    const dateStr = `${yearNum}-${monthNum.toString().padStart(2, '0')}-${dayNum.toString().padStart(2, '0')}`;

    const session: TrainingSession = {
      id: Date.now().toString(),
      date: dateStr,
      type: sessionType,
      intensity,
      duration: parseInt(duration) || 60,
      notes: notes.trim() || undefined,
      partners: selectedPartners,
      subsGiven: parseInt(subsGiven) || 0,
      subsCaught: parseInt(subsCaught) || 0,
    };

    addSession(session);
    router.back();
  };

  const durationOptions = [30, 45, 60, 75, 90, 120];

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.closeButton} onPress={() => router.back()}>
          <X size={22} color={Colors.dark.text} />
        </TouchableOpacity>
        <Text style={styles.title}>{t.addSession.addSession}</Text>
        <TouchableOpacity style={styles.saveButton} onPress={handleSave}>
          <Check size={22} color={Colors.dark.background} />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <GlassCard style={styles.section}>
          <Text style={styles.sectionTitle}>{t.addSession.selectDate}</Text>
          <View style={styles.dateRow}>
            <View style={styles.dateInput}>
              <Text style={styles.dateLabel}>{t.addSession.day}</Text>
              <TextInput
                style={styles.dateField}
                value={day}
                onChangeText={setDay}
                keyboardType="number-pad"
                maxLength={2}
                placeholder="DD"
                placeholderTextColor={Colors.dark.textMuted}
              />
            </View>
            <View style={styles.dateInput}>
              <Text style={styles.dateLabel}>{t.addSession.month}</Text>
              <TextInput
                style={styles.dateField}
                value={month}
                onChangeText={setMonth}
                keyboardType="number-pad"
                maxLength={2}
                placeholder="MM"
                placeholderTextColor={Colors.dark.textMuted}
              />
            </View>
            <View style={styles.dateInput}>
              <Text style={styles.dateLabel}>{t.addSession.year}</Text>
              <TextInput
                style={styles.dateField}
                value={year}
                onChangeText={setYear}
                keyboardType="number-pad"
                maxLength={4}
                placeholder="YYYY"
                placeholderTextColor={Colors.dark.textMuted}
              />
            </View>
          </View>
        </GlassCard>

        <GlassCard style={styles.section}>
          <Text style={styles.sectionTitle}>{t.addSession.sessionType}</Text>
          <View style={styles.typeRow}>
            <TouchableOpacity
              style={[styles.typeButton, sessionType === 'gi' && styles.typeActive]}
              onPress={() => setSessionType('gi')}
            >
              <Text style={[styles.typeText, sessionType === 'gi' && styles.typeTextActive]}>
                {t.training.gi}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.typeButton,
                styles.typeButtonNoGi,
                sessionType === 'no-gi' && styles.typeActiveNoGi,
              ]}
              onPress={() => setSessionType('no-gi')}
            >
              <Text
                style={[styles.typeText, sessionType === 'no-gi' && styles.typeTextActiveNoGi]}
              >
                {t.training.noGi}
              </Text>
            </TouchableOpacity>
          </View>
        </GlassCard>

        <GlassCard style={styles.section}>
          <Text style={styles.sectionTitle}>{t.addSession.duration}</Text>
          <View style={styles.durationGrid}>
            {durationOptions.map((mins) => (
              <TouchableOpacity
                key={mins}
                style={[
                  styles.durationButton,
                  duration === mins.toString() && styles.durationActive,
                ]}
                onPress={() => setDuration(mins.toString())}
              >
                <Text
                  style={[
                    styles.durationText,
                    duration === mins.toString() && styles.durationTextActive,
                  ]}
                >
                  {mins}m
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <View style={styles.customDuration}>
            <Clock size={18} color={Colors.dark.textMuted} />
            <TextInput
              style={styles.customInput}
              value={duration}
              onChangeText={setDuration}
              keyboardType="number-pad"
              placeholder="Custom"
              placeholderTextColor={Colors.dark.textMuted}
            />
            <Text style={styles.customLabel}>{t.common.minutes}</Text>
          </View>
        </GlassCard>

        <GlassCard style={styles.section}>
          <IntensitySlider value={intensity} onChange={setIntensity} />
        </GlassCard>

        <GlassCard style={styles.section}>
          <Text style={styles.sectionTitle}>{t.addSession.partners}</Text>
          <View style={styles.partnersGrid}>
            {defaultPartners.map((partner) => (
              <TouchableOpacity
                key={partner}
                style={[
                  styles.partnerChip,
                  selectedPartners.includes(partner) && styles.partnerChipActive,
                ]}
                onPress={() => togglePartner(partner)}
              >
                <Text
                  style={[
                    styles.partnerText,
                    selectedPartners.includes(partner) && styles.partnerTextActive,
                  ]}
                >
                  {partner}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </GlassCard>

        <GlassCard style={styles.section}>
          <Text style={styles.sectionTitle}>{t.addSession.submissions}</Text>
          <View style={styles.subsRow}>
            <View style={styles.subInput}>
              <Text style={[styles.subLabel, { color: Colors.dark.accentGreen }]}>
                {t.addSession.given}
              </Text>
              <View style={styles.subCounter}>
                <TouchableOpacity
                  style={styles.counterButton}
                  onPress={() => setSubsGiven(Math.max(0, parseInt(subsGiven) - 1).toString())}
                >
                  <Text style={styles.counterText}>−</Text>
                </TouchableOpacity>
                <Text style={styles.counterValue}>{subsGiven}</Text>
                <TouchableOpacity
                  style={styles.counterButton}
                  onPress={() => setSubsGiven((parseInt(subsGiven) + 1).toString())}
                >
                  <Text style={styles.counterText}>+</Text>
                </TouchableOpacity>
              </View>
            </View>
            <View style={styles.subDivider} />
            <View style={styles.subInput}>
              <Text style={[styles.subLabel, { color: Colors.dark.error }]}>{t.addSession.caught}</Text>
              <View style={styles.subCounter}>
                <TouchableOpacity
                  style={styles.counterButton}
                  onPress={() => setSubsCaught(Math.max(0, parseInt(subsCaught) - 1).toString())}
                >
                  <Text style={styles.counterText}>−</Text>
                </TouchableOpacity>
                <Text style={styles.counterValue}>{subsCaught}</Text>
                <TouchableOpacity
                  style={styles.counterButton}
                  onPress={() => setSubsCaught((parseInt(subsCaught) + 1).toString())}
                >
                  <Text style={styles.counterText}>+</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </GlassCard>

        <GlassCard style={styles.section}>
          <Text style={styles.sectionTitle}>{t.addSession.notes}</Text>
          <TextInput
            style={styles.notesInput}
            placeholder={t.addSession.optionalNotes}
            placeholderTextColor={Colors.dark.textMuted}
            value={notes}
            onChangeText={setNotes}
            multiline
            numberOfLines={4}
          />
        </GlassCard>

        <View style={styles.bottomPadding} />
      </ScrollView>
    </View>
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
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.dark.cardBorder,
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.dark.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: '700' as const,
    color: Colors.dark.text,
  },
  saveButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.dark.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
    padding: 16,
  },
  section: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600' as const,
    color: Colors.dark.textSecondary,
    marginBottom: 14,
  },
  dateRow: {
    flexDirection: 'row',
    gap: 12,
  },
  dateInput: {
    flex: 1,
  },
  dateLabel: {
    fontSize: 12,
    color: Colors.dark.textMuted,
    marginBottom: 6,
  },
  dateField: {
    backgroundColor: Colors.dark.surfaceLight,
    borderRadius: 12,
    padding: 14,
    fontSize: 16,
    color: Colors.dark.text,
    textAlign: 'center',
    fontWeight: '600' as const,
  },
  typeRow: {
    flexDirection: 'row',
    gap: 12,
  },
  typeButton: {
    flex: 1,
    paddingVertical: 16,
    borderRadius: 14,
    backgroundColor: Colors.dark.surfaceLight,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  typeActive: {
    backgroundColor: `${Colors.dark.gi}15`,
    borderColor: Colors.dark.gi,
  },
  typeButtonNoGi: {},
  typeActiveNoGi: {
    backgroundColor: `${Colors.dark.noGi}15`,
    borderColor: Colors.dark.noGi,
  },
  typeText: {
    fontSize: 16,
    fontWeight: '700' as const,
    color: Colors.dark.textSecondary,
  },
  typeTextActive: {
    color: Colors.dark.gi,
  },
  typeTextActiveNoGi: {
    color: Colors.dark.noGi,
  },
  durationGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 14,
  },
  durationButton: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: Colors.dark.surfaceLight,
  },
  durationActive: {
    backgroundColor: Colors.dark.accent,
  },
  durationText: {
    fontSize: 14,
    fontWeight: '600' as const,
    color: Colors.dark.textSecondary,
  },
  durationTextActive: {
    color: Colors.dark.background,
  },
  customDuration: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.dark.surfaceLight,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  customInput: {
    flex: 1,
    fontSize: 16,
    color: Colors.dark.text,
    fontWeight: '600' as const,
  },
  customLabel: {
    fontSize: 14,
    color: Colors.dark.textMuted,
  },
  partnersGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  partnerChip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: Colors.dark.surfaceLight,
  },
  partnerChipActive: {
    backgroundColor: Colors.dark.accentPurple,
  },
  partnerText: {
    fontSize: 14,
    fontWeight: '500' as const,
    color: Colors.dark.textSecondary,
  },
  partnerTextActive: {
    color: Colors.dark.text,
  },
  subsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  subInput: {
    flex: 1,
    alignItems: 'center',
  },
  subLabel: {
    fontSize: 13,
    fontWeight: '600' as const,
    marginBottom: 12,
  },
  subCounter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  counterButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.dark.surfaceLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  counterText: {
    fontSize: 24,
    fontWeight: '500' as const,
    color: Colors.dark.text,
  },
  counterValue: {
    fontSize: 32,
    fontWeight: '700' as const,
    color: Colors.dark.text,
    minWidth: 40,
    textAlign: 'center',
  },
  subDivider: {
    width: 1,
    height: 60,
    backgroundColor: Colors.dark.cardBorder,
    marginHorizontal: 20,
  },
  notesInput: {
    backgroundColor: Colors.dark.surfaceLight,
    borderRadius: 12,
    padding: 14,
    fontSize: 15,
    color: Colors.dark.text,
    minHeight: 100,
    textAlignVertical: 'top',
  },
  bottomPadding: {
    height: 40,
  },
});
