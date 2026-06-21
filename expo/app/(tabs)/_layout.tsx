import React, { useState, useCallback } from 'react';
import { View, StyleSheet } from 'react-native';
import { useRouter, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import FloatingDock from '@/components/FloatingDock';
import Colors from '@/constants/colors';

import DashboardScreen from './index';
import TrainingScreen from './training';
import VaultScreen from './vault';
import MindmapScreen from './mindmap';
import CoachScreen from './coach';
import ProfileScreen from './profile';

export default function TabLayout() {
  const [activeTab, setActiveTab] = useState('index');
  const insets = useSafeAreaInsets();

  const handleTabPress = useCallback((tab: string) => {
    setActiveTab(tab);
  }, []);

  const renderScreen = () => {
    switch (activeTab) {
      case 'index':
        return <DashboardScreen />;
      case 'training':
        return <TrainingScreen />;
      case 'vault':
        return <VaultScreen />;
      case 'mindmap':
        return <MindmapScreen />;
      case 'coach':
        return <CoachScreen />;
      case 'profile':
        return <ProfileScreen />;
      default:
        return <DashboardScreen />;
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={[styles.content, { paddingBottom: 96 + Math.max(insets.bottom, 10) }]}>
        {renderScreen()}
      </View>
      <FloatingDock activeTab={activeTab} onTabPress={handleTabPress} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.dark.background,
  },
  content: {
    flex: 1,
    paddingBottom: 100,
  },
});
