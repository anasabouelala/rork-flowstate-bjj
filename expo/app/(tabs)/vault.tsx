import React, { useState, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Modal, Platform, Alert } from 'react-native';
import { Plus, Search, BookOpen, X, Check } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import Colors from '@/constants/colors';
import { useApp } from '@/context/AppContext';
import { useLanguage } from '@/context/LanguageContext';
import TechniqueCard from '@/components/TechniqueCard';
import GlassCard from '@/components/GlassCard';
import { Entrance, PressableScale } from '@/components/motion';
import { Fonts } from '@/lib/typography';
import { TechniqueCategory, TechniqueLevel, Technique } from '@/types';

type FilterCategory = 'all' | TechniqueCategory | 'favorites';

const categories: { key: TechniqueCategory; label: string; color: string }[] = [
  { key: 'guard', label: 'Guard', color: Colors.dark.accent },
  { key: 'passing', label: 'Passing', color: Colors.dark.accentGreen },
  { key: 'submission', label: 'Submission', color: Colors.dark.error },
  { key: 'takedown', label: 'Takedown', color: Colors.dark.accentOrange },
  { key: 'escape', label: 'Escape', color: Colors.dark.accentPurple },
  { key: 'sweep', label: 'Sweep', color: Colors.dark.warning },
];

const levels: { key: TechniqueLevel; label: string; color: string }[] = [
  { key: 'beginner', label: 'Beginner', color: Colors.dark.accentGreen },
  { key: 'intermediate', label: 'Intermediate', color: Colors.dark.warning },
  { key: 'pro', label: 'Pro', color: Colors.dark.error },
];

