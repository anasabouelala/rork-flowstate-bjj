import React, {
  useState,
  useCallback,
  useMemo,
  useRef,
  useEffect,
} from 'react';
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
  type GestureResponderEvent,
  type PanResponderGestureState,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path, Polygon, Text as SvgText } from 'react-native-svg';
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
  Eye,
  EyeOff,
  Target,
  Zap,
  ArrowUpCircle,
  Shield,
  ArrowRightLeft,
  GitBranch,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import Colors from '@/constants/colors';
import { useApp } from '@/context/AppContext';
import { useLanguage } from '@/context/LanguageContext';
import { useRouter } from 'expo-router';
import {
  Strategy,
  Technique,
  MindmapNode,
  TechniqueCategory,
  MindmapConnection,
  ConnectionStyle,
} from '@/types';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const CANVAS_SIZE = 4000;

// ---- Node geometry by category ----
type NodeShape = 'position' | 'submission' | 'sweep' | 'escape' | 'transition';

function categoryToShape(cat: TechniqueCategory): NodeShape {
  switch (cat) {
    case 'guard':
    case 'passing':
      return 'position';
    case 'submission':
      return 'submission';
    case 'sweep':
      return 'sweep';
    case 'escape':
      return 'escape';
    case 'takedown':
      return 'transition';
  }
}

interface NodeGeom {
  w: number;
  h: number;
  borderRadius: number;
}

function shapeToGeom(shape: NodeShape): NodeGeom {
  switch (shape) {
    case 'position':
      return { w: 140, h: 76, borderRadius: 18 };
    case 'submission':
      return { w: 96, h: 96, borderRadius: 48 };
    case 'sweep':
      return { w: 90, h: 90, borderRadius: 14 };
    case 'escape':
      return { w: 100, h: 100, borderRadius: 0 };
    case 'transition':
      return { w: 110, h: 44, borderRadius: 22 };
  }
}

// ---- Colors ----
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

const CONNECTION_STYLE_COLORS: Record<ConnectionStyle, string> = {
  solid: Colors.dark.accent,
  dashed: Colors.dark.textMuted,
  glowing: '#FFD700',
  danger: Colors.dark.error,
};

// ---- Bezier helpers ----
function getNodeEdgePoints(node: MindmapNode): { cx: number; cy: number; top: number; bottom: number } {
  const shape = categoryToShape(node.category);
  const geom = shapeToGeom(shape);
  return {
    cx: node.x,
    cy: node.y,
    top: node.y - geom.h / 2,
    bottom: node.y + geom.h / 2,
  };
}

function getBezierPath(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): string {
  const dy = y2 - y1;
  const cp = Math.max(Math.abs(dy) * 0.5, 60);
  return `M ${x1} ${y1} C ${x1} ${y1 + cp}, ${x2} ${y2 - cp}, ${x2} ${y2}`;
}

function getBezierMidpoint(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): { x: number; y: number } {
  const dy = y2 - y1;
  const cp = Math.max(Math.abs(dy) * 0.5, 60);
  const cp1y = y1 + cp;
  const cp2y = y2 - cp;
  const t = 0.5;
  const mt = 1 - t;
  return {
    x: mt * mt * mt * x1 + 3 * mt * mt * t * x1 + 3 * mt * t * t * x2 + t * t * t * x2,
    y: mt * mt * mt * y1 + 3 * mt * mt * t * cp1y + 3 * mt * t * t * cp2y + t * t * t * y2,
  };
}

// ---- Hexagon points for escape nodes ----
function hexPoints(size: number): string {
  const r = size / 2;
  const pts: string[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 3) * i - Math.PI / 6;
    pts.push(`${r + r * Math.cos(angle)},${r + r * Math.sin(angle)}`);
  }
  return pts.join(' ');
}

