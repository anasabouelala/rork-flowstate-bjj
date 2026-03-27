import createContextHook from '@nkzw/create-context-hook';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, useEffect, useCallback, useMemo } from 'react';
import { I18nManager, Platform } from 'react-native';
import { Language, translations, Translations, isRTL, languageNames } from '@/constants/translations';

const LANGUAGE_STORAGE_KEY = 'flowstate_language';

export const [LanguageProvider, useLanguage] = createContextHook(() => {
  const queryClient = useQueryClient();
  const [language, setLanguageState] = useState<Language>('en');

  const languageQuery = useQuery({
    queryKey: ['language'],
    queryFn: async () => {
      const stored = await AsyncStorage.getItem(LANGUAGE_STORAGE_KEY);
      return (stored as Language) || 'en';
    },
  });

  useEffect(() => {
    if (languageQuery.data) {
      setLanguageState(languageQuery.data);
    }
  }, [languageQuery.data]);

  const setLanguageMutation = useMutation({
    mutationFn: async (newLanguage: Language) => {
      await AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, newLanguage);
      return newLanguage;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['language'] });
    },
  });

  const setLanguage = useCallback((newLanguage: Language) => {
    setLanguageState(newLanguage);
    setLanguageMutation.mutate(newLanguage);
    
    const rtl = isRTL(newLanguage);
    if (Platform.OS !== 'web' && I18nManager.isRTL !== rtl) {
      I18nManager.allowRTL(rtl);
      I18nManager.forceRTL(rtl);
    }
  }, [setLanguageMutation]);

  const t: Translations = useMemo(() => {
    return translations[language];
  }, [language]);

  const rtl = useMemo(() => isRTL(language), [language]);

  const getLanguageName = useCallback((lang: Language) => {
    return languageNames[lang];
  }, []);

  return {
    language,
    setLanguage,
    t,
    rtl,
    isLoading: languageQuery.isLoading,
    getLanguageName,
    availableLanguages: ['en', 'fr', 'ar'] as Language[],
  };
});
