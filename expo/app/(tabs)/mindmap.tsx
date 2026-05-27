import React, { useState, useCallback, useMemo, useRef, useEffect } from 'react';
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
  type PanResponderInstance,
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
  Maximize,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import Colors from '@/constants/colors';
import { useApp } from '@/context/AppContext';
import { useLanguage } from '@/context/LanguageContext';
import { useRouter } from 'expo-router';
import { Strategy, Technique, MindmapNode, TechniqueCategory } from '@/types';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const NODE_SIZE = 96;
const CANVAS_SIZE = 4000;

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
    updateStrategy,
  } = useApp();
  const { t, rtl } = useLanguage();
  const router = useRouter();

  // --- Strategy selection state ---
  const [selectedStrategyId, setSelectedStrategyId] = useState<string | null>(null);
  const [showNewStrategyModal, setShowNewStrategyModal] = useState(false);
  const [showAddNodeModal, setShowAddNodeModal] = useState(false);
  const [newStrategyName, setNewStrategyName] = useState('');
  const [newStrategyDesc, setNewStrategyDesc] = useState('');

  // --- Canvas state ---
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [scale, setScale] = useState(1);
  const [activeDragId, setActiveDragId] = useState<string | null>(null);
  const [dragPositions, setDragPositions] = useState<Record<string, { x: number; y: number }>>({});

  // --- Refs for PanResponder callbacks (avoid stale closures) ---
  const scaleRef = useRef(scale);
  scaleRef.current = scale;
  const strategyRef = useRef<Strategy | null>(null);
  const selectedNodeRef = useRef<string | null>(null);
  const dragStartRef = useRef<{ x: number; y: number; nodeX: number; nodeY: number }>({
    x: 0, y: 0, nodeX: 0, nodeY: 0,
  });
  const nodeRespondersRef = useRef<Record<string, PanResponderInstance>>({});

  // --- Current strategy ---
  const currentStrategy = useMemo(() => {
    if (!selectedStrategyId) return null;
    return strategies.find((s) => s.id === selectedStrategyId) || null;
  }, [selectedStrategyId, strategies]);

  useEffect(() => {
    strategyRef.current = currentStrategy;
  }, [currentStrategy]);

  useEffect(() => {
    selectedNodeRef.current = selectedNodeId;
  }, [selectedNodeId]);

  // --- Zoom ---
  const handleZoomIn = useCallback(() => {
    setScale((prev) => Math.min(prev + 0.25, 2.5));
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, []);

  const handleZoomOut = useCallback(() => {
    setScale((prev) => Math.max(prev - 0.25, 0.3));
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, []);

  const handleResetView = useCallback(() => {
    setScale(1);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  }, []);

  // --- Strategy CRUD ---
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
    setDragPositions({});
    setScale(1);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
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
              setDragPositions({});
              setSelectedNodeId(null);
            }
          },
        },
      ]);
    },
    [deleteStrategy, selectedStrategyId, t]
  );

  // --- Node helpers ---
  const getNodePosition = useCallback(
    (node: MindmapNode): { x: number; y: number } => {
      return dragPositions[node.id] ?? { x: node.x, y: node.y };
    },
    [dragPositions]
  );

  const getNodeLevelColor = useCallback(
    (node: MindmapNode): string => {
      const technique = techniques.find((tech) => tech.id === node.techniqueId);
      if (technique?.level) return LEVEL_COLORS[technique.level] || LEVEL_COLORS.beginner;
      return LEVEL_COLORS.beginner;
    },
    [techniques]
  );

  const canCreateNode = useMemo(() => {
    if (!currentStrategy) return false;
    if (currentStrategy.nodes.length === 0) return true;
    return selectedNodeId !== null;
  }, [currentStrategy, selectedNodeId]);

  // --- PanResponder factory (stable, cached via ref) ---
  const getNodeResponder = useCallback(
    (nodeId: string, nodeX: number, nodeY: number): PanResponderInstance => {
      if (nodeRespondersRef.current[nodeId]) {
        return nodeRespondersRef.current[nodeId];
      }
      const pr = PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onStartShouldSetPanResponderCapture: () => true,
        onMoveShouldSetPanResponder: (_, gs) =>
          Math.abs(gs.dx) > 2 || Math.abs(gs.dy) > 2,
        onMoveShouldSetPanResponderCapture: (_, gs) =>
          Math.abs(gs.dx) > 2 || Math.abs(gs.dy) > 2,
        onShouldBlockNativeResponder: () => true,
        onPanResponderGrant: () => {
          const strat = strategyRef.current;
          const node = strat?.nodes.find((n) => n.id === nodeId);
          const currentX = node ? node.x : nodeX;
          const currentY = node ? node.y : nodeY;
          // Check dragPositions for current offset
          const dp = dragPositions[nodeId];
          dragStartRef.current = {
            x: 0,
            y: 0,
            nodeX: dp?.x ?? currentX,
            nodeY: dp?.y ?? currentY,
          };
          setActiveDragId(nodeId);
        },
        onPanResponderMove: (_, gs) => {
          const s = scaleRef.current;
          const newX = dragStartRef.current.nodeX + gs.dx / s;
          const newY = dragStartRef.current.nodeY + gs.dy / s;
          setDragPositions((prev) => {
            const entry = prev[nodeId];
            if (entry && Math.abs(entry.x - newX) < 0.5 && Math.abs(entry.y - newY) < 0.5) {
              return prev; // skip update if nearly identical
            }
            return { ...prev, [nodeId]: { x: newX, y: newY } };
          });
        },
        onPanResponderRelease: (_, _gs) => {
          const finalX = dragStartRef.current.nodeX;
          const finalY = dragStartRef.current.nodeY;
          // Read the latest from state via ref
          setDragPositions((prev) => {
            const pos = prev[nodeId];
            if (pos) {
              const strat = strategyRef.current;
              if (strat) {
                updateNodePosition(strat.id, nodeId, pos.x, pos.y);
              }
            } else {
              const strat = strategyRef.current;
              if (strat) {
                updateNodePosition(strat.id, nodeId, finalX, finalY);
              }
            }
            const next = { ...prev };
            delete next[nodeId];
            return next;
          });
          setActiveDragId(null);
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        },
        onPanResponderTerminate: () => {
          setDragPositions((prev) => {
            const next = { ...prev };
            delete next[nodeId];
            return next;
          });
          setActiveDragId(null);
        },
      });
      nodeRespondersRef.current[nodeId] = pr;
      return pr;
    },
    [updateNodePosition, dragPositions]
  );

  // --- Node press (selection) ---
  const handleNodePress = useCallback(
    (nodeId: string) => {
      setSelectedNodeId((prev) => (prev === nodeId ? null : nodeId));
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    },
    []
  );

  // --- Add node (atomic: node + optional connection in one update) ---
  const handleAddNode = useCallback(
    (technique: Technique) => {
      const strat = strategyRef.current;
      if (!strat) return;

      const existingNode = strat.nodes.find((n) => n.techniqueId === technique.id);
      if (existingNode) {
        Alert.alert(t.mindmap.alreadyAdded, t.mindmap.alreadyAdded);
        return;
      }

      const selNodeId = selectedNodeRef.current;
      const nodeId = `n_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
      let newX: number;
      let newY: number;

      if (strat.nodes.length === 0) {
        newX = CANVAS_SIZE / 2;
        newY = 200;
      } else if (selNodeId) {
        const parent = strat.nodes.find((n) => n.id === selNodeId);
        if (parent) {
          const px = parent.x;
          const py = parent.y;
          const childCount = strat.connections.filter(
            (c) => c.fromNodeId === selNodeId
          ).length;
          const dir = childCount % 2 === 0 ? 1 : -1;
          const step = Math.floor(childCount / 2) + 1;
          newX = px + dir * 180 * step;
          newY = py + 200 + (childCount > 0 ? Math.floor(childCount / 2) * 60 : 0);
        } else {
          newX = CANVAS_SIZE / 2 + (Math.random() - 0.5) * 200;
          newY = 200 + strat.nodes.length * 100;
        }
      } else {
        newX = CANVAS_SIZE / 2 + (Math.random() - 0.5) * 200;
        newY = 200 + strat.nodes.length * 100;
      }

      const node: MindmapNode = {
        id: nodeId,
        techniqueId: technique.id,
        x: newX,
        y: newY,
        label: technique.name,
        category: technique.category,
      };

      // Atomic update: add node + optional connection in one call
      const updatedNodes = [...strat.nodes, node];
      const updatedConnections =
        selNodeId && strat.nodes.length > 0
          ? [
              ...strat.connections,
              {
                id: `c_${Date.now()}`,
                fromNodeId: selNodeId,
                toNodeId: nodeId,
              },
            ]
          : strat.connections;

      updateStrategy(strat.id, {
        nodes: updatedNodes,
        connections: updatedConnections,
      });

      setSelectedNodeId(nodeId);
      setShowAddNodeModal(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    },
    [updateStrategy, t]
  );

  // --- Delete node ---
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
            setDragPositions((prev) => {
              const next = { ...prev };
              delete next[nodeId];
              return next;
            });
            delete nodeRespondersRef.current[nodeId];
          },
        },
      ]);
    },
    [currentStrategy, removeNodeFromStrategy, t]
  );

  // --- Bezier curve path for connectors ---
  const getCurvedPath = useCallback(
    (x1: number, y1: number, x2: number, y2: number): string => {
      const cy1 = y1 + NODE_SIZE / 2;  // bottom of top node
      const cy2 = y2 - NODE_SIZE / 2;  // top of bottom node
      const dy = Math.abs(cy2 - cy1);
      const cp = Math.max(dy * 0.5, 50);
      return `M ${x1} ${cy1} C ${x1} ${cy1 + cp}, ${x2} ${cy2 - cp}, ${x2} ${cy2}`;
    },
    []
  );

  // --- === RENDER: Strategy List === ---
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
          {strategies.map((strat, index) => (
            <TouchableOpacity
              key={strat.id}
              onPress={() => {
                setSelectedStrategyId(strat.id);
                setSelectedNodeId(null);
                setScale(1);
                setDragPositions({});
                nodeRespondersRef.current = {};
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
                      <Text style={[styles.strategyName, rtl && styles.textRtl]}>{strat.name}</Text>
                      {strat.description ? (
                        <Text style={[styles.strategyDesc, rtl && styles.textRtl]} numberOfLines={1}>
                          {strat.description}
                        </Text>
                      ) : null}
                      <View style={[styles.strategyMeta, rtl && styles.strategyMetaRtl]}>
                        <View style={styles.metaBadge}>
                          <Text style={styles.metaBadgeText}>
                            {strat.nodes.length} {t.common.techniques}
                          </Text>
                        </View>
                      </View>
                    </View>
                    <View style={[styles.strategyActions, rtl && styles.strategyActionsRtl]}>
                      <TouchableOpacity
                        onPress={() => handleDeleteStrategy(strat.id)}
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

  // --- === RENDER: Canvas / Mindmap === ---
  const renderMindMap = () => {
    if (!currentStrategy) return null;

    const hasNodes = currentStrategy.nodes.length > 0;
    const selNode = selectedNodeId
      ? currentStrategy.nodes.find((n) => n.id === selectedNodeId)
      : null;

    // Calculate visible center offset for the ScrollView
    const startOffset = hasNodes
      ? { x: 0, y: 0 }
      : { x: (CANVAS_SIZE - SCREEN_WIDTH) / 2, y: 50 };

    return (
      <View style={styles.canvasContainer}>
        {/* Header bar */}
        <View style={styles.canvasHeader}>
          <TouchableOpacity
            onPress={() => {
              setSelectedStrategyId(null);
              setSelectedNodeId(null);
              setDragPositions({});
              nodeRespondersRef.current = {};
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
              {currentStrategy.connections.length > 0
                ? ` · ${currentStrategy.connections.length} connections`
                : ''}
            </Text>
          </View>
          <TouchableOpacity
            style={[styles.addNodeButton, !canCreateNode && styles.addNodeButtonDisabled]}
            onPress={() => setShowAddNodeModal(true)}
            disabled={!canCreateNode}
            activeOpacity={0.7}
          >
            <Plus size={20} color={canCreateNode ? Colors.dark.background : Colors.dark.textMuted} />
          </TouchableOpacity>
        </View>

        {/* Selected node action bar */}
        {selNode && (
          <View style={styles.selectedNodeBar}>
            <Text style={styles.selectedNodeText} numberOfLines={1}>
              {selNode.label} — {t.mindmap.nodeSelectedAddLinked}
            </Text>
            <View style={styles.selectedNodeActions}>
              <TouchableOpacity
                style={styles.selectedNodeAction}
                onPress={() => handleRemoveNode(selNode.id)}
              >
                <Trash2 size={18} color={Colors.dark.error} />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.selectedNodeAction}
                onPress={() => setSelectedNodeId(null)}
              >
                <X size={18} color={Colors.dark.textMuted} />
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Canvas area with ScrollView for panning */}
        <View style={styles.canvasArea}>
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
            <ScrollView
              horizontal
              bounces={false}
              showsHorizontalScrollIndicator={false}
              scrollEnabled={!activeDragId}
              contentOffset={startOffset}
              style={styles.canvasScrollH}
            >
              <ScrollView
                bounces={false}
                showsVerticalScrollIndicator={false}
                scrollEnabled={!activeDragId}
                contentOffset={{ x: 0, y: startOffset.y }}
                style={styles.canvasScrollV}
              >
                <View
                  style={[
                    styles.canvasContent,
                    { transform: [{ scale }] },
                  ]}
                >
                  {/* SVG connectors layer */}
                  <Svg
                    style={StyleSheet.absoluteFill}
                    width={CANVAS_SIZE}
                    height={CANVAS_SIZE}
                    pointerEvents="none"
                  >
                    {currentStrategy.connections.map((conn) => {
                      const fromNode = currentStrategy.nodes.find(
                        (n) => n.id === conn.fromNodeId
                      );
                      const toNode = currentStrategy.nodes.find(
                        (n) => n.id === conn.toNodeId
                      );
                      if (!fromNode || !toNode) return null;

                      const fp = getNodePosition(fromNode);
                      const tp = getNodePosition(toNode);

                      return (
                        <Path
                          key={conn.id}
                          d={getCurvedPath(fp.x, fp.y, tp.x, tp.y)}
                          stroke={Colors.dark.accent}
                          strokeWidth={2.5}
                          strokeLinecap="round"
                          fill="none"
                          opacity={0.6}
                        />
                      );
                    })}
                  </Svg>

                  {/* Node circles */}
                  {currentStrategy.nodes.map((node) => {
                    const pos = getNodePosition(node);
                    const levelColor = getNodeLevelColor(node);
                    const isSelected = selectedNodeId === node.id;
                    const isDragging = activeDragId === node.id;
                    const responder = getNodeResponder(node.id, node.x, node.y);

                    return (
                      <View
                        key={node.id}
                        style={[
                          styles.nodeOuter,
                          {
                            left: pos.x - NODE_SIZE / 2,
                            top: pos.y - NODE_SIZE / 2,
                            zIndex: isDragging ? 999 : isSelected ? 10 : 1,
                          },
                        ]}
                        {...responder.panHandlers}
                      >
                        <TouchableOpacity
                          activeOpacity={0.8}
                          onPress={() => handleNodePress(node.id)}
                        >
                          <View
                            style={[
                              styles.nodeCircle,
                              {
                                borderColor: isSelected ? Colors.dark.accent : levelColor,
                                backgroundColor: isSelected
                                  ? `${Colors.dark.accent}30`
                                  : `${levelColor}20`,
                                shadowColor: isSelected ? Colors.dark.accent : levelColor,
                                shadowOpacity: isSelected ? 0.5 : 0.25,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.nodeText,
                                { color: isSelected ? '#fff' : Colors.dark.text },
                              ]}
                              numberOfLines={3}
                              adjustsFontSizeToFit
                              minimumFontScale={0.55}
                            >
                              {node.label}
                            </Text>
                          </View>
                        </TouchableOpacity>
                        {isSelected && (
                          <View style={styles.nodeDot} />
                        )}
                      </View>
                    );
                  })}
                </View>
              </ScrollView>
            </ScrollView>
          )}
        </View>

        {/* Zoom controls */}
        {hasNodes && (
          <View style={styles.zoomControls}>
            <TouchableOpacity style={styles.zoomButton} onPress={handleZoomIn}>
              <ZoomIn size={20} color={Colors.dark.text} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.zoomButton} onPress={handleZoomOut}>
              <ZoomOut size={20} color={Colors.dark.text} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.zoomButton} onPress={handleResetView}>
              <Maximize size={20} color={Colors.dark.text} />
            </TouchableOpacity>
            <Text style={styles.zoomText}>{Math.round(scale * 100)}%</Text>
          </View>
        )}

        {/* Instructions */}
        {!hasNodes && (
          <View style={styles.instructionBanner}>
            <Text style={styles.instructionText}>Tap + to add your first technique</Text>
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
              Tap a node to select it, then add linked techniques. Drag nodes to reposition.
            </Text>
          </View>
        )}
      </View>
    );
  };

  // --- === RENDER: Modals === ---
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
            autoFocus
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
                Linking to:{' '}
                {currentStrategy.nodes.find((n) => n.id === selectedNodeId)?.label}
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
                const isAdded = currentStrategy?.nodes.some(
                  (n) => n.techniqueId === technique.id
                );
                const catColor = CATEGORY_COLORS[technique.category];
                const lvlColor =
                  LEVEL_COLORS[technique.level] || LEVEL_COLORS.beginner;
                return (
                  <TouchableOpacity
                    key={technique.id}
                    style={[styles.techniqueItem, isAdded && styles.techniqueItemDisabled]}
                    onPress={() => !isAdded && handleAddNode(technique)}
                    disabled={isAdded}
                    activeOpacity={0.7}
                  >
                    <View style={[styles.techniqueColorBar, { backgroundColor: catColor }]} />
                    <View style={styles.techniqueContent}>
                      <Text style={[styles.techniqueName, rtl && styles.textRtl]}>
                        {technique.name}
                      </Text>
                      <View style={styles.techniqueMetaRow}>
                        <Text style={styles.techniqueCategory}>{technique.category}</Text>
                        <View style={[styles.levelTag, { backgroundColor: `${lvlColor}25` }]}>
                          <View style={[styles.levelTagDot, { backgroundColor: lvlColor }]} />
                          <Text style={[styles.levelTagText, { color: lvlColor }]}>
                            {technique.level}
                          </Text>
                        </View>
                      </View>
                    </View>
                    {isAdded && <Text style={styles.addedTag}>{t.mindmap.added}</Text>}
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

// --- Styles ---
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.dark.background,
  },
  // --- List ---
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
  // --- Canvas ---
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
    paddingVertical: 10,
    backgroundColor: `${Colors.dark.accent}12`,
    borderBottomWidth: 1,
    borderBottomColor: Colors.dark.cardBorder,
  },
  selectedNodeText: {
    fontSize: 13,
    color: Colors.dark.accent,
    fontWeight: '500' as const,
    flex: 1,
    marginRight: 12,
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
  canvasArea: {
    flex: 1,
    overflow: 'hidden',
  },
  canvasScrollH: {
    flex: 1,
  },
  canvasScrollV: {
    flex: 1,
  },
  canvasContent: {
    width: CANVAS_SIZE,
    height: CANVAS_SIZE,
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
  nodeOuter: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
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
    fontWeight: '700' as const,
    textAlign: 'center',
    lineHeight: 14,
  },
  nodeDot: {
    position: 'absolute',
    bottom: -5,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.dark.accent,
    borderWidth: 2,
    borderColor: Colors.dark.background,
  },
  zoomControls: {
    position: 'absolute',
    right: 16,
    top: 140,
    backgroundColor: Colors.dark.surface,
    borderRadius: 12,
    padding: 6,
    gap: 6,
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
  instructionBanner: {
    backgroundColor: Colors.dark.surfaceLight,
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderTopWidth: 1,
    borderTopColor: Colors.dark.cardBorder,
  },
  instructionText: {
    fontSize: 13,
    color: Colors.dark.textMuted,
    textAlign: 'center',
    fontWeight: '500' as const,
  },
  levelLegend: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 16,
    marginTop: 8,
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
  // --- Modals ---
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
  techniquesList: {
    marginTop: 8,
  },
  techniqueItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
    backgroundColor: Colors.dark.surfaceLight,
    borderRadius: 14,
    overflow: 'hidden',
  },
  techniqueItemDisabled: {
    opacity: 0.45,
  },
  techniqueColorBar: {
    width: 4,
    alignSelf: 'stretch',
  },
  techniqueContent: {
    flex: 1,
    padding: 14,
  },
  techniqueName: {
    fontSize: 15,
    fontWeight: '600' as const,
    color: Colors.dark.text,
  },
  techniqueMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 5,
    gap: 10,
  },
  techniqueCategory: {
    fontSize: 12,
    color: Colors.dark.textMuted,
    textTransform: 'capitalize',
  },
  levelTag: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    gap: 4,
  },
  levelTagDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  levelTagText: {
    fontSize: 10,
    fontWeight: '600' as const,
    textTransform: 'capitalize',
  },
  addedTag: {
    fontSize: 11,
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