export default function VaultScreen() {
  const { techniques, toggleFavorite, deleteTechnique, updateTechnique } = useApp();
  const { t, rtl } = useLanguage();
  const router = useRouter();
  const [filter, setFilter] = useState<FilterCategory>('all');
  const [search, setSearch] = useState('');
  
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingTechnique, setEditingTechnique] = useState<Technique | null>(null);
  const [editName, setEditName] = useState('');
  const [editCategory, setEditCategory] = useState<TechniqueCategory>('guard');
  const [editLevel, setEditLevel] = useState<TechniqueLevel>('beginner');
  const [editResourceUrl, setEditResourceUrl] = useState('');
  const [editNotes, setEditNotes] = useState('');

  const filterCategories: { key: FilterCategory; label: string }[] = [
    { key: 'all', label: t.common.all },
    { key: 'favorites', label: '❤️' },
    { key: 'guard', label: t.vault.guard },
    { key: 'passing', label: t.vault.passing },
    { key: 'submission', label: t.vault.submissions },
    { key: 'takedown', label: t.vault.takedowns },
    { key: 'escape', label: t.vault.escapes },
    { key: 'sweep', label: t.vault.sweeps },
  ];

  const filteredTechniques = useMemo(() => {
    let result = techniques;

    if (search) {
      result = result.filter((tech) =>
        tech.name.toLowerCase().includes(search.toLowerCase())
      );
    }

    if (filter === 'favorites') {
      result = result.filter((tech) => tech.isFavorite);
    } else if (filter !== 'all') {
      result = result.filter((tech) => tech.category === filter);
    }

    return result;
  }, [techniques, filter, search]);

  const handleEditTechnique = (technique: Technique) => {
    setEditingTechnique(technique);
    setEditName(technique.name);
    setEditCategory(technique.category);
    setEditLevel(technique.level || 'beginner');
    setEditResourceUrl(technique.resourceUrl || '');
    setEditNotes(technique.notes || '');
    setShowEditModal(true);
  };

  const handleSaveEdit = () => {
    if (!editingTechnique || !editName.trim()) return;

    updateTechnique(editingTechnique.id, {
      name: editName.trim(),
      category: editCategory,
      level: editLevel,
      resourceUrl: editResourceUrl.trim() || undefined,
      notes: editNotes.trim() || undefined,
    });

    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }

    setShowEditModal(false);
    setEditingTechnique(null);
  };

  const handleDeleteTechnique = (techId: string) => {
    Alert.alert(
      t.common.delete,
      t.vault.vaultEmpty,
      [
        { text: t.common.cancel, style: 'cancel' },
        {
          text: t.common.delete,
          style: 'destructive',
          onPress: () => {
            deleteTechnique(techId);
            if (Platform.OS !== 'web') {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            }
          },
        },
      ]
    );
  };

  const selectedCategoryColor = categories.find((c) => c.key === editCategory)?.color || Colors.dark.accent;

  return (
    <View style={styles.container}>
      <Entrance from="top">
        <View style={[styles.header, rtl && styles.headerRtl]}>
          <View style={rtl ? styles.headerTextRtl : undefined}>
            <Text style={[styles.title, rtl && styles.textRtl]}>{t.vault.technicalVault}</Text>
            <Text style={[styles.subtitle, rtl && styles.textRtl]}>
              {techniques.length} {t.vault.techniquesSaved}
            </Text>
          </View>
          <PressableScale
            style={styles.addButton}
            onPress={() => router.push('/add-technique')}
          >
            <Plus size={22} color={Colors.dark.onAccent} strokeWidth={2.5} />
          </PressableScale>
        </View>
      </Entrance>

      <View style={[styles.searchContainer, rtl && styles.searchContainerRtl]}>
        <Search size={18} color={Colors.dark.textMuted} />
        <TextInput
          style={[styles.searchInput, rtl && styles.searchInputRtl]}
          placeholder={t.vault.searchTechniques}
          placeholderTextColor={Colors.dark.textMuted}
          value={search}
          onChangeText={setSearch}
          textAlign={rtl ? 'right' : 'left'}
        />
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterScroll}
        contentContainerStyle={[styles.filterContainer, rtl && styles.filterContainerRtl]}
      >
        {filterCategories.map((cat) => (
          <TouchableOpacity
            key={cat.key}
            style={[styles.filterButton, filter === cat.key && styles.filterActive]}
            onPress={() => setFilter(cat.key)}
          >
            <Text style={[styles.filterText, filter === cat.key && styles.filterTextActive]}>
              {cat.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <ScrollView
        style={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.grid}>
          {filteredTechniques.map((technique, i) => (
            <View key={technique.id} style={styles.cardWrapper}>
              <Entrance index={i} from="scale">
                <TechniqueCard
                  technique={technique}
                  onToggleFavorite={() => toggleFavorite(technique.id)}
                  onDelete={() => handleDeleteTechnique(technique.id)}
                  onEdit={() => handleEditTechnique(technique)}
                />
              </Entrance>
            </View>
          ))}
        </View>

        {filteredTechniques.length === 0 && (
          <Entrance from="scale">
            <View style={styles.emptyState}>
              <BookOpen size={48} color={Colors.dark.textMuted} />
              <Text style={styles.emptyTitle}>
                {search ? t.vault.noResults : t.vault.vaultEmpty}
              </Text>
              <Text style={styles.emptyText}>
                {search
                  ? t.vault.tryDifferentSearch
                  : t.vault.addTechniquesFromYoutube}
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
              <Text style={styles.modalTitle}>{t.vault.editTechnique}</Text>
              <TouchableOpacity onPress={handleSaveEdit}>
                <Check size={24} color={Colors.dark.accent} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalScroll} showsVerticalScrollIndicator={false}>
              <GlassCard style={styles.section}>
                <Text style={styles.sectionTitle}>{t.addTechnique.techniqueName}</Text>
                <TextInput
                  style={styles.nameInput}
                  placeholder="e.g., Berimbolo, Darce Choke..."
                  placeholderTextColor={Colors.dark.textMuted}
                  value={editName}
                  onChangeText={setEditName}
                />
              </GlassCard>

              <GlassCard style={styles.section}>
                <Text style={styles.sectionTitle}>{t.addTechnique.category}</Text>
                <View style={styles.categoryGrid}>
                  {categories.map((cat) => (
                    <TouchableOpacity
                      key={cat.key}
                      style={[
                        styles.categoryButton,
                        editCategory === cat.key && { backgroundColor: `${cat.color}20`, borderColor: cat.color },
                      ]}
                      onPress={() => setEditCategory(cat.key)}
                    >
                      <View style={[styles.categoryDot, { backgroundColor: cat.color }]} />
                      <Text
                        style={[
                          styles.categoryText,
                          editCategory === cat.key && { color: cat.color },
                        ]}
                      >
                        {cat.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </GlassCard>

              <GlassCard style={styles.section}>
                <Text style={styles.sectionTitle}>{t.vault.level}</Text>
                <View style={styles.levelGrid}>
                  {levels.map((lvl) => (
                    <TouchableOpacity
                      key={lvl.key}
                      style={[
                        styles.levelButton,
                        editLevel === lvl.key && { backgroundColor: `${lvl.color}20`, borderColor: lvl.color },
                      ]}
                      onPress={() => setEditLevel(lvl.key)}
                    >
                      <View style={[styles.levelDot, { backgroundColor: lvl.color }]} />
                      <Text
                        style={[
                          styles.levelText,
                          editLevel === lvl.key && { color: lvl.color },
                        ]}
                      >
                        {t.vault[lvl.key]}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </GlassCard>

              <GlassCard style={styles.section}>
                <Text style={styles.sectionTitle}>{t.addTechnique.resourceUrl}</Text>
                <TextInput
                  style={styles.urlInput}
                  placeholder={t.addTechnique.youtubeOrInstagram}
                  placeholderTextColor={Colors.dark.textMuted}
                  value={editResourceUrl}
                  onChangeText={setEditResourceUrl}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="url"
                />
              </GlassCard>

              <GlassCard style={styles.section}>
                <Text style={styles.sectionTitle}>{t.addTechnique.notes}</Text>
                <TextInput
                  style={styles.notesInput}
                  placeholder={t.addTechnique.optionalNotes}
                  placeholderTextColor={Colors.dark.textMuted}
                  value={editNotes}
                  onChangeText={setEditNotes}
                  multiline
                  numberOfLines={4}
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
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.dark.surface,
    borderRadius: 14,
    marginHorizontal: 16,
    paddingHorizontal: 14,
    height: 48,
    gap: 10,
  },
  searchContainerRtl: {
    flexDirection: 'row-reverse',
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: Colors.dark.text,
  },
  searchInputRtl: {
    textAlign: 'right',
  },
  filterScroll: {
    marginTop: 16,
    maxHeight: 44,
  },
  filterContainer: {
    paddingHorizontal: 16,
    gap: 8,
    flexDirection: 'row',
  },
  filterContainerRtl: {
    flexDirection: 'row-reverse',
  },
  filterButton: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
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
  content: {
    flex: 1,
    marginTop: 16,
    paddingHorizontal: 16,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  cardWrapper: {
    width: '48.5%',
    marginBottom: 12,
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
  nameInput: {
    backgroundColor: Colors.dark.surfaceLight,
    borderRadius: 12,
    padding: 16,
    fontSize: 17,
    color: Colors.dark.text,
    fontWeight: '500' as const,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  categoryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: Colors.dark.surfaceLight,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  categoryDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  categoryText: {
    fontSize: 14,
    fontWeight: '600' as const,
    color: Colors.dark.textSecondary,
  },
  levelGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  levelButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: Colors.dark.surfaceLight,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  levelDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  levelText: {
    fontSize: 13,
    fontWeight: '600' as const,
    color: Colors.dark.textSecondary,
  },
  urlInput: {
    backgroundColor: Colors.dark.surfaceLight,
    borderRadius: 12,
    padding: 14,
    fontSize: 15,
    color: Colors.dark.text,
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
  modalBottomPadding: {
    height: 40,
  },
});