// ============================================================
// MAIN COMPONENT
// ============================================================
export default function MindmapScreen() {
  const {
    strategies,
    techniques,
    createStrategy,
    deleteStrategy,
    updateStrategy,
    updateNodePosition,
    removeNodeFromStrategy,
  } = useApp();
  const { t, rtl } = useLanguage();
  const router = useRouter();

  // ---- Strategy selection ----
  const [selectedStrategyId, setSelectedStrategyId] = useState<string | null>(null);
  const [showNewStrategyModal, setShowNewStrategyModal] = useState(false);
  const [showAddNodeModal, setShowAddNodeModal] = useState(false);
  const [newStrategyName, setNewStrategyName] = useState('');
  const [newStrategyDesc, setNewStrategyDesc] = useState('');

  // ---- Canvas state ----
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [scale, setScale] = useState(1);
  const [viewOffset, setViewOffset] = useState({ x: 0, y: 0 });
  const [focusMode, setFocusMode] = useState(false);

  // ---- Drag state (ref-based for synchronous access, tick for re-renders) ----
  const dragOffsets = useRef<Record<string, { x: number; y: number }>>({});
  const [, setDragTick] = useState(0);
  const activeDragNodeId = useRef<string | null>(null);
  const dragStart = useRef({ gx: 0, gy: 0, nx: 0, ny: 0 });
  const panStart = useRef({ x: 0, y: 0 });

  // ---- Refs to avoid stale closures ----
  const viewOffsetRef = useRef(viewOffset);
  viewOffsetRef.current = viewOffset;
  const scaleRef = useRef(scale);
  scaleRef.current = scale;
  const selectedNodeRef = useRef(selectedNodeId);
  selectedNodeRef.current = selectedNodeId;
  const focusModeRef = useRef(focusMode);
  focusModeRef.current = focusMode;

  // ---- Current strategy ----
  const currentStrategy = useMemo(() => {
    if (!selectedStrategyId) return null;
    return strategies.find((s) => s.id === selectedStrategyId) ?? null;
  }, [selectedStrategyId, strategies]);

  const strategyRef = useRef(currentStrategy);
  useEffect(() => {
    strategyRef.current = currentStrategy;
  }, [currentStrategy]);

  // ---- Focus mode: filter visible nodes & connections ----
  const { visibleNodes, visibleConnections } = useMemo(() => {
    if (!currentStrategy) return { visibleNodes: [], visibleConnections: [] };
    if (!focusMode || !selectedNodeId) {
      return {
        visibleNodes: currentStrategy.nodes,
        visibleConnections: currentStrategy.connections,
      };
    }
    const connectedIds = new Set<string>();
    connectedIds.add(selectedNodeId);
    for (const c of currentStrategy.connections) {
      if (c.fromNodeId === selectedNodeId) connectedIds.add(c.toNodeId);
      if (c.toNodeId === selectedNodeId) connectedIds.add(c.fromNodeId);
    }
    return {
      visibleNodes: currentStrategy.nodes.filter((n) => connectedIds.has(n.id)),
      visibleConnections: currentStrategy.connections.filter(
        (c) => connectedIds.has(c.fromNodeId) && connectedIds.has(c.toNodeId)
      ),
    };
  }, [currentStrategy, focusMode, selectedNodeId]);

  // ---- Get a node's live position (drag offset overrides stored pos) ----
  const getNodePos = useCallback((node: MindmapNode): { x: number; y: number } => {
    const d = dragOffsets.current[node.id];
    if (d) return d;
    return { x: node.x, y: node.y };
  }, []);

  // ---- Get node level color ----
  const getNodeLevelColor = useCallback(
    (node: MindmapNode): string => {
      const tech = techniques.find((t) => t.id === node.techniqueId);
      if (tech?.level) return LEVEL_COLORS[tech.level] ?? LEVEL_COLORS.beginner;
      return LEVEL_COLORS.beginner;
    },
    [techniques]
  );

  // ---- Can create node? ----
  const canCreateNode = useMemo(() => {
    if (!currentStrategy) return false;
    if (currentStrategy.nodes.length === 0) return true;
    return selectedNodeId !== null;
  }, [currentStrategy, selectedNodeId]);

  // ============================================================
  // ZOOM
  // ============================================================
  const handleZoomIn = useCallback(() => {
    setScale((p) => Math.min(p + 0.25, 2.5));
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, []);

  const handleZoomOut = useCallback(() => {
    setScale((p) => Math.max(p - 0.25, 0.3));
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, []);

  const handleResetView = useCallback(() => {
    setScale(1);
    setViewOffset({ x: 0, y: 0 });
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  }, []);

  // ============================================================
  // STRATEGY CRUD
  // ============================================================
  const handleCreateStrategy = useCallback(() => {
    if (!newStrategyName.trim()) {
      Alert.alert('Error', 'Please enter a strategy name');
      return;
    }
    const s = createStrategy(newStrategyName.trim(), newStrategyDesc.trim() || undefined);
    setSelectedStrategyId(s.id);
    setNewStrategyName('');
    setNewStrategyDesc('');
    setShowNewStrategyModal(false);
    setSelectedNodeId(null);
    setScale(1);
    setViewOffset({ x: 0, y: 0 });
    setFocusMode(false);
    dragOffsets.current = {};
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }, [newStrategyName, newStrategyDesc, createStrategy]);

  const handleDeleteStrategy = useCallback(
    (id: string) => {
      Alert.alert(t.mindmap.deleteStrategy, t.mindmap.confirmDeleteStrategy, [
        { text: t.common.cancel, style: 'cancel' },
        {
          text: t.common.delete,
          style: 'destructive',
          onPress: () => {
            deleteStrategy(id);
            if (selectedStrategyId === id) {
              setSelectedStrategyId(null);
              setSelectedNodeId(null);
              dragOffsets.current = {};
            }
          },
        },
      ]);
    },
    [deleteStrategy, selectedStrategyId, t]
  );

  // ============================================================
  // NODE SELECTION
  // ============================================================
  const handleNodeSelect = useCallback(
    (nodeId: string) => {
      setSelectedNodeId((prev) => (prev === nodeId ? null : nodeId));
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    },
    []
  );

  // ============================================================
  // ADD NODE (atomic: nodes + connections in one updateStrategy call)
  // ============================================================
  const handleAddNode = useCallback(
    (technique: Technique) => {
      const strat = strategyRef.current;
      if (!strat) return;

      if (strat.nodes.some((n) => n.techniqueId === technique.id)) {
        Alert.alert('Already added', 'This technique is already on the canvas.');
        return;
      }

      const parentId = selectedNodeRef.current;
      const nodeId = `n_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

      // Calculate position
      let nx: number;
      let ny: number;
      if (strat.nodes.length === 0) {
        nx = CANVAS_SIZE / 2;
        ny = 500;
      } else if (parentId) {
        const parent = strat.nodes.find((n) => n.id === parentId);
        if (parent) {
          const children = strat.connections.filter((c) => c.fromNodeId === parentId);
          const idx = children.length;
          const dir = idx % 2 === 0 ? 1 : -1;
          const step = Math.floor(idx / 2) + 1;
          nx = parent.x + dir * 180 * step;
          ny = parent.y + 220 + Math.floor(idx / 2) * 40;
        } else {
          nx = CANVAS_SIZE / 2 + (Math.random() - 0.5) * 200;
          ny = 500 + strat.nodes.length * 100;
        }
      } else {
        nx = CANVAS_SIZE / 2 + (Math.random() - 0.5) * 300;
        ny = 500 + strat.nodes.length * 120;
      }

      const node: MindmapNode = {
        id: nodeId,
        techniqueId: technique.id,
        x: nx,
        y: ny,
        label: technique.name,
        category: technique.category,
      };

      const updatedNodes = [...strat.nodes, node];
      const updatedConnections =
        parentId && strat.nodes.length > 0
          ? [
              ...strat.connections,
              {
                id: `c_${Date.now()}`,
                fromNodeId: parentId,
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
    [updateStrategy]
  );

  // ============================================================
  // DELETE NODE
  // ============================================================
  const handleDeleteNode = useCallback(
    (nodeId: string) => {
      if (!currentStrategy) return;
      Alert.alert('Delete node', 'Remove this node and its connections?', [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            removeNodeFromStrategy(currentStrategy.id, nodeId);
            setSelectedNodeId(null);
            delete dragOffsets.current[nodeId];
          },
        },
      ]);
    },
    [currentStrategy, removeNodeFromStrategy]
  );

  // ============================================================
  // CANVAS PAN RESPONDER
  // ============================================================
  const canvasPanResponder = useRef<PanResponderInstance | null>(null);

  if (!canvasPanResponder.current) {
    canvasPanResponder.current = PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, gs) =>
        Math.abs(gs.dx) > 4 || Math.abs(gs.dy) > 4,
      onMoveShouldSetPanResponderCapture: () => false,
      onPanResponderGrant: () => {
        panStart.current = { x: viewOffsetRef.current.x, y: viewOffsetRef.current.y };
      },
      onPanResponderMove: (_, gs) => {
        const s = scaleRef.current;
        setViewOffset({
          x: panStart.current.x - gs.dx / s,
          y: panStart.current.y - gs.dy / s,
        });
      },
      onPanResponderRelease: () => {},
    });
  }

  // ============================================================
  // NODE DRAG: create PanResponder per node via ref cache
  // ============================================================
  const nodeResponders = useRef<Record<string, PanResponderInstance>>({});

  const getNodePanResponder = useCallback(
    (nodeId: string, nodeX: number, nodeY: number): PanResponderInstance => {
      if (nodeResponders.current[nodeId]) return nodeResponders.current[nodeId];

      const pr = PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onStartShouldSetPanResponderCapture: () => true,
        onMoveShouldSetPanResponder: (_, gs) =>
          Math.abs(gs.dx) > 2 || Math.abs(gs.dy) > 2,
        onMoveShouldSetPanResponderCapture: (_, gs) =>
          Math.abs(gs.dx) > 2 || Math.abs(gs.dy) > 2,
        onShouldBlockNativeResponder: () => true,

        onPanResponderGrant: (evt: GestureResponderEvent) => {
          const s = scaleRef.current;
          const vo = viewOffsetRef.current;
          // Convert touch location to canvas coordinates
          const touchX = evt.nativeEvent.locationX;
          const touchY = evt.nativeEvent.locationY;

          // current visual position
          const cur = dragOffsets.current[nodeId] ?? { x: nodeX, y: nodeY };

          dragStart.current = {
            gx: touchX,
            gy: touchY,
            nx: cur.x,
            ny: cur.y,
          };
          activeDragNodeId.current = nodeId;
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        },

        onPanResponderMove: (_, gs: PanResponderGestureState) => {
          const s = scaleRef.current;
          const newX = dragStart.current.nx + gs.dx / s;
          const newY = dragStart.current.ny + gs.dy / s;
          dragOffsets.current[nodeId] = { x: newX, y: newY };
          setDragTick((t) => t + 1);
        },

        onPanResponderRelease: () => {
          const pos = dragOffsets.current[nodeId];
          if (pos) {
            const strat = strategyRef.current;
            if (strat) {
              updateNodePosition(strat.id, nodeId, pos.x, pos.y);
            }
          }
          delete dragOffsets.current[nodeId];
          setDragTick((t) => t + 1);
          activeDragNodeId.current = null;
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        },

        onPanResponderTerminate: () => {
          const pos = dragOffsets.current[nodeId];
          if (pos) {
            const strat = strategyRef.current;
            if (strat) {
              updateNodePosition(strat.id, nodeId, pos.x, pos.y);
            }
          }
          delete dragOffsets.current[nodeId];
          setDragTick((t) => t + 1);
          activeDragNodeId.current = null;
        },
      });

      nodeResponders.current[nodeId] = pr;
      return pr;
    },
    [updateNodePosition]
  );

  // Clean up stale responders when nodes are removed
  useEffect(() => {
    if (!currentStrategy) return;
    const ids = new Set(currentStrategy.nodes.map((n) => n.id));
    for (const key of Object.keys(nodeResponders.current)) {
      if (!ids.has(key)) delete nodeResponders.current[key];
    }
  }, [currentStrategy]);

  // ============================================================
  // TOGGLE FOCUS MODE
  // ============================================================
  const handleToggleFocus = useCallback(() => {
    setFocusMode((prev) => !prev);
    if (!focusMode && selectedNodeId && currentStrategy) {
      // Center viewport on selected node
      const node = currentStrategy.nodes.find((n) => n.id === selectedNodeId);
      if (node) {
        setScale(1.2);
        setViewOffset({
          x: node.x - SCREEN_WIDTH / 2.4,
          y: node.y - SCREEN_HEIGHT / 3,
        });
      }
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  }, [focusMode, selectedNodeId, currentStrategy]);

  // ============================================================
  // RENDER: Node view (shape by category)
  // ============================================================
  const renderNode = useCallback(
    (node: MindmapNode) => {
      const pos = getNodePos(node);
      const levelColor = getNodeLevelColor(node);
      const isSelected = selectedNodeId === node.id;
      const shape = categoryToShape(node.category);
      const geom = shapeToGeom(shape);
      const faded =
        focusMode && selectedNodeId !== null && selectedNodeId !== node.id;
      const opacity = faded ? 0.15 : 1;

      const panResponder = getNodePanResponder(node.id, node.x, node.y);

      const borderColor = isSelected ? Colors.dark.accent : levelColor;
      const bgColor = isSelected
        ? `${Colors.dark.accent}25`
        : `${levelColor}18`;
      const shadowColor = isSelected ? Colors.dark.accent : levelColor;

      return (
        <View
          key={node.id}
          style={[
            styles.nodeContainer,
            {
              left: pos.x - geom.w / 2,
              top: pos.y - geom.h / 2,
              width: geom.w,
              height: geom.h,
              opacity,
              zIndex: isSelected ? 20 : faded ? 0 : 5,
            },
          ]}
          {...panResponder.panHandlers}
        >
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => handleNodeSelect(node.id)}
            style={{ width: geom.w, height: geom.h }}
          >
            {/* ---- Shape: Position (rounded rect) ---- */}
            {shape === 'position' && (
              <View
                style={[
                  styles.positionNode,
                  {
                    borderColor,
                    backgroundColor: bgColor,
                    shadowColor,
                    width: geom.w,
                    height: geom.h,
                    borderRadius: geom.borderRadius,
                  },
                ]}
              >
                <View style={styles.nodeIconRow}>
                  <Target size={14} color={borderColor} />
                  {node.isAGame && (
                    <View style={styles.aGameBadge}>
                      <Text style={styles.aGameText}>A</Text>
                    </View>
                  )}
                </View>
                <Text
                  style={styles.nodeLabel}
                  numberOfLines={2}
                  adjustsFontSizeToFit
                  minimumFontScale={0.55}
                >
                  {node.label}
                </Text>
              </View>
            )}

            {/* ---- Shape: Submission (circle) ---- */}
            {shape === 'submission' && (
              <View
                style={[
                  styles.submissionNode,
                  {
                    borderColor,
                    backgroundColor: bgColor,
                    shadowColor,
                    width: geom.w,
                    height: geom.h,
                    borderRadius: geom.borderRadius,
                  },
                ]}
              >
                <Zap size={16} color={borderColor} />
                <Text
                  style={styles.nodeLabel}
                  numberOfLines={2}
                  adjustsFontSizeToFit
                  minimumFontScale={0.5}
                >
                  {node.label}
                </Text>
              </View>
            )}

            {/* ---- Shape: Sweep (diamond) ---- */}
            {shape === 'sweep' && (
              <View
                style={[
                  styles.sweepNode,
                  {
                    borderColor,
                    backgroundColor: bgColor,
                    shadowColor,
                    width: geom.w,
                    height: geom.h,
                    borderRadius: geom.borderRadius,
                  },
                ]}
              >
                <View style={[styles.diamondInner, { borderColor, backgroundColor: bgColor }]}>
                  <ArrowUpCircle size={16} color={borderColor} />
                  <Text
                    style={styles.nodeLabelSmall}
                    numberOfLines={2}
                    adjustsFontSizeToFit
                    minimumFontScale={0.45}
                  >
                    {node.label}
                  </Text>
                </View>
              </View>
            )}

            {/* ---- Shape: Escape (hexagon) ---- */}
            {shape === 'escape' && (
              <View style={[styles.escapeWrapper, { width: geom.w, height: geom.h }]}>
                <Svg width={geom.w} height={geom.h} style={StyleSheet.absoluteFill}>
                  <Polygon
                    points={hexPoints(geom.w)}
                    fill={bgColor}
                    stroke={borderColor}
                    strokeWidth={3}
                  />
                </Svg>
                <View style={styles.escapeContent}>
                  <Shield size={16} color={borderColor} />
                  <Text
                    style={styles.nodeLabelSmall}
                    numberOfLines={2}
                    adjustsFontSizeToFit
                    minimumFontScale={0.45}
                  >
                    {node.label}
                  </Text>
                </View>
              </View>
            )}

            {/* ---- Shape: Transition (pill) ---- */}
            {shape === 'transition' && (
              <View
                style={[
                  styles.transitionNode,
                  {
                    borderColor,
                    backgroundColor: bgColor,
                    shadowColor,
                    width: geom.w,
                    height: geom.h,
                    borderRadius: geom.borderRadius,
                  },
                ]}
              >
                <ArrowRightLeft size={12} color={borderColor} />
                <Text
                  style={styles.nodeLabelTiny}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.5}
                >
                  {node.label}
                </Text>
              </View>
            )}
          </TouchableOpacity>

          {/* Selection dot */}
          {isSelected && (
            <View style={[styles.selectionDot, { backgroundColor: Colors.dark.accent }]} />
          )}
        </View>
      );
    },
    [getNodePos, getNodeLevelColor, selectedNodeId, focusMode, getNodePanResponder, handleNodeSelect]
  );

  // ============================================================
  // RENDER: Connections (SVG layer)
  // ============================================================
  const renderConnections = useCallback(() => {
    if (!currentStrategy) return null;
    return (
      <Svg
        style={StyleSheet.absoluteFill}
        width={CANVAS_SIZE}
        height={CANVAS_SIZE}
        pointerEvents="none"
      >
        {visibleConnections.map((conn) => {
          if (!currentStrategy) return null;
          const from = currentStrategy.nodes.find((n) => n.id === conn.fromNodeId);
          const to = currentStrategy.nodes.find((n) => n.id === conn.toNodeId);
          if (!from || !to) return null;

          const fp = getNodePos(from);
          const tp = getNodePos(to);

          const fromGeom = shapeToGeom(categoryToShape(from.category));
          const toGeom = shapeToGeom(categoryToShape(to.category));

          const startY = fp.y + fromGeom.h / 2;
          const endY = tp.y - toGeom.h / 2;
          const path = getBezierPath(fp.x, startY, tp.x, endY);

          const style: ConnectionStyle = conn.style ?? 'solid';
          const strokeColor = CONNECTION_STYLE_COLORS[style];
          const dashArray = style === 'dashed' ? '8,6' : undefined;
          const strokeWidth = style === 'glowing' ? 3 : 2;
          const opacity = style === 'glowing' ? 0.9 : 0.5;

          const mid = getBezierMidpoint(fp.x, startY, tp.x, endY);

          return (
            <React.Fragment key={conn.id}>
              <Path
                d={path}
                stroke={strokeColor}
                strokeWidth={strokeWidth}
                strokeDasharray={dashArray}
                strokeLinecap="round"
                fill="none"
                opacity={opacity}
              />
              {conn.label ? (
                <SvgText
                  x={mid.x}
                  y={mid.y - 6}
                  fill={strokeColor}
                  fontSize={10}
                  fontWeight="600"
                  textAnchor="middle"
                  opacity={0.85}
                >
                  {conn.label}
                </SvgText>
              ) : null}
            </React.Fragment>
          );
        })}
      </Svg>
    );
  }, [currentStrategy, visibleConnections, getNodePos]);

  // ============================================================
  // RENDER: Strategy List
  // ============================================================
  const renderStrategyList = () => (
    <ScrollView style={styles.listContainer} showsVerticalScrollIndicator={false}>
      <View style={styles.listHeader}>
        <View style={styles.listHeaderIcon}>
          <GitBranch size={28} color={Colors.dark.accent} />
        </View>
        <View>
          <Text style={styles.listTitle}>Game Map</Text>
          <Text style={styles.listSubtitle}>Build your tactical decision tree</Text>
        </View>
      </View>

      <TouchableOpacity
        style={styles.createBtn}
        onPress={() => setShowNewStrategyModal(true)}
        activeOpacity={0.8}
      >
        <LinearGradient
          colors={[Colors.dark.accent, Colors.dark.gradient.end]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.createBtnGrad}
        >
          <Plus size={22} color={Colors.dark.background} />
          <Text style={styles.createBtnText}>New Game Plan</Text>
        </LinearGradient>
      </TouchableOpacity>

      {strategies.length === 0 ? (
        <View style={styles.emptyState}>
          <View style={styles.emptyCircle}>
            <Target size={48} color={Colors.dark.accent} />
          </View>
          <Text style={styles.emptyTitle}>No game plans yet</Text>
          <Text style={styles.emptyDesc}>
            Map out your BJJ strategy — connect positions, submissions, sweeps, and escapes into a
            visual decision tree.
          </Text>
        </View>
      ) : (
        <View style={styles.cardList}>
          {strategies.map((strat, i) => (
            <TouchableOpacity
              key={strat.id}
              onPress={() => {
                setSelectedStrategyId(strat.id);
                setSelectedNodeId(null);
                setScale(1);
                setViewOffset({ x: 0, y: 0 });
                setFocusMode(false);
                dragOffsets.current = {};
              }}
              activeOpacity={0.8}
            >
              <View style={styles.cardWrap}>
                <LinearGradient
                  colors={[
                    `${Object.values(CATEGORY_COLORS)[i % 6]}12`,
                    'transparent',
                  ]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.cardGrad}
                >
                  <View style={styles.card}>
                    <View
                      style={[
                        styles.cardIcon,
                        {
                          backgroundColor: `${
                            Object.values(CATEGORY_COLORS)[i % 6]
                          }18`,
                        },
                      ]}
                    >
                      <GitBranch
                        size={22}
                        color={Object.values(CATEGORY_COLORS)[i % 6]}
                      />
                    </View>
                    <View style={styles.cardInfo}>
                      <Text style={styles.cardName}>{strat.name}</Text>
                      {strat.description ? (
                        <Text style={styles.cardDesc} numberOfLines={1}>
                          {strat.description}
                        </Text>
                      ) : null}
                      <View style={styles.cardMeta}>
                        <View style={styles.metaPill}>
                          <Text style={styles.metaPillText}>
                            {strat.nodes.length} techniques
                          </Text>
                        </View>
                        {strat.connections.length > 0 && (
                          <View style={styles.metaPill}>
                            <Text style={styles.metaPillText}>
                              {strat.connections.length} links
                            </Text>
                          </View>
                        )}
                      </View>
                    </View>
                    <TouchableOpacity
                      onPress={() => handleDeleteStrategy(strat.id)}
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                      style={styles.cardDelete}
                    >
                      <Trash2 size={16} color={Colors.dark.error} />
                    </TouchableOpacity>
                    <ChevronRight size={18} color={Colors.dark.textMuted} />
                  </View>
                </LinearGradient>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      )}
      <View style={{ height: 120 }} />
    </ScrollView>
  );

  // ============================================================
  // RENDER: Canvas
  // ============================================================
  const renderCanvas = () => {
    if (!currentStrategy) return null;
    const hasNodes = currentStrategy.nodes.length > 0;
    const selNode = selectedNodeId
      ? currentStrategy.nodes.find((n) => n.id === selectedNodeId)
      : null;

    return (
      <View style={styles.canvasRoot}>
        {/* ---- Header ---- */}
        <View style={styles.canvasHeader}>
          <TouchableOpacity
            onPress={() => {
              setSelectedStrategyId(null);
              setSelectedNodeId(null);
              setFocusMode(false);
              dragOffsets.current = {};
            }}
            style={styles.canvasBackBtn}
          >
            <X size={22} color={Colors.dark.text} />
          </TouchableOpacity>

          <View style={styles.canvasHeaderCenter}>
            <Text style={styles.canvasTitle} numberOfLines={1}>
              {currentStrategy.name}
            </Text>
            <Text style={styles.canvasSubtitle}>
              {currentStrategy.nodes.length} nodes · {currentStrategy.connections.length} links
            </Text>
          </View>

          {/* Focus mode toggle */}
          <TouchableOpacity
            onPress={handleToggleFocus}
            style={[
              styles.focusBtn,
              focusMode && styles.focusBtnActive,
            ]}
            activeOpacity={0.7}
          >
            {focusMode ? (
              <EyeOff size={18} color={Colors.dark.background} />
            ) : (
              <Eye size={18} color={Colors.dark.accent} />
            )}
          </TouchableOpacity>

          {/* Add node button */}
          <TouchableOpacity
            style={[
              styles.addBtn,
              !canCreateNode && styles.addBtnDisabled,
            ]}
            onPress={() => setShowAddNodeModal(true)}
            disabled={!canCreateNode}
            activeOpacity={0.7}
          >
            <Plus
              size={18}
              color={canCreateNode ? Colors.dark.background : Colors.dark.textMuted}
            />
          </TouchableOpacity>
        </View>

        {/* ---- Selected node action bar ---- */}
        {selNode && !focusMode && (
          <View style={styles.selBar}>
            <View style={styles.selBarLeft}>
              <View
                style={[
                  styles.selBarDot,
                  { backgroundColor: getNodeLevelColor(selNode) },
                ]}
              />
              <Text style={styles.selBarText} numberOfLines={1}>
                {selNode.label}
              </Text>
            </View>
            <View style={styles.selBarActions}>
              <TouchableOpacity
                style={styles.selBarBtn}
                onPress={() => setShowAddNodeModal(true)}
              >
                <Plus size={16} color={Colors.dark.accent} />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.selBarBtn}
                onPress={() => handleDeleteNode(selNode.id)}
              >
                <Trash2 size={16} color={Colors.dark.error} />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.selBarBtn}
                onPress={() => setSelectedNodeId(null)}
              >
                <X size={16} color={Colors.dark.textMuted} />
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* ---- Canvas area ---- */}
        <View style={styles.canvasArea} {...canvasPanResponder.current!.panHandlers}>
          {!hasNodes ? (
            <TouchableOpacity
              style={styles.emptyCanvas}
              onPress={() => setShowAddNodeModal(true)}
              activeOpacity={0.8}
            >
              <View style={styles.emptyCanvasInner}>
                <Plus size={40} color={Colors.dark.accent} />
                <Text style={styles.emptyCanvasTitle}>Start your game plan</Text>
                <Text style={styles.emptyCanvasDesc}>
                  Tap here to add your first technique from the vault
                </Text>
              </View>
            </TouchableOpacity>
          ) : (
            <View style={styles.canvasViewport}>
              <View
                style={[
                  styles.canvasContent,
                  {
                    transform: [
                      { translateX: -viewOffset.x * scale },
                      { translateY: -viewOffset.y * scale },
                      { scale },
                    ],
                  },
                ]}
              >
                {renderConnections()}
                {currentStrategy.nodes.map((node) => renderNode(node))}
              </View>
            </View>
          )}
        </View>

        {/* ---- Zoom controls ---- */}
        {hasNodes && (
          <View style={styles.zoomPanel}>
            <TouchableOpacity style={styles.zoomBtn} onPress={handleZoomIn}>
              <ZoomIn size={18} color={Colors.dark.text} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.zoomBtn} onPress={handleZoomOut}>
              <ZoomOut size={18} color={Colors.dark.text} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.zoomBtn} onPress={handleResetView}>
              <Maximize size={18} color={Colors.dark.text} />
            </TouchableOpacity>
            <Text style={styles.zoomLabel}>{Math.round(scale * 100)}%</Text>
          </View>
        )}

        {/* ---- Focus mode indicator ---- */}
        {focusMode && (
          <View style={styles.focusIndicator}>
            <Eye size={14} color={Colors.dark.accent} />
            <Text style={styles.focusIndicatorText}>Focus Mode</Text>
          </View>
        )}

        {/* ---- Level legend (when empty) ---- */}
        {!hasNodes && (
          <View style={styles.legendBar}>
            <Text style={styles.legendTitle}>Node colors by level:</Text>
            <View style={styles.legendRow}>
              {(['beginner', 'intermediate', 'pro'] as const).map((lvl) => (
                <View key={lvl} style={styles.legendItem}>
                  <View
                    style={[
                      styles.legendDot,
                      { backgroundColor: LEVEL_COLORS[lvl] },
                    ]}
                  />
                  <Text style={styles.legendText}>{lvl}</Text>
                </View>
              ))}
            </View>
          </View>
        )}
      </View>
    );
  };

  // ============================================================
  // RENDER: Bottom panel (node details)
  // ============================================================
  const renderBottomPanel = () => {
    if (!currentStrategy || !selectedNodeId) return null;
    const node = currentStrategy.nodes.find((n) => n.id === selectedNodeId);
    if (!node) return null;
    const tech = techniques.find((t) => t.id === node.techniqueId);
    const levelColor = getNodeLevelColor(node);
    const catColor = CATEGORY_COLORS[node.category];

    return (
      <View style={styles.bottomPanel}>
        <View style={styles.bottomPanelHandle} />
        <View style={styles.bottomPanelContent}>
          <View style={styles.bpRow}>
            <View style={styles.bpLeft}>
              <Text style={styles.bpName}>{node.label}</Text>
              <View style={styles.bpTags}>
                <View style={[styles.bpTag, { backgroundColor: `${catColor}20` }]}>
                  <Text style={[styles.bpTagText, { color: catColor }]}>
                    {node.category}
                  </Text>
                </View>
                {tech?.level && (
                  <View
                    style={[
                      styles.bpTag,
                      { backgroundColor: `${levelColor}20` },
                    ]}
                  >
                    <View
                      style={[
                        styles.bpTagDot,
                        { backgroundColor: levelColor },
                      ]}
                    />
                    <Text style={[styles.bpTagText, { color: levelColor }]}>
                      {tech.level}
                    </Text>
                  </View>
                )}
              </View>
            </View>
            <View style={styles.bpActions}>
              <TouchableOpacity
                style={styles.bpAction}
                onPress={() => setShowAddNodeModal(true)}
              >
                <GitBranch size={18} color={Colors.dark.accent} />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.bpAction}
                onPress={() => handleDeleteNode(node.id)}
              >
                <Trash2 size={18} color={Colors.dark.error} />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>
    );
  };

  // ============================================================
  // RENDER: Modals
  // ============================================================
  const renderNewStrategyModal = () => (
    <Modal visible={showNewStrategyModal} transparent animationType="fade">
      <View style={styles.modalOverlay}>
        {Platform.OS !== 'web' ? (
          <BlurView intensity={20} tint="dark" style={StyleSheet.absoluteFill} />
        ) : (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.7)' }]} />
        )}
        <View style={styles.modalCard}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>New Game Plan</Text>
            <TouchableOpacity onPress={() => setShowNewStrategyModal(false)}>
              <X size={22} color={Colors.dark.text} />
            </TouchableOpacity>
          </View>
          <TextInput
            style={styles.modalInput}
            placeholder="Strategy name (e.g. Closed Guard System)"
            placeholderTextColor={Colors.dark.textMuted}
            value={newStrategyName}
            onChangeText={setNewStrategyName}
            autoFocus
          />
          <TextInput
            style={[styles.modalInput, styles.modalInputMulti]}
            placeholder="Description (optional)"
            placeholderTextColor={Colors.dark.textMuted}
            value={newStrategyDesc}
            onChangeText={setNewStrategyDesc}
            multiline
            numberOfLines={3}
          />
          <TouchableOpacity
            style={styles.modalSubmit}
            onPress={handleCreateStrategy}
          >
            <LinearGradient
              colors={[Colors.dark.accent, Colors.dark.gradient.end]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.modalSubmitGrad}
            >
              <Text style={styles.modalSubmitText}>Create Game Plan</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );

  const renderAddNodeModal = () => (
    <Modal visible={showAddNodeModal} transparent animationType="slide">
      <View style={styles.modalOverlay}>
        <View style={styles.addNodeSheet}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Add Technique</Text>
            <TouchableOpacity onPress={() => setShowAddNodeModal(false)}>
              <X size={22} color={Colors.dark.text} />
            </TouchableOpacity>
          </View>

          {selectedNodeId && currentStrategy && (
            <View style={styles.linkInfo}>
              <Text style={styles.linkInfoText}>
                Linking from:{' '}
                {currentStrategy.nodes.find((n) => n.id === selectedNodeId)?.label ??
                  'selected node'}
              </Text>
            </View>
          )}

          <ScrollView
            style={styles.techScroll}
            showsVerticalScrollIndicator={false}
          >
            {techniques.length === 0 ? (
              <View style={styles.noTech}>
                <Layers size={40} color={Colors.dark.textMuted} />
                <Text style={styles.noTechTitle}>No techniques in vault</Text>
                <Text style={styles.noTechDesc}>
                  Add techniques to your vault first, then come back to build your
                  game plan.
                </Text>
                <TouchableOpacity
                  style={styles.goVaultBtn}
                  onPress={() => {
                    setShowAddNodeModal(false);
                    router.push('/(tabs)/vault');
                  }}
                >
                  <Text style={styles.goVaultBtnText}>Go to Vault</Text>
                </TouchableOpacity>
              </View>
            ) : (
              techniques.map((tech) => {
                const isAdded = currentStrategy?.nodes.some(
                  (n) => n.techniqueId === tech.id
                );
                const catColor = CATEGORY_COLORS[tech.category];
                const lvlColor =
                  LEVEL_COLORS[tech.level] ?? LEVEL_COLORS.beginner;
                return (
                  <TouchableOpacity
                    key={tech.id}
                    style={[
                      styles.techItem,
                      isAdded && styles.techItemDisabled,
                    ]}
                    onPress={() => !isAdded && handleAddNode(tech)}
                    disabled={isAdded}
                    activeOpacity={0.7}
                  >
                    <View
                      style={[
                        styles.techColorBar,
                        { backgroundColor: catColor },
                      ]}
                    />
                    <View style={styles.techContent}>
                      <Text style={styles.techName}>{tech.name}</Text>
                      <View style={styles.techMeta}>
                        <Text style={styles.techCat}>{tech.category}</Text>
                        <View
                          style={[
                            styles.techLevel,
                            { backgroundColor: `${lvlColor}20` },
                          ]}
                        >
                          <View
                            style={[
                              styles.techLevelDot,
                              { backgroundColor: lvlColor },
                            ]}
                          />
                          <Text
                            style={[
                              styles.techLevelText,
                              { color: lvlColor },
                            ]}
                          >
                            {tech.level}
                          </Text>
                        </View>
                      </View>
                    </View>
                    {isAdded && (
                      <Text style={styles.addedLabel}>Added</Text>
                    )}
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
    <View style={styles.root}>
      {selectedStrategyId ? renderCanvas() : renderStrategyList()}
      {renderBottomPanel()}
      {renderNewStrategyModal()}
      {renderAddNodeModal()}
    </View>
  );
}

// ============================================================
// STYLES
// ============================================================
const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.dark.background,
  },

  // ---- Strategy List ----
  listContainer: {
    flex: 1,
    paddingHorizontal: 20,
  },
  listHeader: {
    marginTop: 20,
    marginBottom: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  listHeaderIcon: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: `${Colors.dark.accent}15`,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listTitle: {
    fontSize: 28,
    fontWeight: '700' as const,
    color: Colors.dark.text,
    letterSpacing: -0.5,
  },
  listSubtitle: {
    fontSize: 14,
    color: Colors.dark.textSecondary,
    marginTop: 2,
  },
  createBtn: {
    marginBottom: 24,
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: Colors.dark.accent,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
  },
  createBtnGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    gap: 10,
  },
  createBtnText: {
    fontSize: 16,
    fontWeight: '600' as const,
    color: Colors.dark.background,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 80,
  },
  emptyCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: `${Colors.dark.accent}10`,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '700' as const,
    color: Colors.dark.text,
  },
  emptyDesc: {
    fontSize: 14,
    color: Colors.dark.textSecondary,
    textAlign: 'center',
    marginTop: 10,
    paddingHorizontal: 40,
    lineHeight: 21,
  },
  cardList: {
    gap: 12,
  },
  cardWrap: {
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.dark.cardBorder,
    backgroundColor: Colors.dark.surface,
  },
  cardGrad: {
    padding: 14,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  cardIcon: {
    width: 46,
    height: 46,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardInfo: {
    flex: 1,
    marginLeft: 14,
  },
  cardName: {
    fontSize: 16,
    fontWeight: '600' as const,
    color: Colors.dark.text,
  },
  cardDesc: {
    fontSize: 12,
    color: Colors.dark.textSecondary,
    marginTop: 2,
  },
  cardMeta: {
    flexDirection: 'row',
    marginTop: 8,
    gap: 6,
  },
  metaPill: {
    backgroundColor: Colors.dark.surfaceLight,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 7,
  },
  metaPillText: {
    fontSize: 10,
    color: Colors.dark.textMuted,
    fontWeight: '500' as const,
  },
  cardDelete: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: `${Colors.dark.error}15`,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },

  // ---- Canvas ----
  canvasRoot: {
    flex: 1,
  },
  canvasHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.dark.cardBorder,
    backgroundColor: Colors.dark.surface,
    gap: 10,
  },
  canvasBackBtn: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: Colors.dark.surfaceLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  canvasHeaderCenter: {
    flex: 1,
  },
  canvasTitle: {
    fontSize: 16,
    fontWeight: '700' as const,
    color: Colors.dark.text,
  },
  canvasSubtitle: {
    fontSize: 11,
    color: Colors.dark.textMuted,
    marginTop: 1,
  },
  focusBtn: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: Colors.dark.surfaceLight,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.dark.cardBorder,
  },
  focusBtnActive: {
    backgroundColor: Colors.dark.accent,
    borderColor: Colors.dark.accent,
  },
  addBtn: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: Colors.dark.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtnDisabled: {
    backgroundColor: Colors.dark.surfaceLight,
  },
  selBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: `${Colors.dark.accent}0A`,
    borderBottomWidth: 1,
    borderBottomColor: Colors.dark.cardBorder,
  },
  selBarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  selBarDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  selBarText: {
    fontSize: 13,
    color: Colors.dark.text,
    fontWeight: '500' as const,
  },
  selBarActions: {
    flexDirection: 'row',
    gap: 6,
  },
  selBarBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: Colors.dark.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // ---- Canvas viewport ----
  canvasArea: {
    flex: 1,
    overflow: 'hidden',
    backgroundColor: '#0A0A0C',
  },
  canvasViewport: {
    flex: 1,
    overflow: 'hidden',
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
  emptyCanvasInner: {
    alignItems: 'center',
    gap: 14,
  },
  emptyCanvasTitle: {
    fontSize: 18,
    fontWeight: '700' as const,
    color: Colors.dark.text,
  },
  emptyCanvasDesc: {
    fontSize: 13,
    color: Colors.dark.textSecondary,
    textAlign: 'center',
    paddingHorizontal: 40,
    lineHeight: 19,
  },

  // ---- Zoom ----
  zoomPanel: {
    position: 'absolute',
    right: 12,
    top: 130,
    backgroundColor: Colors.dark.surface,
    borderRadius: 12,
    padding: 5,
    gap: 4,
    borderWidth: 1,
    borderColor: Colors.dark.cardBorder,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 5,
  },
  zoomBtn: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: Colors.dark.surfaceLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomLabel: {
    fontSize: 9,
    color: Colors.dark.textMuted,
    textAlign: 'center',
    fontWeight: '600' as const,
  },

  // ---- Focus indicator ----
  focusIndicator: {
    position: 'absolute',
    left: 16,
    bottom: 80,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: `${Colors.dark.accent}20`,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: `${Colors.dark.accent}30`,
  },
  focusIndicatorText: {
    fontSize: 12,
    fontWeight: '600' as const,
    color: Colors.dark.accent,
  },

  // ---- Legend ----
  legendBar: {
    backgroundColor: Colors.dark.surfaceLight,
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderTopWidth: 1,
    borderTopColor: Colors.dark.cardBorder,
  },
  legendTitle: {
    fontSize: 11,
    color: Colors.dark.textMuted,
    fontWeight: '600' as const,
    marginBottom: 6,
  },
  legendRow: {
    flexDirection: 'row',
    gap: 16,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  legendText: {
    fontSize: 10,
    color: Colors.dark.textMuted,
    textTransform: 'capitalize',
  },

  // ---- Bottom panel ----
  bottomPanel: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Colors.dark.surface,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderTopWidth: 1,
    borderColor: Colors.dark.cardBorder,
    paddingBottom: 30,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 10,
  },
  bottomPanelHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.dark.textMuted,
    alignSelf: 'center',
    marginTop: 10,
    marginBottom: 6,
  },
  bottomPanelContent: {
    paddingHorizontal: 18,
  },
  bpRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  bpLeft: {
    flex: 1,
  },
  bpName: {
    fontSize: 18,
    fontWeight: '700' as const,
    color: Colors.dark.text,
  },
  bpTags: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  bpTag: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    gap: 5,
  },
  bpTagText: {
    fontSize: 11,
    fontWeight: '600' as const,
    textTransform: 'capitalize',
  },
  bpTagDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  bpActions: {
    flexDirection: 'row',
    gap: 10,
  },
  bpAction: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: Colors.dark.surfaceLight,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // ---- Node shapes ----
  nodeContainer: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  nodeLabel: {
    fontSize: 10,
    fontWeight: '700' as const,
    color: Colors.dark.text,
    textAlign: 'center',
    lineHeight: 13,
    paddingHorizontal: 6,
  },
  nodeLabelSmall: {
    fontSize: 9,
    fontWeight: '700' as const,
    color: Colors.dark.text,
    textAlign: 'center',
    lineHeight: 12,
    paddingHorizontal: 4,
  },
  nodeLabelTiny: {
    fontSize: 9,
    fontWeight: '700' as const,
    color: Colors.dark.text,
    textAlign: 'center',
    marginLeft: 4,
  },
  nodeIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginBottom: 4,
  },
  aGameBadge: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#FFD700',
    alignItems: 'center',
    justifyContent: 'center',
  },
  aGameText: {
    fontSize: 10,
    fontWeight: '800' as const,
    color: '#000',
  },

  // Position node (rounded rect)
  positionNode: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
    shadowOpacity: 0.3,
    elevation: 5,
    paddingHorizontal: 8,
  },

  // Submission node (circle)
  submissionNode: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
    shadowOpacity: 0.3,
    elevation: 5,
    gap: 3,
  },

  // Sweep node (diamond via rotation)
  sweepNode: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
    shadowOpacity: 0.3,
    elevation: 5,
    transform: [{ rotate: '45deg' }],
  },
  diamondInner: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    transform: [{ rotate: '-45deg' }],
    width: '100%',
    height: '100%',
  },

  // Escape node (hexagon via SVG)
  escapeWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  escapeContent: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    zIndex: 1,
  },

  // Transition node (pill)
  transitionNode: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2.5,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 4,
    shadowOpacity: 0.2,
    elevation: 3,
    paddingHorizontal: 10,
    gap: 5,
  },

  selectionDot: {
    position: 'absolute',
    bottom: -6,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: Colors.dark.background,
  },

  // ---- Modals ----
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCard: {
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
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700' as const,
    color: Colors.dark.text,
  },
  modalInput: {
    backgroundColor: Colors.dark.surfaceLight,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 15,
    color: Colors.dark.text,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Colors.dark.cardBorder,
  },
  modalInputMulti: {
    height: 80,
    textAlignVertical: 'top',
    paddingTop: 14,
  },
  modalSubmit: {
    borderRadius: 14,
    overflow: 'hidden',
    marginTop: 6,
  },
  modalSubmitGrad: {
    paddingVertical: 16,
    alignItems: 'center',
  },
  modalSubmitText: {
    fontSize: 16,
    fontWeight: '600' as const,
    color: Colors.dark.background,
  },

  // ---- Add node sheet ----
  addNodeSheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Colors.dark.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: SCREEN_HEIGHT * 0.7,
    padding: 22,
    borderWidth: 1,
    borderColor: Colors.dark.cardBorder,
  },
  linkInfo: {
    backgroundColor: `${Colors.dark.accent}12`,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    marginBottom: 10,
  },
  linkInfoText: {
    fontSize: 12,
    color: Colors.dark.accent,
    fontWeight: '500' as const,
  },
  techScroll: {
    marginTop: 6,
  },
  techItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    backgroundColor: Colors.dark.surfaceLight,
    borderRadius: 14,
    overflow: 'hidden',
  },
  techItemDisabled: {
    opacity: 0.4,
  },
  techColorBar: {
    width: 4,
    alignSelf: 'stretch',
  },
  techContent: {
    flex: 1,
    padding: 13,
  },
  techName: {
    fontSize: 14,
    fontWeight: '600' as const,
    color: Colors.dark.text,
  },
  techMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    gap: 8,
  },
  techCat: {
    fontSize: 11,
    color: Colors.dark.textMuted,
    textTransform: 'capitalize',
  },
  techLevel: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 5,
    gap: 4,
  },
  techLevelDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  techLevelText: {
    fontSize: 9,
    fontWeight: '600' as const,
    textTransform: 'capitalize',
  },
  addedLabel: {
    fontSize: 10,
    color: Colors.dark.textMuted,
    fontStyle: 'italic',
    marginRight: 12,
  },
  noTech: {
    paddingVertical: 36,
    alignItems: 'center',
    gap: 10,
  },
  noTechTitle: {
    fontSize: 16,
    fontWeight: '600' as const,
    color: Colors.dark.text,
    marginTop: 6,
  },
  noTechDesc: {
    fontSize: 13,
    color: Colors.dark.textSecondary,
    textAlign: 'center',
    paddingHorizontal: 20,
    lineHeight: 18,
  },
  goVaultBtn: {
    backgroundColor: Colors.dark.accent,
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: 12,
    marginTop: 6,
  },
  goVaultBtnText: {
    fontSize: 14,
    fontWeight: '600' as const,
    color: Colors.dark.background,
  },
});
