import React, { useState, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, Alert, Modal, TextInput, Platform } from 'react-native';
import { Plus, Calendar, X, Check, Trash2, Edit3 } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import Colors from '@/constants/colors';
import { useApp } from '@/context/AppContext';
import { useLanguage } from '@/context/LanguageContext';
import SessionCard from '@/components/SessionCard';
import GlassCard from '@/components/GlassCard';
import IntensitySlider from '@/components/IntensitySlider';
import { Entrance, PressableScale } from '@/components/motion';
import { Fonts } from '@/lib/typography';
import { TrainingSession, SessionType } from '@/types';
import { partners as defaultPartners } from '@/mocks/data';

type FilterType = 'all' | 'gi' | 'no-gi';

export default function TrainingScreen() {
  const { sessions, stats, isLoading, updateSession, deleteSession } = useApp();
  const { t, rtl } = useLanguage();
  const router = useRouter();
  const [filter, setFilter] = useState<FilterType>('all');
  const [refreshing, setRefreshing] = useState(false);
  const [editingSession, setEditingSession] = useState<TrainingSession | null>(null);
  const [showEditModal, setShowEditModal] = useState(false);

  const [editType, setEditType] = useState<SessionType>('gi');
  const [editIntensity, setEditIntensity] = useState(7);
  const [editDuration, setEditDuration] = useState('60');
  const [editNotes, setEditNotes] = useState('');
  const [editPartners, setEditPartners] = useState<string[]>([]);
  const [editSubsGiven, setEditSubsGiven] = useState('0');
  const [editSubsCaught, setEditSubsCaught] = useState('0');
  const [editDay, setEditDay] = useState('');
  const [editMonth, setEditMonth] = useState('');
  const [editYear, setEditYear] = useState('');

  const filteredSessions = useMemo(() => {
    if (filter === 'all') return sessions;
    return sessions.filter((s) => s.type === filter);
  }, [sessions, filter]);

  const onRefresh = async () => {
    setRefreshing(true);
    await new Promise((resolve) => setTimeout(resolve, 1000));
    setRefreshing(false);
  };

  const thisWeekSessions = useMemo(() => {
    const today = new Date();
    const weekAgo = new Date(today);
    weekAgo.setDate(weekAgo.getDate() - 7);
    return sessions.filter((s) => new Date(s.date) >= weekAgo);
  }, [sessions]);

  const handleEditSession = (session: TrainingSession) => {
    setEditingSession(session);
    setEditType(session.type);
    setEditIntensity(session.intensity);
    setEditDuration(session.duration.toString());
    setEditNotes(session.notes || '');
    setEditPartners(session.partners);
    setEditSubsGiven(session.subsGiven.toString());
    setEditSubsCaught(session.subsCaught.toString());
    
    const date = new Date(session.date);
    setEditDay(date.getDate().toString());
    setEditMonth((date.getMonth() + 1).toString());
    setEditYear(date.getFullYear().toString());
    
    setShowEditModal(true);
  };

  const handleDeleteSession = (session: TrainingSession) => {
    Alert.alert(
      t.common.delete,
      t.training.noSessionsYet,
      [
        { text: t.common.cancel, style: 'cancel' },
        {
          text: t.common.delete,
          style: 'destructive',
          onPress: () => {
            deleteSession(session.id);
            if (Platform.OS !== 'web') {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            }
          },
        },
      ]
    );
  };

  const handleSaveEdit = () => {
    if (!editingSession) return;

    const day = parseInt(editDay) || 1;
    const month = parseInt(editMonth) || 1;
    const year = parseInt(editYear) || new Date().getFullYear();
    const dateStr = `${year}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;

    updateSession(editingSession.id, {
      type: editType,
      intensity: editIntensity,
      duration: parseInt(editDuration) || 60,
      notes: editNotes.trim() || undefined,
      partners: editPartners,
      subsGiven: parseInt(editSubsGiven) || 0,
      subsCaught: parseInt(editSubsCaught) || 0,
      date: dateStr,
    });

    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }

    setShowEditModal(false);
    setEditingSession(null);
  };

  const togglePartner = (partner: string) => {
    if (Platform.OS !== 'web') {
      Haptics.selectionAsync();
    }
    setEditPartners((prev) =>
      prev.includes(partner)
        ? prev.filter((p) => p !== partner)
        : [...prev, partner]
    );
  };

  const durationOptions = [30, 45, 60, 75, 90, 120];

  return (
    <View style={styles.container}>
      <Entrance from="top">
        <View style={[styles.header, rtl && styles.headerRtl]}>
          <View style={rtl ? styles.headerTextRtl : undefined}>
            <Text style={[styles.title, rtl && styles.textRtl]}>{t.training.trainingLog}</Text>
            <Text style={[styles.subtitle, rtl && styles.textRtl]}>
              {thisWeekSessions.length} {t.training.sessionsThisWeek}
            </Text>
          </View>
          <PressableScale
            style={styles.addButton}
            onPress={() => router.push('/add-session')}
          >
            <Plus size={22} color={Colors.dark.onAccent} strokeWidth={2.5} />
          </PressableScale>
        </View>
      </Entrance>

      <ScrollView
        style={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={Colors.dark.accent}
          />
        }
      >
        <View style={[styles.filterSection, rtl && styles.filterSectionRtl]}>
          <View style={[styles.filterRow, rtl && styles.filterRowRtl]}>
            <TouchableOpacity
              style={[styles.filterButton, filter === 'all' && styles.filterActive]}
              onPress={() => setFilter('all')}
            >
              <Text style={[styles.filterText, filter === 'all' && styles.filterTextActive]}>
                {t.common.all}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.filterButton, filter === 'gi' && styles.filterActive]}
              onPress={() => setFilter('gi')}
            >
              <Text style={[styles.filterText, filter === 'gi' && styles.filterTextActive]}>
                {t.training.gi}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.filterButton, filter === 'no-gi' && styles.filterActive]}
              onPress={() => setFilter('no-gi')}
            >
              <Text style={[styles.filterText, filter === 'no-gi' && styles.filterTextActive]}>
                {t.training.noGi}
              </Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.sessionCount}>{filteredSessions.length} {t.common.sessions}</Text>
        </View>

        <View style={styles.sessionsList}>
          {filteredSessions.map((session, i) => (
            <Entrance key={session.id} index={i}>
              <SessionCard
                session={session}
                onPress={() => handleEditSession(session)}
                onEdit={() => handleEditSession(session)}
                onDelete={() => handleDeleteSession(session)}
              />
            </Entrance>
          ))}
        </View>

        {filteredSessions.length === 0 && (
          <Entrance from="scale">
            <View style={styles.emptyState}>
              <Calendar size={48} color={Colors.dark.textMuted} />
              <Text style={styles.emptyTitle}>{t.training.noSessionsYet}</Text>
              <Text style={styles.emptyText}>
                {t.training.logFirstSession}
              </Text>
            </View>
          </Entrance>
        )}

        <View style={styles.bottomPadding} />
      </ScrollView>

      <Modal visible={showEditModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <TouchableOpacity onPress={() => setShowEditModal(false)}>
                <X size={24} color={Colors.dark.text} />
              </TouchableOpacity>
              <Text style={styles.modalTitle}>{t.addSession.editSession}</Text>
              <TouchableOpacity onPress={handleSaveEdit}>
                <Check size={24} color={Colors.dark.accent} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalScroll} showsVerticalScrollIndicator={false}>
              <GlassCard style={styles.section}>
                <Text style={styles.sectionTitle}>{t.addSession.selectDate}</Text>
                <View style={styles.dateRow}>
                  <View style={styles.dateInput}>
                    <Text style={styles.dateLabel}>{t.addSession.day}</Text>
                    <TextInput
                      style={styles.dateField}
                      value={editDay}
                      onChangeText={setEditDay}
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
                      value={editMonth}
                      onChangeText={setEditMonth}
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
                      value={editYear}
                      onChangeText={setEditYear}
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
                    style={[styles.typeButton, editType === 'gi' && styles.typeActive]}
                    onPress={() => setEditType('gi')}
                  >
                    <Text style={[styles.typeText, editType === 'gi' && styles.typeTextActive]}>
                      {t.training.gi}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.typeButton, editType === 'no-gi' && styles.typeActiveNoGi]}
                    onPress={() => setEditType('no-gi')}
                  >
                    <Text style={[styles.typeText, editType === 'no-gi' && styles.typeTextActiveNoGi]}>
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
                      style={[styles.durationButton, editDuration === mins.toString() && styles.durationActive]}
                      onPress={() => setEditDuration(mins.toString())}
                    >
                      <Text style={[styles.durationText, editDuration === mins.toString() && styles.durationTextActive]}>
                        {mins}m
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </GlassCard>

              <GlassCard style={styles.section}>
                <IntensitySlider value={editIntensity} onChange={setEditIntensity} />
              </GlassCard>

              <GlassCard style={styles.section}>
                <Text style={styles.sectionTitle}>{t.addSession.partners}</Text>
                <View style={styles.partnersGrid}>
                  {defaultPartners.map((partner) => (
                    <TouchableOpacity
                      key={partner}
                      style={[styles.partnerChip, editPartners.includes(partner) && styles.partnerChipActive]}
                      onPress={() => togglePartner(partner)}
                    >
                      <Text style={[styles.partnerText, editPartners.includes(partner) && styles.partnerTextActive]}>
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
                    <Text style={[styles.subLabel, { color: Colors.dark.accentGreen }]}>{t.addSession.given}</Text>
                    <View style={styles.subCounter}>
                      <TouchableOpacity
                        style={styles.counterButton}
                        onPress={() => setEditSubsGiven(Math.max(0, parseInt(editSubsGiven) - 1).toString())}
                      >
                        <Text style={styles.counterText}>−</Text>
                      </TouchableOpacity>
                      <Text style={styles.counterValue}>{editSubsGiven}</Text>
                      <TouchableOpacity
                        style={styles.counterButton}
                        onPress={() => setEditSubsGiven((parseInt(editSubsGiven) + 1).toString())}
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
                        onPress={() => setEditSubsCaught(Math.max(0, parseInt(editSubsCaught) - 1).toString())}
                      >
                        <Text style={styles.counterText}>−</Text>
                      </TouchableOpacity>
                      <Text style={styles.counterValue}>{editSubsCaught}</Text>
                      <TouchableOpacity
                        style={styles.counterButton}
                        onPress={() => setEditSubsCaught((parseInt(editSubsCaught) + 1).toString())}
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
                  value={editNotes}
                  onChangeText={setEditNotes}
                  multiline
                  numberOfLines={3}
                />
              </GlassCard>

              <View style={styles.modalBottomPadding} />
            </ScrollView>
          </View>
        </View>
      </Modal>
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
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  headerRtl: {
    flexDirection: 'row-reverse',
  },
  headerTextRtl: {
    alignItems: 'flex-end',
  },
  title: {
    fontFamily: Fonts.display,
    fontSize: 32,
    color: Colors.dark.text,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  subtitle: {
    fontSize: 14,
    color: Colors.dark.textSecondary,
    marginTop: 2,
  },
  textRtl: {
    textAlign: 'right',
  },
  addButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.dark.accent,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Colors.dark.accent,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
  },
  filterSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  filterSectionRtl: {
    flexDirection: 'row-reverse',
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
  },
  filterRowRtl: {
    flexDirection: 'row-reverse',
  },
  filterButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: Colors.dark.surface,
  },
  filterActive: {
    backgroundColor: Colors.dark.accent,
  },
  filterText: {
    fontSize: 13,
    fontWeight: '600' as const,
    color: Colors.dark.textSecondary,
  },
  filterTextActive: {
    color: Colors.dark.onAccent,
  },
  sessionCount: {
    fontSize: 13,
    color: Colors.dark.textMuted,
  },
  sessionsList: {
    gap: 12,
  },
  emptyState: {
    alignItems: 'center',
    paddingTop: 60,
    paddingHorizontal: 40,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600' as const,
    color: Colors.dark.text,
    marginTop: 16,
  },
  emptyText: {
    fontSize: 14,
    color: Colors.dark.textSecondary,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
  },
  bottomPadding: {
    height: 40,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: Colors.dark.background,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: Colors.dark.cardBorder,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700' as const,
    color: Colors.dark.text,
  },
  modalScroll: {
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
    paddingVertical: 14,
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
  typeActiveNoGi: {
    backgroundColor: `${Colors.dark.noGi}15`,
    borderColor: Colors.dark.noGi,
  },
  typeText: {
    fontSize: 15,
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
  },
  durationButton: {
    paddingHorizontal: 16,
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
    color: Colors.dark.onAccent,
  },
  partnersGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  partnerChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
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
    marginBottom: 10,
  },
  subCounter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  counterButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.dark.surfaceLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  counterText: {
    fontSize: 22,
    fontWeight: '500' as const,
    color: Colors.dark.text,
  },
  counterValue: {
    fontSize: 28,
    fontWeight: '700' as const,
    color: Colors.dark.text,
    minWidth: 36,
    textAlign: 'center',
  },
  subDivider: {
    width: 1,
    height: 50,
    backgroundColor: Colors.dark.cardBorder,
    marginHorizontal: 16,
  },
  notesInput: {
    backgroundColor: Colors.dark.surfaceLight,
    borderRadius: 12,
    padding: 14,
    fontSize: 15,
    color: Colors.dark.text,
    minHeight: 80,
    textAlignVertical: 'top',
  },
  modalBottomPadding: {
    height: 40,
  },
});
