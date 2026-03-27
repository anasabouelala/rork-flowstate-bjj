import React, { useState, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Modal,
  TextInput,
  Dimensions,
  Alert,
  Platform,
  PanResponder,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import {
  Plus,
  Network,
  Trash2,
  X,
  ChevronRight,
  Layers,
  ZoomIn,
  ZoomOut,
  Move,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import Colors from '@/constants/colors';
import { useApp } from '@/context/AppContext';
import { useLanguage } from '@/context/LanguageContext';
import { useRouter } from 'expo-router';
import { Strategy, Technique, MindmapNode, TechniqueCategory } from '@/types';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const NODE_SIZE = 90;
const CANVAS_WIDTH = SCREEN_WIDTH * 3;
const CANVAS_HEIGHT = 1200;
const HORIZONTAL_OFFSET = 150;
const VERTICAL_OFFSET = 140;

const CATEGORY_COLORS: Record<TechniqueCategory, string> = {
  guard: Colors.dark.accent,
  passing: Colors.dark.accentGreen,
  submission: Colors.dark.error,
  takedown: Colors.dark.accentOrange,
  escape: Colors.dark.accentPurple,
  sweep: Colors.dark.warning,
};

const LEVEL_COLORS: Record<string, string> = {
  beginner: '#4CAF50',
  intermediate: '#FF9800',
  pro: '#E91E63',
};

export default function MindmapScreen() {
  const {
    strategies,
    techniques,
    createStrategy,
    deleteStrategy,
    addNodeToStrategy,
    removeNodeFromStrategy,
    addConnectionToStrategy,
    updateNodePosition,
  } = useApp();
  const { t, rtl } = useLanguage();
  const router = useRouter();

  const [selectedStrategyId, setSelectedStrategyId] = useState<string | null>(null);
  const [showNewStrategyModal, setShowNewStrategyModal] = useState(false);
  const [showAddNodeModal, setShowAddNodeModal] = useState(false);
  const [newStrategyName, setNewStrategyName] = useState('');
  const [newStrategyDesc, setNewStrategyDesc] = useState('');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [scale, setScale] = useState(1);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [dragOffset, setDragOffset] = useState<Record<string, { x: number; y: number }>>({});
  const [activeDragNodeId, setActiveDragNodeId] = useState<string | null>(null);

  const lastPanOffset = useRef({ x: 0, y: 0 });

  const currentStrategy = useMemo(() => {
    if (!selectedStrategyId) return null;
    return strategies.find((s) => s.id === selectedStrategyId) || null;
  }, [selectedStrategyId, strategies]);

  const canvasPanResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, gs) => Math.abs(gs.dx) > 5 || Math.abs(gs.dy) > 5,
      onPanResponderGrant: () => {
        lastPanOffset.current = { ...panOffset };
      },
      onPanResponderMove: (_, gs) => {
        setPanOffset({
          x: lastPanOffset.current.x + gs.dx,
          y: lastPanOffset.current.y + gs.dy,
        });
      },
      onPanResponderRelease: () => {},
    })
  ).current;

  const handleZoomIn = useCallback(() => {
    setScale((prev) => Math.min(prev + 0.2, 2.5));
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  }, []);

  const handleZoomOut = useCallback(() => {
    setScale((prev) => Math.max(prev - 0.2, 0.3));
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  }, []);

  const handleResetView = useCallback(() => {
    setScale(1);
    setPanOffset({ x: 0, y: 0 });
    lastPanOffset.current = { x: 0, y: 0 };
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
  }, []);

  const handleCreateStrategy = useCallback(() => {
    if (!newStrategyName.trim()) {
      Alert.alert(t.common.error, t.mindmap.strategyName);
      return;
    }
    const strategy = createStrategy(newStrategyName.trim(), newStrategyDesc.trim() || undefined);
    setSelectedStrategyId(strategy.id);
    setNewStrategyName('');
    setNewStrategyDesc('');
    setShowNewStrategyModal(false);
    setSelectedNodeId(null);
    setDragOffset({});
    setPanOffset({ x: 0, y: 0 });
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  }, [newStrategyName, newStrategyDesc, createStrategy, t]);

  const handleDeleteStrategy = useCallback(
    (strategyId: string) => {
      Alert.alert(t.mindmap.deleteStrategy, t.mindmap.confirmDeleteStrategy, [
        { text: t.common.cancel, style: 'cancel' },
        {
          text: t.common.delete,
          style: 'destructive',
          onPress: () => {
            deleteStrategy(strategyId);
            if (selectedStrategyId === strategyId) {
              setSelectedStrategyId(null);
              setDragOffset({});
            }
          },
        },
      ]);
    },
    [deleteStrategy, selectedStrategyId, t]
  );

  const canCreateNode = useMemo(() => {
    if (!currentStrategy) return false;
    if (currentStrategy.nodes.length === 0) return true;
    return selectedNodeId !== null;
  }, [currentStrategy, selectedNodeId]);

  const handleAddNode = useCallback(
    (technique: Technique) => {
      if (!currentStrategy) return;

      const existingNode = currentStrategy.nodes.find((n) => n.techniqueId === technique.id);
      if (existingNode) {
        Alert.alert(t.mindmap.alreadyAdded, t.mindmap.alreadyAdded);
        return;
      }

      const nodeId = `node_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      let newX: number;
      let newY: number;

      if (currentStrategy.nodes.length === 0) {
        newX = CANVAS_WIDTH / 2;
        newY = 150;
      } else if (selectedNodeId) {
        const parentNode = currentStrategy.nodes.find((n) => n.id === selectedNodeId);
        if (parentNode) {
          const parentX = dragOffset[parentNode.id]?.x ?? parentNode.x;
          const parentY = dragOffset[parentNode.id]?.y ?? parentNode.y;
          
          const existingChildren = currentStrategy.connections.filter(
            (c) => c.fromNodeId === selectedNodeId
          ).length;
          
          const offsetDirection = existingChildren % 2 === 0 ? 1 : -1;
          const offsetMultiplier = Math.floor(existingChildren / 2) + 1;
          
          newX = parentX + offsetDirection * HORIZONTAL_OFFSET * offsetMultiplier;
          newY = parentY + VERTICAL_OFFSET;
        } else {
          newX = CANVAS_WIDTH / 2 + Math.random() * 100 - 50;
          newY = 150 + currentStrategy.nodes.length * 80;
        }
      } else {
        newX = CANVAS_WIDTH / 2 + Math.random() * 100 - 50;
        newY = 150 + currentStrategy.nodes.length * 80;
      }

      const node: MindmapNode = {
        id: nodeId,
        techniqueId: technique.id,
        x: newX,
        y: newY,
        label: technique.name,
        category: technique.category,
      };

      addNodeToStrategy(currentStrategy.id, node);

      if (selectedNodeId && currentStrategy.nodes.length > 0) {
        const connectionId = `conn_${Date.now()}`;
        addConnectionToStrategy(currentStrategy.id, {
          id: connectionId,
          fromNodeId: selectedNodeId,
          toNodeId: nodeId,
        });
      }

      setSelectedNodeId(nodeId);
      setShowAddNodeModal(false);

      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    },
    [currentStrategy, addNodeToStrategy, addConnectionToStrategy, selectedNodeId, dragOffset, t]
  );

  const handleNodePress = useCallback(
    (nodeId: string) => {
      if (selectedNodeId === nodeId) {
        setSelectedNodeId(null);
      } else {
        setSelectedNodeId(nodeId);
        if (Platform.OS !== 'web') {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }
      }
    },
    [selectedNodeId]
  );

  const handleRemoveNode = useCallback(
    (nodeId: string) => {
      if (!currentStrategy) return;
      Alert.alert(t.common.delete, t.mindmap.removeNode, [
        { text: t.common.cancel, style: 'cancel' },
        {
          text: t.common.delete,
          style: 'destructive',
          onPress: () => {
            removeNodeFromStrategy(currentStrategy.id, nodeId);
            setSelectedNodeId(null);
            setDragOffset((prev) => {
              const updated = { ...prev };
              delete updated[nodeId];
              return updated;
            });
          },
        },
      ]);
    },
    [currentStrategy, removeNodeFromStrategy, t]
  );

  const createNodePanResponder = useCallback(
    (nodeId: string, initialX: number, initialY: number) => {
      let startX = dragOffset[nodeId]?.x ?? initialX;
      let startY = dragOffset[nodeId]?.y ?? initialY;
      let isDragging = false;
      let lastTapTime = 0;

      return PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, gs) => Math.abs(gs.dx) > 3 || Math.abs(gs.dy) > 3,
        onPanResponderGrant: () => {
          startX = dragOffset[nodeId]?.x ?? initialX;
          startY = dragOffset[nodeId]?.y ?? initialY;
          isDragging = false;
          setActiveDragNodeId(nodeId);
        },
        onPanResponderMove: (_, gs) => {
          if (Math.abs(gs.dx) > 3 || Math.abs(gs.dy) > 3) {
            isDragging = true;
          }
          const newX = startX + gs.dx / scale;
          const newY = startY + gs.dy / scale;
          setDragOffset((prev) => ({
            ...prev,
            [nodeId]: { x: newX, y: newY },
          }));
        },
        onPanResponderRelease: (_, gs) => {
          setActiveDragNodeId(null);
          if (isDragging) {
            const finalX = startX + gs.dx / scale;
            const finalY = startY + gs.dy / scale;
            setDragOffset((prev) => ({
              ...prev,
              [nodeId]: { x: finalX, y: finalY },
            }));
            if (currentStrategy) {
              updateNodePosition(currentStrategy.id, nodeId, finalX, finalY);
            }
            if (Platform.OS !== 'web') {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            }
          } else {
            const now = Date.now();
            if (now - lastTapTime > 300) {
              handleNodePress(nodeId);
            }
            lastTapTime = now;
          }
        },
      });
    },
    [dragOffset, scale, currentStrategy, updateNodePosition, handleNodePress]
  );

  const getNodePosition = useCallback(
    (node: MindmapNode) => {
      return dragOffset[node.id] ?? { x: node.x, y: node.y };
    },
    [dragOffset]
  );

  const getCurvedPath = useCallback((x1: number, y1: number, x2: number, y2: number) => {
    const startY = y1 + NODE_SIZE / 2;
    const endY = y2 - NODE_SIZE / 2;
    const midY = (startY + endY) / 2;
    return `M ${x1} ${startY} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${endY}`;
  }, []);

  const renderStrategyList = () => (
    <ScrollView style={styles.listContainer} showsVerticalScrollIndicator={false}>
      <View style={[styles.header, rtl && styles.headerRtl]}>
        <View style={styles.headerIcon}>
          <Network size={28} color={Colors.dark.accent} />
        </View>
        <View style={rtl ? styles.headerTextRtl : undefined}>
          <Text style={[styles.title, rtl && styles.textRtl]}>{t.mindmap.strategyMaps}</Text>
          <Text style={[styles.subtitle, rtl && styles.textRtl]}>{t.mindmap.buildGamePlan}</Text>
        </View>
      </View>

      <TouchableOpacity
        style={styles.createButton}
        onPress={() => setShowNewStrategyModal(true)}
        activeOpacity={0.8}
      >
        <LinearGradient
          colors={[Colors.dark.accent, Colors.dark.gradient.end]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.createButtonGradient}
        >
          <Plus size={24} color={Colors.dark.background} />
          <Text style={styles.createButtonText}>{t.mindmap.newStrategy}</Text>
        </LinearGradient>
      </TouchableOpacity>

      {strategies.length === 0 ? (
        <View style={styles.emptyState}>
          <View style={styles.emptyIconContainer}>
            <Layers size={48} color={Colors.dark.accent} />
          </View>
          <Text style={styles.emptyTitle}>{t.mindmap.noStrategiesYet}</Text>
          <Text style={styles.emptyText}>{t.mindmap.createFirstStrategy}</Text>
        </View>
      ) : (
        <View style={styles.strategiesList}>
          {strategies.map((strategy, index) => (
            <TouchableOpacity
              key={strategy.id}
              onPress={() => {
                setSelectedStrategyId(strategy.id);
                setSelectedNodeId(null);
                setScale(1);
                setPanOffset({ x: 0, y: 0 });
                setDragOffset({});
              }}
              activeOpacity={0.8}
            >
              <View style={styles.strategyCardWrapper}>
                <LinearGradient
                  colors={[
                    `${Object.values(CATEGORY_COLORS)[index % Object.values(CATEGORY_COLORS).length]}15`,
                    'transparent',
                  ]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.strategyCardGradient}
                >
                  <View style={[styles.strategyCard, rtl && styles.strategyCardRtl]}>
                    <View style={styles.strategyIconContainer}>
                      <Network
                        size={24}
                        color={Object.values(CATEGORY_COLORS)[index % Object.values(CATEGORY_COLORS).length]}
                      />
                    </View>
                    <View style={[styles.strategyInfo, rtl && styles.strategyInfoRtl]}>
                      <Text style={[styles.strategyName, rtl && styles.textRtl]}>{strategy.name}</Text>
                      {strategy.description && (
                        <Text style={[styles.strategyDesc, rtl && styles.textRtl]} numberOfLines={1}>
                          {strategy.description}
                        </Text>
                      )}
                      <View style={[styles.strategyMeta, rtl && styles.strategyMetaRtl]}>
                        <View style={styles.metaBadge}>
                          <Text style={styles.metaBadgeText}>
                            {strategy.nodes.length} {t.common.techniques}
                          </Text>
                        </View>
                      </View>
                    </View>
                    <View style={[styles.strategyActions, rtl && styles.strategyActionsRtl]}>
                      <TouchableOpacity
                        onPress={() => handleDeleteStrategy(strategy.id)}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                        style={styles.deleteButton}
                      >
                        <Trash2 size={18} color={Colors.dark.error} />
                      </TouchableOpacity>
                      <ChevronRight
                        size={20}
                        color={Colors.dark.textMuted}
                        style={rtl ? { transform: [{ rotate: '180deg' }] } : undefined}
                      />
                    </View>
                  </View>
                </LinearGradient>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      )}

      <View style={styles.bottomPadding} />
    </ScrollView>
  );

  const renderMindMap = () => {
    if (!currentStrategy) return null;

    const hasNodes = currentStrategy.nodes.length > 0;

    return (
      <View style={styles.canvasContainer}>
        <View style={styles.canvasHeader}>
          <TouchableOpacity
            onPress={() => {
              setSelectedStrategyId(null);
              setSelectedNodeId(null);
              setDragOffset({});
            }}
            style={styles.backButton}
          >
            <X size={24} color={Colors.dark.text} />
          </TouchableOpacity>
          <View style={styles.canvasTitle}>
            <Text style={styles.canvasTitleText} numberOfLines={1}>
              {currentStrategy.name}
            </Text>
            <Text style={styles.canvasSubtitle}>
              {currentStrategy.nodes.length} {t.common.techniques}
            </Text>
          </View>
          <TouchableOpacity
            style={[styles.addNodeButton, !canCreateNode && styles.addNodeButtonDisabled]}
            onPress={() => setShowAddNodeModal(true)}
            disabled={!canCreateNode}
          >
            <Plus size={20} color={canCreateNode ? Colors.dark.background : Colors.dark.textMuted} />
          </TouchableOpacity>
        </View>

        {selectedNodeId && (
          <View style={styles.selectedNodeBar}>
            <Text style={styles.selectedNodeText}>{t.mindmap.nodeSelectedAddLinked}</Text>
            <View style={styles.selectedNodeActions}>
              <TouchableOpacity
                style={styles.selectedNodeAction}
                onPress={() => handleRemoveNode(selectedNodeId)}
              >
                <Trash2 size={18} color={Colors.dark.error} />
              </TouchableOpacity>
              <TouchableOpacity style={styles.selectedNodeAction} onPress={() => setSelectedNodeId(null)}>
                <X size={18} color={Colors.dark.textMuted} />
              </TouchableOpacity>
            </View>
          </View>
        )}

        {hasNodes && (
          <View style={styles.zoomControls}>
            <TouchableOpacity style={styles.zoomButton} onPress={handleZoomIn}>
              <ZoomIn size={20} color={Colors.dark.text} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.zoomButton} onPress={handleZoomOut}>
              <ZoomOut size={20} color={Colors.dark.text} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.zoomButton} onPress={handleResetView}>
              <Move size={20} color={Colors.dark.text} />
            </TouchableOpacity>
            <Text style={styles.zoomText}>{Math.round(scale * 100)}%</Text>
          </View>
        )}

        <View style={styles.mindMapWrapper}>
          {!hasNodes ? (
            <TouchableOpacity
              style={styles.emptyCanvas}
              onPress={() => setShowAddNodeModal(true)}
              activeOpacity={0.8}
            >
              <View style={styles.emptyCanvasContent}>
                <Plus size={32} color={Colors.dark.accent} />
                <Text style={styles.emptyCanvasText}>{t.mindmap.tapToAddTechniques}</Text>
              </View>
            </TouchableOpacity>
          ) : (
            <View
              style={[
                styles.canvasScrollArea,
                {
                  transform: [
                    { translateX: panOffset.x },
                    { translateY: panOffset.y },
                    { scale: scale },
                  ],
                },
              ]}
              {...canvasPanResponder.panHandlers}
            >
              <View style={[styles.mindMapCanvas, { width: CANVAS_WIDTH, height: CANVAS_HEIGHT }]}>
                <Svg
                  style={StyleSheet.absoluteFill}
                  width={CANVAS_WIDTH}
                  height={CANVAS_HEIGHT}
                  pointerEvents="none"
                >
                  {currentStrategy.connections.map((conn) => {
                    const fromNode = currentStrategy.nodes.find((n) => n.id === conn.fromNodeId);
                    const toNode = currentStrategy.nodes.find((n) => n.id === conn.toNodeId);
                    if (!fromNode || !toNode) return null;

                    const fromPos = getNodePosition(fromNode);
                    const toPos = getNodePosition(toNode);

                    return (
                      <Path
                        key={conn.id}
                        d={getCurvedPath(fromPos.x, fromPos.y, toPos.x, toPos.y)}
                        stroke={Colors.dark.accent}
                        strokeWidth={2.5}
                        strokeLinecap="round"
                        fill="none"
                        opacity={0.7}
                      />
                    );
                  })}
                </Svg>

                {currentStrategy.nodes.map((node) => {
                  const pos = getNodePosition(node);
                  const technique = techniques.find((t) => t.id === node.techniqueId);
                  const levelColor = technique
                    ? LEVEL_COLORS[technique.level] || LEVEL_COLORS.beginner
                    : LEVEL_COLORS.beginner;
                  const isSelected = selectedNodeId === node.id;
                  const isDragging = activeDragNodeId === node.id;

                  const nodePanResponder = createNodePanResponder(node.id, node.x, node.y);

                  return (
                    <View
                      key={node.id}
                      style={[
                        styles.nodeContainer,
                        {
                          left: pos.x - NODE_SIZE / 2,
                          top: pos.y - NODE_SIZE / 2,
                          zIndex: isDragging ? 100 : isSelected ? 50 : 1,
                        },
                      ]}
                      {...nodePanResponder.panHandlers}
                    >
                      <View
                        style={[
                          styles.nodeCircle,
                          {
                            borderColor: isSelected ? Colors.dark.accent : levelColor,
                            backgroundColor: isSelected ? `${Colors.dark.accent}30` : `${levelColor}25`,
                            shadowColor: isSelected ? Colors.dark.accent : levelColor,
                            shadowOpacity: isSelected ? 0.6 : 0.3,
                          },
                        ]}
                      >
                        <Text
                          style={[styles.nodeText, { color: isSelected ? '#fff' : Colors.dark.text }]}
                          numberOfLines={3}
                          adjustsFontSizeToFit
                          minimumFontScale={0.6}
                        >
                          {node.label}
                        </Text>
                      </View>
                      {isSelected && (
                        <View style={[styles.nodeSelectedIndicator, { backgroundColor: Colors.dark.accent }]} />
                      )}
                    </View>
                  );
                })}
              </View>
            </View>
          )}
        </View>

        {!hasNodes && (
          <View style={styles.instructionBanner}>
            <Text style={styles.instructionText}>Tap the + button to add your first technique</Text>
            <View style={styles.levelLegend}>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: LEVEL_COLORS.beginner }]} />
                <Text style={styles.legendText}>Beginner</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: LEVEL_COLORS.intermediate }]} />
                <Text style={styles.legendText}>Intermediate</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: LEVEL_COLORS.pro }]} />
                <Text style={styles.legendText}>Pro</Text>
              </View>
            </View>
          </View>
        )}

        {hasNodes && !selectedNodeId && (
          <View style={styles.instructionBanner}>
            <Text style={styles.instructionText}>
              Select a node to add connected techniques or drag to reposition
            </Text>
          </View>
        )}
      </View>
    );
  };

  const renderNewStrategyModal = () => (
    <Modal visible={showNewStrategyModal} transparent animationType="fade">
      <View style={styles.modalOverlay}>
        {Platform.OS !== 'web' ? (
          <BlurView intensity={20} tint="dark" style={StyleSheet.absoluteFill} />
        ) : (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.7)' }]} />
        )}
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{t.mindmap.newStrategy}</Text>
            <TouchableOpacity onPress={() => setShowNewStrategyModal(false)}>
              <X size={24} color={Colors.dark.text} />
            </TouchableOpacity>
          </View>

          <TextInput
            style={[styles.input, rtl && styles.inputRtl]}
            placeholder={t.mindmap.strategyName}
            placeholderTextColor={Colors.dark.textMuted}
            value={newStrategyName}
            onChangeText={setNewStrategyName}
            textAlign={rtl ? 'right' : 'left'}
          />

          <TextInput
            style={[styles.input, styles.inputMultiline, rtl && styles.inputRtl]}
            placeholder={t.mindmap.descriptionOptional}
            placeholderTextColor={Colors.dark.textMuted}
            value={newStrategyDesc}
            onChangeText={setNewStrategyDesc}
            multiline
            numberOfLines={3}
            textAlign={rtl ? 'right' : 'left'}
          />

          <TouchableOpacity style={styles.submitButton} onPress={handleCreateStrategy}>
            <LinearGradient
              colors={[Colors.dark.accent, Colors.dark.gradient.end]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.submitButtonGradient}
            >
              <Text style={styles.submitButtonText}>{t.mindmap.createStrategy}</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );

  const renderAddNodeModal = () => (
    <Modal visible={showAddNodeModal} transparent animationType="slide">
      <View style={styles.modalOverlay}>
        <View style={styles.addNodeModal}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{t.mindmap.addTechnique}</Text>
            <TouchableOpacity onPress={() => setShowAddNodeModal(false)}>
              <X size={24} color={Colors.dark.text} />
            </TouchableOpacity>
          </View>

          {selectedNodeId && currentStrategy && (
            <View style={styles.linkingInfo}>
              <Text style={styles.linkingText}>
                New technique will be linked to: {currentStrategy.nodes.find((n) => n.id === selectedNodeId)?.label}
              </Text>
            </View>
          )}

          <ScrollView style={styles.techniquesList} showsVerticalScrollIndicator={false}>
            {techniques.length === 0 ? (
              <View style={styles.noTechniquesContainer}>
                <Layers size={40} color={Colors.dark.textMuted} />
                <Text style={styles.noTechniquesTitle}>{t.mindmap.noTechniquesInVault}</Text>
                <Text style={styles.noTechniquesText}>{t.mindmap.addTechniquesFirst}</Text>
                <TouchableOpacity
                  style={styles.goToVaultButton}
                  onPress={() => {
                    setShowAddNodeModal(false);
                    router.push('/(tabs)/vault');
                  }}
                >
                  <Text style={styles.goToVaultButtonText}>{t.mindmap.goToVault}</Text>
                </TouchableOpacity>
              </View>
            ) : (
              techniques.map((technique) => {
                const isAdded = currentStrategy?.nodes.some((n) => n.techniqueId === technique.id);
                const categoryColor = CATEGORY_COLORS[technique.category];
                const levelColor = LEVEL_COLORS[technique.level] || LEVEL_COLORS.beginner;
                return (
                  <TouchableOpacity
                    key={technique.id}
                    style={[styles.techniqueItem, isAdded && styles.techniqueItemDisabled]}
                    onPress={() => !isAdded && handleAddNode(technique)}
                    disabled={isAdded}
                  >
                    <View style={[styles.techniqueColorBar, { backgroundColor: categoryColor }]} />
                    <View style={styles.techniqueContent}>
                      <Text style={[styles.techniqueName, rtl && styles.textRtl]}>{technique.name}</Text>
                      <View style={styles.techniqueMetaRow}>
                        <Text style={styles.techniqueCategory}>{technique.category}</Text>
                        <View style={[styles.levelBadge, { backgroundColor: `${levelColor}30` }]}>
                          <View style={[styles.levelDot, { backgroundColor: levelColor }]} />
                          <Text style={[styles.levelText, { color: levelColor }]}>{technique.level}</Text>
                        </View>
                      </View>
                    </View>
                    {isAdded && <Text style={styles.addedBadge}>{t.mindmap.added}</Text>}
                  </TouchableOpacity>
                );
              })
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );

  return (
    <View style={styles.container}>
      {selectedStrategyId ? renderMindMap() : renderStrategyList()}
      {renderNewStrategyModal()}
      {renderAddNodeModal()}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.dark.background,
  },
  listContainer: {
    flex: 1,
    paddingHorizontal: 20,
  },
  header: {
    marginTop: 20,
    marginBottom: 28,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  headerRtl: {
    flexDirection: 'row-reverse',
  },
  headerIcon: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: `${Colors.dark.accent}15`,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextRtl: {
    alignItems: 'flex-end',
  },
  title: {
    fontSize: 28,
    fontWeight: '700' as const,
    color: Colors.dark.text,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 15,
    color: Colors.dark.textSecondary,
    marginTop: 2,
  },
  textRtl: {
    textAlign: 'right',
  },
  createButton: {
    marginBottom: 24,
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: Colors.dark.accent,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
  },
  createButtonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 18,
    gap: 10,
  },
  createButtonText: {
    fontSize: 17,
    fontWeight: '600' as const,
    color: Colors.dark.background,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyIconContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: `${Colors.dark.accent}10`,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  emptyTitle: {
    fontSize: 22,
    fontWeight: '700' as const,
    color: Colors.dark.text,
  },
  emptyText: {
    fontSize: 15,
    color: Colors.dark.textSecondary,
    textAlign: 'center',
    marginTop: 10,
    paddingHorizontal: 40,
    lineHeight: 22,
  },
  strategiesList: {
    gap: 14,
    paddingBottom: 120,
  },
  strategyCardWrapper: {
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.dark.cardBorder,
    backgroundColor: Colors.dark.surface,
  },
  strategyCardGradient: {
    padding: 16,
  },
  strategyCard: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  strategyCardRtl: {
    flexDirection: 'row-reverse',
  },
  strategyIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: Colors.dark.surfaceLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  strategyInfo: {
    flex: 1,
    marginLeft: 14,
  },
  strategyInfoRtl: {
    marginLeft: 0,
    marginRight: 14,
    alignItems: 'flex-end',
  },
  strategyName: {
    fontSize: 17,
    fontWeight: '600' as const,
    color: Colors.dark.text,
  },
  strategyDesc: {
    fontSize: 13,
    color: Colors.dark.textSecondary,
    marginTop: 2,
  },
  strategyMeta: {
    flexDirection: 'row',
    marginTop: 10,
    gap: 8,
  },
  strategyMetaRtl: {
    flexDirection: 'row-reverse',
  },
  metaBadge: {
    backgroundColor: Colors.dark.surfaceLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  metaBadgeText: {
    fontSize: 11,
    color: Colors.dark.textMuted,
    fontWeight: '500' as const,
  },
  strategyActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  strategyActionsRtl: {
    flexDirection: 'row-reverse',
  },
  deleteButton: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: `${Colors.dark.error}15`,
    alignItems: 'center',
    justifyContent: 'center',
  },
  canvasContainer: {
    flex: 1,
  },
  canvasHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.dark.cardBorder,
    backgroundColor: Colors.dark.surface,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: Colors.dark.surfaceLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  canvasTitle: {
    flex: 1,
    marginHorizontal: 14,
  },
  canvasTitleText: {
    fontSize: 18,
    fontWeight: '700' as const,
    color: Colors.dark.text,
  },
  canvasSubtitle: {
    fontSize: 12,
    color: Colors.dark.textMuted,
    marginTop: 2,
  },
  addNodeButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: Colors.dark.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addNodeButtonDisabled: {
    backgroundColor: Colors.dark.surfaceLight,
  },
  selectedNodeBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: `${Colors.dark.accent}15`,
    borderBottomWidth: 1,
    borderBottomColor: Colors.dark.cardBorder,
  },
  selectedNodeText: {
    fontSize: 13,
    color: Colors.dark.accent,
    fontWeight: '500' as const,
    flex: 1,
  },
  selectedNodeActions: {
    flexDirection: 'row',
    gap: 8,
  },
  selectedNodeAction: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: Colors.dark.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomControls: {
    position: 'absolute',
    right: 16,
    top: 140,
    backgroundColor: Colors.dark.surface,
    borderRadius: 12,
    padding: 8,
    gap: 8,
    zIndex: 100,
    borderWidth: 1,
    borderColor: Colors.dark.cardBorder,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  zoomButton: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: Colors.dark.surfaceLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomText: {
    fontSize: 10,
    color: Colors.dark.textMuted,
    textAlign: 'center',
    fontWeight: '600' as const,
  },
  mindMapWrapper: {
    flex: 1,
    overflow: 'hidden',
  },
  canvasScrollArea: {
    flex: 1,
  },
  mindMapCanvas: {
    position: 'relative',
  },
  emptyCanvas: {
    flex: 1,
    margin: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.dark.surface,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: Colors.dark.cardBorder,
    borderStyle: 'dashed',
  },
  emptyCanvasContent: {
    alignItems: 'center',
    gap: 12,
  },
  emptyCanvasText: {
    fontSize: 15,
    color: Colors.dark.textSecondary,
    textAlign: 'center',
    paddingHorizontal: 40,
  },
  nodeContainer: {
    position: 'absolute',
    alignItems: 'center',
  },
  nodeCircle: {
    width: NODE_SIZE,
    height: NODE_SIZE,
    borderRadius: NODE_SIZE / 2,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 4,
  },
  nodeText: {
    fontSize: 11,
    fontWeight: '600' as const,
    textAlign: 'center',
    lineHeight: 14,
  },
  nodeSelectedIndicator: {
    position: 'absolute',
    bottom: -6,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: Colors.dark.background,
  },
  instructionBanner: {
    backgroundColor: Colors.dark.surfaceLight,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderTopWidth: 1,
    borderTopColor: Colors.dark.cardBorder,
  },
  instructionText: {
    fontSize: 13,
    color: Colors.dark.textMuted,
    textAlign: 'center',
  },
  levelLegend: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 16,
    marginTop: 10,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendText: {
    fontSize: 11,
    color: Colors.dark.textMuted,
  },
  linkingInfo: {
    backgroundColor: `${Colors.dark.accent}15`,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
    marginBottom: 12,
  },
  linkingText: {
    fontSize: 13,
    color: Colors.dark.accent,
    fontWeight: '500' as const,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    width: SCREEN_WIDTH - 48,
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
    marginBottom: 24,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: '700' as const,
    color: Colors.dark.text,
  },
  input: {
    backgroundColor: Colors.dark.surfaceLight,
    borderRadius: 14,
    paddingHorizontal: 18,
    paddingVertical: 16,
    fontSize: 16,
    color: Colors.dark.text,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: Colors.dark.cardBorder,
  },
  inputRtl: {
    textAlign: 'right',
  },
  inputMultiline: {
    height: 90,
    textAlignVertical: 'top',
    paddingTop: 16,
  },
  submitButton: {
    borderRadius: 14,
    overflow: 'hidden',
    marginTop: 8,
  },
  submitButtonGradient: {
    paddingVertical: 18,
    alignItems: 'center',
  },
  submitButtonText: {
    fontSize: 17,
    fontWeight: '600' as const,
    color: Colors.dark.background,
  },
  addNodeModal: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Colors.dark.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: SCREEN_HEIGHT * 0.7,
    padding: 24,
    borderWidth: 1,
    borderColor: Colors.dark.cardBorder,
  },
  techniquesList: {
    marginTop: 8,
  },
  techniqueItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    backgroundColor: Colors.dark.surfaceLight,
    borderRadius: 14,
    overflow: 'hidden',
  },
  techniqueItemDisabled: {
    opacity: 0.5,
  },
  techniqueColorBar: {
    width: 4,
    height: '100%',
  },
  techniqueContent: {
    flex: 1,
    padding: 14,
  },
  techniqueName: {
    fontSize: 15,
    fontWeight: '500' as const,
    color: Colors.dark.text,
  },
  techniqueMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
    gap: 10,
  },
  techniqueCategory: {
    fontSize: 12,
    color: Colors.dark.textMuted,
    textTransform: 'capitalize',
  },
  levelBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    gap: 4,
  },
  levelDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  levelText: {
    fontSize: 10,
    fontWeight: '600' as const,
    textTransform: 'capitalize',
  },
  addedBadge: {
    fontSize: 12,
    color: Colors.dark.textMuted,
    fontStyle: 'italic',
    marginRight: 14,
  },
  noTechniquesContainer: {
    paddingVertical: 40,
    alignItems: 'center',
    gap: 12,
  },
  noTechniquesTitle: {
    fontSize: 17,
    fontWeight: '600' as const,
    color: Colors.dark.text,
    marginTop: 8,
  },
  noTechniquesText: {
    fontSize: 14,
    color: Colors.dark.textSecondary,
    textAlign: 'center',
    paddingHorizontal: 20,
  },
  goToVaultButton: {
    backgroundColor: Colors.dark.accent,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 8,
  },
  goToVaultButtonText: {
    fontSize: 15,
    fontWeight: '600' as const,
    color: Colors.dark.background,
  },
  bottomPadding: {
    height: 40,
  },
});
