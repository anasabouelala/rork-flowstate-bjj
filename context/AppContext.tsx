import createContextHook from '@nkzw/create-context-hook';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, useEffect, useMemo } from 'react';
import { TrainingSession, Technique, UserProfile, ChatMessage, Strategy, MindmapNode, MindmapConnection } from '@/types';
import { mockUser, mockSessions, mockTechniques } from '@/mocks/data';

const STORAGE_KEYS = {
  sessions: 'flowstate_sessions',
  techniques: 'flowstate_techniques',
  user: 'flowstate_user',
  chatHistory: 'flowstate_chat',
  strategies: 'flowstate_strategies',
};

export const [AppProvider, useApp] = createContextHook(() => {
  const queryClient = useQueryClient();
  const [sessions, setSessions] = useState<TrainingSession[]>([]);
  const [techniques, setTechniques] = useState<Technique[]>([]);
  const [user, setUser] = useState<UserProfile>(mockUser);
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [strategies, setStrategies] = useState<Strategy[]>([]);

  const sessionsQuery = useQuery({
    queryKey: ['sessions'],
    queryFn: async () => {
      const stored = await AsyncStorage.getItem(STORAGE_KEYS.sessions);
      return stored ? JSON.parse(stored) : mockSessions;
    },
  });

  const techniquesQuery = useQuery({
    queryKey: ['techniques'],
    queryFn: async () => {
      const stored = await AsyncStorage.getItem(STORAGE_KEYS.techniques);
      return stored ? JSON.parse(stored) : mockTechniques;
    },
  });

  const userQuery = useQuery({
    queryKey: ['user'],
    queryFn: async () => {
      const stored = await AsyncStorage.getItem(STORAGE_KEYS.user);
      return stored ? JSON.parse(stored) : mockUser;
    },
  });

  const chatQuery = useQuery({
    queryKey: ['chatHistory'],
    queryFn: async () => {
      const stored = await AsyncStorage.getItem(STORAGE_KEYS.chatHistory);
      return stored ? JSON.parse(stored) : [];
    },
  });

  const strategiesQuery = useQuery({
    queryKey: ['strategies'],
    queryFn: async () => {
      const stored = await AsyncStorage.getItem(STORAGE_KEYS.strategies);
      return stored ? JSON.parse(stored) : [];
    },
  });

  useEffect(() => {
    if (sessionsQuery.data) setSessions(sessionsQuery.data);
  }, [sessionsQuery.data]);

  useEffect(() => {
    if (techniquesQuery.data) setTechniques(techniquesQuery.data);
  }, [techniquesQuery.data]);

  useEffect(() => {
    if (userQuery.data) setUser(userQuery.data);
  }, [userQuery.data]);

  useEffect(() => {
    if (chatQuery.data) setChatHistory(chatQuery.data);
  }, [chatQuery.data]);

  useEffect(() => {
    if (strategiesQuery.data) setStrategies(strategiesQuery.data);
  }, [strategiesQuery.data]);

  const syncSessionsMutation = useMutation({
    mutationFn: async (newSessions: TrainingSession[]) => {
      await AsyncStorage.setItem(STORAGE_KEYS.sessions, JSON.stringify(newSessions));
      return newSessions;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sessions'] });
    },
  });

  const syncTechniquesMutation = useMutation({
    mutationFn: async (newTechniques: Technique[]) => {
      await AsyncStorage.setItem(STORAGE_KEYS.techniques, JSON.stringify(newTechniques));
      return newTechniques;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['techniques'] });
    },
  });

  const syncUserMutation = useMutation({
    mutationFn: async (newUser: UserProfile) => {
      await AsyncStorage.setItem(STORAGE_KEYS.user, JSON.stringify(newUser));
      return newUser;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user'] });
    },
  });

  const syncChatMutation = useMutation({
    mutationFn: async (newChat: ChatMessage[]) => {
      await AsyncStorage.setItem(STORAGE_KEYS.chatHistory, JSON.stringify(newChat));
      return newChat;
    },
  });

  const syncStrategiesMutation = useMutation({
    mutationFn: async (newStrategies: Strategy[]) => {
      await AsyncStorage.setItem(STORAGE_KEYS.strategies, JSON.stringify(newStrategies));
      return newStrategies;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['strategies'] });
    },
  });

  const addSession = (session: TrainingSession) => {
    const updated = [session, ...sessions];
    setSessions(updated);
    syncSessionsMutation.mutate(updated);
  };

  const updateSession = (sessionId: string, updates: Partial<TrainingSession>) => {
    const updated = sessions.map((s) => (s.id === sessionId ? { ...s, ...updates } : s));
    setSessions(updated);
    syncSessionsMutation.mutate(updated);
  };

  const deleteSession = (sessionId: string) => {
    const updated = sessions.filter((s) => s.id !== sessionId);
    setSessions(updated);
    syncSessionsMutation.mutate(updated);
  };

  const addTechnique = (technique: Technique) => {
    const updated = [technique, ...techniques];
    setTechniques(updated);
    syncTechniquesMutation.mutate(updated);
  };

  const updateTechnique = (techId: string, updates: Partial<Technique>) => {
    const updated = techniques.map((t) => (t.id === techId ? { ...t, ...updates } : t));
    setTechniques(updated);
    syncTechniquesMutation.mutate(updated);
  };

  const deleteTechnique = (techId: string) => {
    const updated = techniques.filter((t) => t.id !== techId);
    setTechniques(updated);
    syncTechniquesMutation.mutate(updated);
  };

  const toggleFavorite = (techId: string) => {
    const updated = techniques.map((t) =>
      t.id === techId ? { ...t, isFavorite: !t.isFavorite } : t
    );
    setTechniques(updated);
    syncTechniquesMutation.mutate(updated);
  };

  const updateUser = (updates: Partial<UserProfile>) => {
    const updated = { ...user, ...updates };
    setUser(updated);
    syncUserMutation.mutate(updated);
  };

  const addChatMessage = (message: ChatMessage) => {
    const updated = [...chatHistory, message];
    setChatHistory(updated);
    syncChatMutation.mutate(updated);
  };

  const clearChatHistory = () => {
    setChatHistory([]);
    syncChatMutation.mutate([]);
  };

  const createStrategy = (name: string, description?: string) => {
    const newStrategy: Strategy = {
      id: Date.now().toString(),
      name,
      description,
      nodes: [],
      connections: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const updated = [newStrategy, ...strategies];
    setStrategies(updated);
    syncStrategiesMutation.mutate(updated);
    return newStrategy;
  };

  const updateStrategy = (strategyId: string, updates: Partial<Strategy>) => {
    const updated = strategies.map((s) =>
      s.id === strategyId ? { ...s, ...updates, updatedAt: new Date().toISOString() } : s
    );
    setStrategies(updated);
    syncStrategiesMutation.mutate(updated);
  };

  const deleteStrategy = (strategyId: string) => {
    const updated = strategies.filter((s) => s.id !== strategyId);
    setStrategies(updated);
    syncStrategiesMutation.mutate(updated);
  };

  const addNodeToStrategy = (strategyId: string, node: MindmapNode) => {
    const updated = strategies.map((s) => {
      if (s.id === strategyId) {
        return { ...s, nodes: [...s.nodes, node], updatedAt: new Date().toISOString() };
      }
      return s;
    });
    setStrategies(updated);
    syncStrategiesMutation.mutate(updated);
  };

  const updateNodePosition = (strategyId: string, nodeId: string, x: number, y: number) => {
    const updated = strategies.map((s) => {
      if (s.id === strategyId) {
        return {
          ...s,
          nodes: s.nodes.map((n) => (n.id === nodeId ? { ...n, x, y } : n)),
          updatedAt: new Date().toISOString(),
        };
      }
      return s;
    });
    setStrategies(updated);
    syncStrategiesMutation.mutate(updated);
  };

  const removeNodeFromStrategy = (strategyId: string, nodeId: string) => {
    const updated = strategies.map((s) => {
      if (s.id === strategyId) {
        return {
          ...s,
          nodes: s.nodes.filter((n) => n.id !== nodeId),
          connections: s.connections.filter((c) => c.fromNodeId !== nodeId && c.toNodeId !== nodeId),
          updatedAt: new Date().toISOString(),
        };
      }
      return s;
    });
    setStrategies(updated);
    syncStrategiesMutation.mutate(updated);
  };

  const addConnectionToStrategy = (strategyId: string, connection: MindmapConnection) => {
    const updated = strategies.map((s) => {
      if (s.id === strategyId) {
        const exists = s.connections.some(
          (c) => c.fromNodeId === connection.fromNodeId && c.toNodeId === connection.toNodeId
        );
        if (exists) return s;
        return { ...s, connections: [...s.connections, connection], updatedAt: new Date().toISOString() };
      }
      return s;
    });
    setStrategies(updated);
    syncStrategiesMutation.mutate(updated);
  };

  const removeConnectionFromStrategy = (strategyId: string, connectionId: string) => {
    const updated = strategies.map((s) => {
      if (s.id === strategyId) {
        return {
          ...s,
          connections: s.connections.filter((c) => c.id !== connectionId),
          updatedAt: new Date().toISOString(),
        };
      }
      return s;
    });
    setStrategies(updated);
    syncStrategiesMutation.mutate(updated);
  };

  const stats = useMemo(() => {
    const totalSessions = sessions.length;
    const totalDuration = sessions.reduce((acc, s) => acc + s.duration, 0);
    const totalSubs = sessions.reduce((acc, s) => acc + s.subsGiven, 0);
    const totalCaught = sessions.reduce((acc, s) => acc + s.subsCaught, 0);
    const avgIntensity = sessions.length
      ? sessions.reduce((acc, s) => acc + s.intensity, 0) / sessions.length
      : 0;

    return {
      totalSessions,
      totalDuration,
      totalSubs,
      totalCaught,
      avgIntensity,
      subRatio: totalCaught > 0 ? (totalSubs / totalCaught).toFixed(1) : totalSubs.toString(),
    };
  }, [sessions]);

  const isLoading = sessionsQuery.isLoading || techniquesQuery.isLoading || userQuery.isLoading || strategiesQuery.isLoading;

  return {
    sessions,
    techniques,
    user,
    chatHistory,
    strategies,
    stats,
    isLoading,
    addSession,
    updateSession,
    deleteSession,
    addTechnique,
    updateTechnique,
    deleteTechnique,
    toggleFavorite,
    updateUser,
    addChatMessage,
    clearChatHistory,
    createStrategy,
    updateStrategy,
    deleteStrategy,
    addNodeToStrategy,
    updateNodePosition,
    removeNodeFromStrategy,
    addConnectionToStrategy,
    removeConnectionFromStrategy,
  };
});
