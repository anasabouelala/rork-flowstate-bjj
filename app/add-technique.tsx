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
import { X, Check, Link, FileText } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Colors from '@/constants/colors';
import { useApp } from '@/context/AppContext';
import { useLanguage } from '@/context/LanguageContext';
import GlassCard from '@/components/GlassCard';
import { Technique, TechniqueCategory, TechniqueLevel } from '@/types';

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

export default function AddTechniqueScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { addTechnique } = useApp();
  const { t } = useLanguage();

  const [name, setName] = useState('');
  const [category, setCategory] = useState<TechniqueCategory>('guard');
  const [level, setLevel] = useState<TechniqueLevel>('beginner');
  const [resourceUrl, setResourceUrl] = useState('');
  const [notes, setNotes] = useState('');

  const handleSave = () => {
    if (!name.trim()) return;

    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }

    const technique: Technique = {
      id: Date.now().toString(),
      name: name.trim(),
      category,
      level,
      dateAdded: new Date().toISOString().split('T')[0],
      resourceUrl: resourceUrl.trim() || undefined,
      notes: notes.trim() || undefined,
      isFavorite: false,
    };

    addTechnique(technique);
    router.back();
  };

  const selectedCategoryColor = categories.find((c) => c.key === category)?.color || Colors.dark.accent;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.closeButton} onPress={() => router.back()}>
          <X size={22} color={Colors.dark.text} />
        </TouchableOpacity>
        <Text style={styles.title}>{t.addTechnique.addTechnique}</Text>
        <TouchableOpacity
          style={[styles.saveButton, !name.trim() && styles.saveButtonDisabled]}
          onPress={handleSave}
          disabled={!name.trim()}
        >
          <Check size={22} color={name.trim() ? Colors.dark.background : Colors.dark.textMuted} />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <GlassCard style={styles.section}>
          <Text style={styles.sectionTitle}>{t.addTechnique.techniqueName}</Text>
          <TextInput
            style={styles.nameInput}
            placeholder="e.g., Berimbolo, Darce Choke..."
            placeholderTextColor={Colors.dark.textMuted}
            value={name}
            onChangeText={setName}
            autoFocus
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
                  category === cat.key && { backgroundColor: `${cat.color}20`, borderColor: cat.color },
                ]}
                onPress={() => setCategory(cat.key)}
              >
                <View style={[styles.categoryDot, { backgroundColor: cat.color }]} />
                <Text
                  style={[
                    styles.categoryText,
                    category === cat.key && { color: cat.color },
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
                  level === lvl.key && { backgroundColor: `${lvl.color}20`, borderColor: lvl.color },
                ]}
                onPress={() => setLevel(lvl.key)}
              >
                <View style={[styles.levelDot, { backgroundColor: lvl.color }]} />
                <Text
                  style={[
                    styles.levelText,
                    level === lvl.key && { color: lvl.color },
                  ]}
                >
                  {t.vault[lvl.key]}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </GlassCard>

        <GlassCard style={styles.section}>
          <View style={styles.sectionHeader}>
            <Link size={18} color={selectedCategoryColor} />
            <Text style={styles.sectionTitle}>{t.addTechnique.resourceUrl}</Text>
          </View>
          <TextInput
            style={styles.urlInput}
            placeholder={t.addTechnique.youtubeOrInstagram}
            placeholderTextColor={Colors.dark.textMuted}
            value={resourceUrl}
            onChangeText={setResourceUrl}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
          />
        </GlassCard>

        <GlassCard style={styles.section}>
          <View style={styles.sectionHeader}>
            <FileText size={18} color={selectedCategoryColor} />
            <Text style={styles.sectionTitle}>{t.addTechnique.notes}</Text>
          </View>
          <TextInput
            style={styles.notesInput}
            placeholder={t.addTechnique.optionalNotes}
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
  saveButtonDisabled: {
    backgroundColor: Colors.dark.surfaceLight,
  },
  content: {
    flex: 1,
    padding: 16,
  },
  section: {
    marginBottom: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600' as const,
    color: Colors.dark.textSecondary,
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
  bottomPadding: {
    height: 40,
  },
});
