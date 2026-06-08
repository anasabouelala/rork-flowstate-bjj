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
  Animated,
  LayoutChangeEvent,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Plus,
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
  Star,
  Link2,
  Gauge,
  Pencil,
  Sparkles,
  Unlink,
  Check,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import Colors from '@/constants/colors';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { useApp } from '@/context/AppContext';
import { useLanguage } from '@/context/LanguageContext';
import { useRouter } from 'expo-router';
import {
  Technique,
  MindmapNode,
  TechniqueCategory,
  MindmapConnection,
  ConnectionStyle,
} from '@/types';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// World coordinate space (nodes live here; the canvas is virtually infinite).
const WORLD_ORIGIN_X = 2000;
const FIRST_NODE_Y = 600;
const MIN_SCALE = 0.3;
const MAX_SCALE = 2.5;

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);
const haptic = (style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light) => {
  if (Platform.OS !== 'web') Haptics.impactAsync(style).catch(() => {});
};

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
    default:
      return 'position';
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

const CONNECTION_STYLES: { key: ConnectionStyle; label: string }[] = [
  { key: 'solid', label: 'Standard' },
  { key: 'dashed', label: 'Optional' },
  { key: 'glowing', label: 'High %' },
  { key: 'danger', label: 'Risky' },
];

// Confidence buckets — how dialed-in you are with a technique.
interface ConfidenceLevel {
  key: string;
  label: string;
  value: number;
  color: string;
}
const CONFIDENCE_LEVELS: ConfidenceLevel[] = [
  { key: 'drilling', label: 'Drilling', value: 33, color: '#FF9800' },
  { key: 'rolling', label: 'Rolling', value: 66, color: '#00D4FF' },
  { key: 'mastered', label: 'Mastered', value: 100, color: '#39FF14' },
];
const confidenceColor = (v?: number): string => {
  if (v == null) return Colors.dark.textMuted;
  if (v <= 40) return CONFIDENCE_LEVELS[0].color;
  if (v <= 75) return CONFIDENCE_LEVELS[1].color;
  return CONFIDENCE_LEVELS[2].color;
};

// ---- Auto-layout: arrange the graph as a tidy top-down workflow tree ----
function tidyLayout(nodes: MindmapNode[], connections: MindmapConnection[]): MindmapNode[] {
  if (nodes.length === 0) return nodes;
  const SPACING_X = 200;
  const SPACING_Y = 240;

  const ids = new Set(nodes.map((n) => n.id));
  const children = new Map<string, string[]>();
  const indeg = new Map<string, number>(nodes.map((n) => [n.id, 0]));
  for (const c of connections) {
    if (!ids.has(c.fromNodeId) || !ids.has(c.toNodeId)) continue;
    if (!children.has(c.fromNodeId)) children.set(c.fromNodeId, []);
    children.get(c.fromNodeId)!.push(c.toNodeId);
    indeg.set(c.toNodeId, (indeg.get(c.toNodeId) ?? 0) + 1);
  }

  // Roots = no incoming edge (fall back to first node if the graph is a cycle).
  let roots = nodes.filter((n) => (indeg.get(n.id) ?? 0) === 0).map((n) => n.id);
  if (roots.length === 0) roots = [nodes[0].id];

  const visited = new Set<string>();
  const xOf = new Map<string, number>();
  const depthOf = new Map<string, number>();
  let leafCursor = 0;

  const place = (id: string, depth: number) => {
    if (visited.has(id)) return;
    visited.add(id);
    depthOf.set(id, depth);
    const kids = (children.get(id) ?? []).filter((k) => !visited.has(k));
    if (kids.length === 0) {
      xOf.set(id, leafCursor * SPACING_X);
      leafCursor += 1;
      return;
    }
    let sum = 0;
    let cnt = 0;
    for (const k of kids) {
      place(k, depth + 1);
      if (xOf.has(k)) {
        sum += xOf.get(k)!;
        cnt += 1;
      }
    }
    xOf.set(id, cnt ? sum / cnt : leafCursor++ * SPACING_X);
  };

  for (const r of roots) place(r, 0);
  // Any node not reachable from a root (disconnected island) gets its own column.
  for (const n of nodes) if (!visited.has(n.id)) place(n.id, 0);

  const xsAll = [...xOf.values()];
  const mid = (Math.min(...xsAll) + Math.max(...xsAll)) / 2;

  return nodes.map((n) => ({
    ...n,
    x: WORLD_ORIGIN_X + ((xOf.get(n.id) ?? 0) - mid),
    y: FIRST_NODE_Y + (depthOf.get(n.id) ?? 0) * SPACING_Y,
  }));
}

// ============================================================
// CONNECTOR LINE (View-based, no SVG)
// ============================================================
const ConnectorLine = React.memo(function ConnectorLine({
  fromX,
  fromY,
  toX,
  toY,
  color,
  connStyle,
  label,
  dim,
}: {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  color: string;
  connStyle?: ConnectionStyle;
  label?: string;
  dim?: boolean;
}) {
  const dx = toX - fromX;
  const dy = toY - fromY;
  const length = Math.sqrt(dx * dx + dy * dy);
  const angle = Math.atan2(dy, dx) * (180 / Math.PI);
  const midX = (fromX + toX) / 2;
  const midY = (fromY + toY) / 2;

  if (length < 1) return null;

  const isDashed = connStyle === 'dashed';
  const isGlowing = connStyle === 'glowing';
  const h = isGlowing ? 3 : 2;
  const baseOpacity = isGlowing ? 0.9 : 0.5;
  const opacity = dim ? baseOpacity * 0.25 : baseOpacity;

  return (
    <>
      <View
        style={{
          position: 'absolute',
          left: fromX,
          top: fromY - h / 2,
          width: length,
          height: h,
          backgroundColor: color,
          opacity,
          transformOrigin: 'left center',
          transform: [{ rotate: `${angle}deg` }],
          borderRadius: h / 2,
        }}
        pointerEvents="none"
      />
      {isDashed && (
        <View
          style={{
            position: 'absolute',
            left: fromX,
            top: fromY - h / 2,
            width: length,
            height: h,
            transformOrigin: 'left center',
            transform: [{ rotate: `${angle}deg` }],
            flexDirection: 'row',
            overflow: 'hidden',
          }}
          pointerEvents="none"
        >
          {Array.from({ length: Math.floor(length / 14) }).map((_, i) => (
            <View
              key={i}
              style={{
                width: 8,
                height: h,
                backgroundColor: color,
                opacity,
                borderRadius: h / 2,
                marginRight: 6,
              }}
            />
          ))}
        </View>
      )}
      {label ? (
        <View
          style={{
            position: 'absolute',
            left: midX - 60,
            top: midY - 20,
            width: 120,
            alignItems: 'center',
          }}
          pointerEvents="none"
        >
          <View style={styles.connLabelPill}>
            <Text style={[styles.connLabelText, { color }]} numberOfLines={1}>
              {label}
            </Text>
          </View>
        </View>
      ) : null}
    </>
  );
});

// ============================================================
// NODE VIEW (memoized; owns its own Animated drag => no global re-render)
// ============================================================
interface NodeViewProps {
  node: MindmapNode;
  isSelected: boolean;
  isLinkSource: boolean;
  faded: boolean;
  levelColor: string;
  scaleRef: React.MutableRefObject<number>;
  onSelect: (id: string) => void;
  onDragStart: (id: string) => void;
  onDragEnd: () => void;
  onCommit: (id: string, centerX: number, centerY: number) => void;
}

const NodeView = React.memo(
  function NodeView({
    node,
    isSelected,
    isLinkSource,
    faded,
    levelColor,
    scaleRef,
    onSelect,
    onDragStart,
    onDragEnd,
    onCommit,
  }: NodeViewProps) {
    const shape = categoryToShape(node.category);
    const geom = shapeToGeom(shape);

    // Top-left of the node in world coords.
    const initialTL = { x: node.x - geom.w / 2, y: node.y - geom.h / 2 };
    const pos = useRef(new Animated.ValueXY(initialTL)).current;
    const posNum = useRef(initialTL);
    const dragStart = useRef(initialTL);

    // Keep the animated position in sync if the node moves from elsewhere
    // (add/delete/reset). After our own drag this is a no-op (same value).
    useEffect(() => {
      const tl = { x: node.x - geom.w / 2, y: node.y - geom.h / 2 };
      pos.setValue(tl);
      posNum.current = tl;
    }, [node.x, node.y, geom.w, geom.h, pos]);

    const gesture = useMemo(
      () =>
        Gesture.Pan()
          .minDistance(8)
          .maxPointers(1)
          .onStart(() => {
            dragStart.current = { ...posNum.current };
            onDragStart(node.id);
            haptic();
          })
          .onUpdate((e) => {
            const s = scaleRef.current || 1;
            const nx = dragStart.current.x + e.translationX / s;
            const ny = dragStart.current.y + e.translationY / s;
            pos.setValue({ x: nx, y: ny });
            posNum.current = { x: nx, y: ny };
          })
          .onEnd(() => {
            const cx = posNum.current.x + geom.w / 2;
            const cy = posNum.current.y + geom.h / 2;
            onCommit(node.id, cx, cy);
            onDragEnd();
            haptic();
          })
          .onFinalize(() => {
            onDragEnd();
          }),
      [node.id, geom.w, geom.h, scaleRef, onDragStart, onDragEnd, onCommit, pos],
    );

    const borderColor = isLinkSource
      ? '#FFD700'
      : isSelected
        ? Colors.dark.accent
        : levelColor;
    const bgColor = isSelected ? `${Colors.dark.accent}25` : `${levelColor}18`;
    const confColor = confidenceColor(node.confidence);

    return (
      <Animated.View
        style={[
          styles.nodeContainer,
          {
            width: geom.w,
            height: geom.h,
            opacity: faded ? 0.12 : 1,
            zIndex: isSelected || isLinkSource ? 100 : faded ? 0 : 5,
            transform: pos.getTranslateTransform(),
          },
        ]}
      >
        <GestureDetector gesture={gesture}>
          <View>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => onSelect(node.id)}
              style={{ width: geom.w, height: geom.h }}
            >
              {shape === 'position' && (
                <View
                  style={[
                    styles.positionNode,
                    {
                      borderColor,
                      backgroundColor: bgColor,
                      width: geom.w,
                      height: geom.h,
                      borderRadius: geom.borderRadius,
                    },
                  ]}
                >
                  <Target size={14} color={borderColor} style={{ marginBottom: 4 }} />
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

              {shape === 'submission' && (
                <View
                  style={[
                    styles.submissionNode,
                    {
                      borderColor,
                      backgroundColor: bgColor,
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

              {shape === 'sweep' && (
                <View
                  style={[
                    styles.sweepNode,
                    {
                      borderColor,
                      backgroundColor: bgColor,
                      width: geom.w,
                      height: geom.h,
                      borderRadius: geom.borderRadius,
                    },
                  ]}
                >
                  <View style={styles.diamondInner}>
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

              {shape === 'escape' && (
                <View style={[styles.escapeWrapper, { width: geom.w, height: geom.h }]}>
                  <View
                    style={[
                      styles.hexagonShape,
                      {
                        width: geom.w,
                        height: geom.h,
                        borderColor,
                        backgroundColor: bgColor,
                      },
                    ]}
                  >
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

              {shape === 'transition' && (
                <View
                  style={[
                    styles.transitionNode,
                    {
                      borderColor,
                      backgroundColor: bgColor,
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

            {(isSelected || isLinkSource) && (
              <View
                style={[
                  styles.selectionRing,
                  {
                    width: geom.w + 8,
                    height: geom.h + 8,
                    borderRadius: geom.borderRadius + 4,
                    borderColor: isLinkSource ? '#FFD700' : Colors.dark.accent,
                  },
                ]}
                pointerEvents="none"
              />
            )}

            {/* A-game star badge */}
            {node.isAGame && (
              <View style={styles.starBadge} pointerEvents="none">
                <Star size={11} color="#1A1A1A" fill="#1A1A1A" />
              </View>
            )}

            {/* Confidence bar */}
            {node.confidence != null && (
              <View style={[styles.confTrack, { width: geom.w * 0.66 }]} pointerEvents="none">
                <View
                  style={{
                    width: `${clamp(node.confidence, 0, 100)}%`,
                    height: '100%',
                    borderRadius: 2,
                    backgroundColor: confColor,
                  }}
                />
              </View>
            )}
          </View>
        </GestureDetector>
      </Animated.View>
    );
  },
  (prev, next) =>
    prev.node === next.node &&
    prev.isSelected === next.isSelected &&
    prev.isLinkSource === next.isLinkSource &&
    prev.faded === next.faded &&
    prev.levelColor === next.levelColor,
);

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
    addConnectionToStrategy,
    removeConnectionFromStrategy,
  } = useApp();
  const { t } = useLanguage();
  const router = useRouter();

  // ---- Strategy selection ----
  const [selectedStrategyId, setSelectedStrategyId] = useState<string | null>(null);
  const [showNewStrategyModal, setShowNewStrategyModal] = useState(false);
  const [showAddNodeModal, setShowAddNodeModal] = useState(false);
  const [newStrategyName, setNewStrategyName] = useState('');
  const [newStrategyDesc, setNewStrategyDesc] = useState('');
  const [linkLabel, setLinkLabel] = useState('');

  // ---- Canvas state ----
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [focusMode, setFocusMode] = useState(false);
  const [zoomPct, setZoomPct] = useState(100);
  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);

  // ---- Linking & connection editing ----
  const [linkingFromId, setLinkingFromId] = useState<string | null>(null);
  const linkingFromIdRef = useRef<string | null>(null);
  linkingFromIdRef.current = linkingFromId;
  const [editingConn, setEditingConn] = useState<MindmapConnection | null>(null);
  const [connLabelDraft, setConnLabelDraft] = useState('');
  const [connStyleDraft, setConnStyleDraft] = useState<ConnectionStyle>('solid');

  // ---- Animated canvas transform (no re-render on pan/zoom) ----
  const panX = useRef(new Animated.Value(0)).current;
  const panY = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const panXRef = useRef(0);
  const panYRef = useRef(0);
  const scaleRef = useRef(1);
  const panStart = useRef({ x: 0, y: 0 });
  const pinchStart = useRef({ scale: 1, panX: 0, panY: 0, fx: 0, fy: 0 });

  const areaRef = useRef({ width: SCREEN_WIDTH, height: SCREEN_HEIGHT });
  const pendingCenterRef = useRef<{ x: number; y: number } | null>(null);

  // Keep numeric refs in sync with the animated values (JS-thread listeners,
  // no React re-render).
  useEffect(() => {
    const idX = panX.addListener(({ value }) => (panXRef.current = value));
    const idY = panY.addListener(({ value }) => (panYRef.current = value));
    const idS = scaleAnim.addListener(({ value }) => (scaleRef.current = value));
    return () => {
      panX.removeListener(idX);
      panY.removeListener(idY);
      scaleAnim.removeListener(idS);
    };
  }, [panX, panY, scaleAnim]);

  // ---- Refs to avoid stale closures inside gestures ----
  const selectedNodeRef = useRef(selectedNodeId);
  selectedNodeRef.current = selectedNodeId;

  const updateNodePosRef = useRef(updateNodePosition);
  updateNodePosRef.current = updateNodePosition;
  const addConnRef = useRef(addConnectionToStrategy);
  addConnRef.current = addConnectionToStrategy;

  // ---- Current strategy ----
  const currentStrategy = useMemo(() => {
    if (!selectedStrategyId) return null;
    return strategies.find((s) => s.id === selectedStrategyId) ?? null;
  }, [selectedStrategyId, strategies]);

  const strategyRef = useRef(currentStrategy);
  useEffect(() => {
    strategyRef.current = currentStrategy;
  }, [currentStrategy]);

  // ---- Center the viewport on a world point ----
  const centerOn = useCallback(
    (wx: number, wy: number, s?: number, animate = false, vFactor = 2.6) => {
      const scl = s ?? scaleRef.current ?? 1;
      const { width, height } = areaRef.current;
      const tx = width / 2 - scl * wx;
      const ty = height / vFactor - scl * wy;
      if (animate) {
        Animated.parallel([
          Animated.timing(panX, { toValue: tx, duration: 280, useNativeDriver: false }),
          Animated.timing(panY, { toValue: ty, duration: 280, useNativeDriver: false }),
          Animated.timing(scaleAnim, { toValue: scl, duration: 280, useNativeDriver: false }),
        ]).start();
      } else {
        panX.setValue(tx);
        panY.setValue(ty);
        scaleAnim.setValue(scl);
      }
      panXRef.current = tx;
      panYRef.current = ty;
      scaleRef.current = scl;
      setZoomPct(Math.round(scl * 100));
    },
    [panX, panY, scaleAnim],
  );

  // When entering a strategy (and once we know the canvas size), center it.
  const applyPendingCenter = useCallback(() => {
    const target = pendingCenterRef.current;
    if (!target || areaRef.current.width <= 0) return;
    pendingCenterRef.current = null;
    centerOn(target.x, target.y, 1, false);
  }, [centerOn]);

  useEffect(() => {
    if (!selectedStrategyId) return;
    const strat = strategies.find((s) => s.id === selectedStrategyId);
    const first = strat?.nodes[0];
    pendingCenterRef.current = first
      ? { x: first.x, y: first.y }
      : { x: WORLD_ORIGIN_X, y: FIRST_NODE_Y };
    applyPendingCenter();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedStrategyId]);

  const onCanvasLayout = useCallback(
    (e: LayoutChangeEvent) => {
      const { width, height } = e.nativeEvent.layout;
      areaRef.current = { width, height };
      applyPendingCenter();
    },
    [applyPendingCenter],
  );

  // ---- Focus mode: filter visible nodes & connections ----
  const { visibleNodes, visibleConnections } = useMemo(() => {
    if (!currentStrategy)
      return { visibleNodes: [] as MindmapNode[], visibleConnections: [] as MindmapConnection[] };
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
        (c) => connectedIds.has(c.fromNodeId) && connectedIds.has(c.toNodeId),
      ),
    };
  }, [currentStrategy, focusMode, selectedNodeId]);

  // ---- Node level color ----
  const getNodeLevelColor = useCallback(
    (node: MindmapNode): string => {
      const tech = techniques.find((tq) => tq.id === node.techniqueId);
      if (tech?.level) return LEVEL_COLORS[tech.level] ?? LEVEL_COLORS.beginner;
      return LEVEL_COLORS.beginner;
    },
    [techniques],
  );

  const canCreateNode = useMemo(() => {
    if (!currentStrategy) return false;
    if (currentStrategy.nodes.length === 0) return true;
    return selectedNodeId !== null;
  }, [currentStrategy, selectedNodeId]);

  // ============================================================
  // GESTURES: pan + pinch (Animated, zero re-render)
  // ============================================================
  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .minDistance(10)
        .maxPointers(1)
        .averageTouches(true)
        .onStart(() => {
          panStart.current = { x: panXRef.current, y: panYRef.current };
        })
        .onUpdate((e) => {
          const nx = panStart.current.x + e.translationX;
          const ny = panStart.current.y + e.translationY;
          panX.setValue(nx);
          panY.setValue(ny);
          panXRef.current = nx;
          panYRef.current = ny;
        }),
    [panX, panY],
  );

  const pinchGesture = useMemo(
    () =>
      Gesture.Pinch()
        .onStart((e) => {
          pinchStart.current = {
            scale: scaleRef.current,
            panX: panXRef.current,
            panY: panYRef.current,
            fx: e.focalX,
            fy: e.focalY,
          };
        })
        .onUpdate((e) => {
          const s0 = pinchStart.current.scale || 1;
          const ns = clamp(s0 * e.scale, MIN_SCALE, MAX_SCALE);
          // Keep the world point under the fingers anchored.
          const wx = (pinchStart.current.fx - pinchStart.current.panX) / s0;
          const wy = (pinchStart.current.fy - pinchStart.current.panY) / s0;
          const ntx = pinchStart.current.fx - ns * wx;
          const nty = pinchStart.current.fy - ns * wy;
          scaleAnim.setValue(ns);
          panX.setValue(ntx);
          panY.setValue(nty);
          scaleRef.current = ns;
          panXRef.current = ntx;
          panYRef.current = nty;
        })
        .onEnd(() => {
          setZoomPct(Math.round(scaleRef.current * 100));
        }),
    [panX, panY, scaleAnim],
  );

  const canvasGesture = useMemo(
    () => Gesture.Simultaneous(panGesture, pinchGesture),
    [panGesture, pinchGesture],
  );

  // ============================================================
  // ZOOM CONTROLS
  // ============================================================
  const applyZoom = useCallback(
    (next: number) => {
      const ns = clamp(next, MIN_SCALE, MAX_SCALE);
      // Zoom around the center of the visible area.
      const { width, height } = areaRef.current;
      const cx = width / 2;
      const cy = height / 2;
      const s0 = scaleRef.current || 1;
      const wx = (cx - panXRef.current) / s0;
      const wy = (cy - panYRef.current) / s0;
      const ntx = cx - ns * wx;
      const nty = cy - ns * wy;
      Animated.parallel([
        Animated.timing(scaleAnim, { toValue: ns, duration: 160, useNativeDriver: false }),
        Animated.timing(panX, { toValue: ntx, duration: 160, useNativeDriver: false }),
        Animated.timing(panY, { toValue: nty, duration: 160, useNativeDriver: false }),
      ]).start();
      scaleRef.current = ns;
      panXRef.current = ntx;
      panYRef.current = nty;
      setZoomPct(Math.round(ns * 100));
      haptic();
    },
    [panX, panY, scaleAnim],
  );

  const handleZoomIn = useCallback(() => applyZoom(scaleRef.current + 0.25), [applyZoom]);
  const handleZoomOut = useCallback(() => applyZoom(scaleRef.current - 0.25), [applyZoom]);

  // ============================================================
  // STRATEGY CRUD
  // ============================================================
  const resetCanvas = useCallback(() => {
    setSelectedNodeId(null);
    setFocusMode(false);
    setDraggingNodeId(null);
    setLinkingFromId(null);
  }, []);

  const handleCreateStrategy = useCallback(() => {
    if (!newStrategyName.trim()) {
      Alert.alert('Error', 'Please enter a game plan name');
      return;
    }
    const s = createStrategy(newStrategyName.trim(), newStrategyDesc.trim() || undefined);
    setNewStrategyName('');
    setNewStrategyDesc('');
    setShowNewStrategyModal(false);
    resetCanvas();
    setSelectedStrategyId(s.id);
    if (Platform.OS !== 'web')
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }, [newStrategyName, newStrategyDesc, createStrategy, resetCanvas]);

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
              resetCanvas();
            }
          },
        },
      ]);
    },
    [deleteStrategy, selectedStrategyId, t, resetCanvas],
  );

  // ============================================================
  // NODE: select / drag / add / delete
  // ============================================================
  const handleNodeSelect = useCallback((nodeId: string) => {
    const fromId = linkingFromIdRef.current;
    if (fromId) {
      if (fromId === nodeId) {
        setLinkingFromId(null);
        haptic();
        return;
      }
      const strat = strategyRef.current;
      if (strat) {
        const exists = strat.connections.some(
          (c) =>
            (c.fromNodeId === fromId && c.toNodeId === nodeId) ||
            (c.fromNodeId === nodeId && c.toNodeId === fromId),
        );
        if (exists) {
          Alert.alert('Already linked', 'These two techniques are already connected.');
        } else {
          addConnRef.current(strat.id, {
            id: `c_${Date.now()}`,
            fromNodeId: fromId,
            toNodeId: nodeId,
          });
          if (Platform.OS !== 'web')
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        }
      }
      setLinkingFromId(null);
      setSelectedNodeId(nodeId);
      return;
    }
    setSelectedNodeId((prev) => (prev === nodeId ? null : nodeId));
    haptic();
  }, []);

  const handleStartLink = useCallback(() => {
    if (!selectedNodeRef.current) return;
    setLinkingFromId(selectedNodeRef.current);
    haptic(Haptics.ImpactFeedbackStyle.Medium);
  }, []);

  const toggleAGame = useCallback(
    (nodeId: string) => {
      const strat = strategyRef.current;
      if (!strat) return;
      updateStrategy(strat.id, {
        nodes: strat.nodes.map((n) => (n.id === nodeId ? { ...n, isAGame: !n.isAGame } : n)),
      });
      haptic();
    },
    [updateStrategy],
  );

  const setConfidence = useCallback(
    (nodeId: string, value: number) => {
      const strat = strategyRef.current;
      if (!strat) return;
      updateStrategy(strat.id, {
        nodes: strat.nodes.map((n) =>
          n.id === nodeId ? { ...n, confidence: n.confidence === value ? undefined : value } : n,
        ),
      });
      haptic();
    },
    [updateStrategy],
  );

  const openConnEditor = useCallback((conn: MindmapConnection) => {
    setEditingConn(conn);
    setConnLabelDraft(conn.label ?? '');
    setConnStyleDraft(conn.style ?? 'solid');
    haptic();
  }, []);

  const saveConn = useCallback(() => {
    const strat = strategyRef.current;
    const conn = editingConn;
    if (!strat || !conn) return;
    updateStrategy(strat.id, {
      connections: strat.connections.map((c) =>
        c.id === conn.id
          ? { ...c, label: connLabelDraft.trim() || undefined, style: connStyleDraft }
          : c,
      ),
    });
    setEditingConn(null);
    if (Platform.OS !== 'web')
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }, [editingConn, connLabelDraft, connStyleDraft, updateStrategy]);

  const deleteConn = useCallback(() => {
    const strat = strategyRef.current;
    const conn = editingConn;
    if (!strat || !conn) return;
    removeConnectionFromStrategy(strat.id, conn.id);
    setEditingConn(null);
    haptic();
  }, [editingConn, removeConnectionFromStrategy]);

  const fitAll = useCallback(
    (nodesArg?: MindmapNode[], animate = true) => {
      const nodes = nodesArg ?? strategyRef.current?.nodes;
      if (!nodes || nodes.length === 0) return;
      const xs = nodes.map((n) => n.x);
      const ys = nodes.map((n) => n.y);
      const minX = Math.min(...xs) - 130;
      const maxX = Math.max(...xs) + 130;
      const minY = Math.min(...ys) - 130;
      const maxY = Math.max(...ys) + 130;
      const bw = Math.max(maxX - minX, 1);
      const bh = Math.max(maxY - minY, 1);
      const { width, height } = areaRef.current;
      const s = clamp(Math.min(width / bw, height / bh), MIN_SCALE, MAX_SCALE);
      centerOn((minX + maxX) / 2, (minY + maxY) / 2, s, animate, 2.1);
      haptic();
    },
    [centerOn],
  );

  const handleTidy = useCallback(() => {
    const strat = strategyRef.current;
    if (!strat || strat.nodes.length === 0) return;
    const laid = tidyLayout(strat.nodes, strat.connections);
    updateStrategy(strat.id, { nodes: laid });
    setLinkingFromId(null);
    requestAnimationFrame(() => fitAll(laid, true));
    if (Platform.OS !== 'web')
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }, [updateStrategy, fitAll]);

  const handleNodeDragStart = useCallback((nodeId: string) => {
    setDraggingNodeId(nodeId);
  }, []);

  const handleNodeDragEnd = useCallback(() => {
    setDraggingNodeId(null);
  }, []);

  const handleNodeCommit = useCallback((nodeId: string, cx: number, cy: number) => {
    const strat = strategyRef.current;
    if (strat) updateNodePosRef.current(strat.id, nodeId, cx, cy);
  }, []);

  const handleAddNode = useCallback(
    (technique: Technique) => {
     try {
      const strat = strategyRef.current;
      if (!strat) return;

      if (strat.nodes.some((n) => n.techniqueId === technique.id)) {
        Alert.alert('Already added', 'This technique is already on this game plan.');
        return;
      }

      const parentId = selectedNodeRef.current;
      const nodeId = `n_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

      let nx: number;
      let ny: number;
      if (strat.nodes.length === 0) {
        nx = WORLD_ORIGIN_X;
        ny = FIRST_NODE_Y;
      } else if (parentId) {
        const parent = strat.nodes.find((n) => n.id === parentId);
        if (parent) {
          const children = strat.connections.filter((c) => c.fromNodeId === parentId);
          const idx = children.length;
          const dir = idx % 2 === 0 ? 1 : -1;
          const step = Math.floor(idx / 2) + 1;
          nx = parent.x + dir * 200 * step;
          ny = parent.y + 240 + Math.floor(idx / 2) * 40;
        } else {
          nx = WORLD_ORIGIN_X + (Math.random() - 0.5) * 200;
          ny = FIRST_NODE_Y + strat.nodes.length * 100;
        }
      } else {
        nx = WORLD_ORIGIN_X + (Math.random() - 0.5) * 300;
        ny = FIRST_NODE_Y + strat.nodes.length * 120;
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
      const makeLink = parentId && strat.nodes.length > 0;
      const updatedConnections = makeLink
        ? [
            ...strat.connections,
            {
              id: `c_${Date.now()}`,
              fromNodeId: parentId as string,
              toNodeId: nodeId,
              label: linkLabel.trim() || undefined,
            },
          ]
        : strat.connections;

      updateStrategy(strat.id, {
        nodes: updatedNodes,
        connections: updatedConnections,
      });

      setLinkLabel('');
      setSelectedNodeId(nodeId);
      setShowAddNodeModal(false);
      // Bring the new node into view.
      requestAnimationFrame(() => centerOn(nx, ny, scaleRef.current, true));
      if (Platform.OS !== 'web')
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
     } catch (e: any) {
      console.log('💥 [handleAddNode]', e?.message, '\n', e?.stack);
      Alert.alert('Add failed', String(e?.message ?? e));
     }
    },
    [updateStrategy, linkLabel, centerOn],
  );

  const handleDeleteNode = useCallback(
    (nodeId: string) => {
      if (!currentStrategy) return;
      Alert.alert('Delete node', 'Remove this technique and its links?', [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            removeNodeFromStrategy(currentStrategy.id, nodeId);
            setSelectedNodeId(null);
          },
        },
      ]);
    },
    [currentStrategy, removeNodeFromStrategy],
  );

  // ---- Link two existing selected nodes (optional manual linking) ----
  const handleToggleFocus = useCallback(() => {
    setFocusMode((prev) => {
      const next = !prev;
      if (next && selectedNodeRef.current && strategyRef.current) {
        const node = strategyRef.current.nodes.find((n) => n.id === selectedNodeRef.current);
        if (node) centerOn(node.x, node.y, 1.2, true);
      }
      return next;
    });
    haptic(Haptics.ImpactFeedbackStyle.Medium);
  }, [centerOn]);

  // ============================================================
  // RENDER: Connections
  // ============================================================
  const renderConnections = useCallback(() => {
    if (!currentStrategy) return null;
    return (
      <>
        {visibleConnections.map((conn) => {
          const from = currentStrategy.nodes.find((n) => n.id === conn.fromNodeId);
          const to = currentStrategy.nodes.find((n) => n.id === conn.toNodeId);
          if (!from || !to) return null;

          const fromGeom = shapeToGeom(categoryToShape(from.category));
          const toGeom = shapeToGeom(categoryToShape(to.category));

          const startY = from.y + fromGeom.h / 2;
          const endY = to.y - toGeom.h / 2;

          const connStyle: ConnectionStyle = conn.style ?? 'solid';
          const color = CONNECTION_STYLE_COLORS[connStyle];
          const dim =
            draggingNodeId === conn.fromNodeId || draggingNodeId === conn.toNodeId;

          const midX = (from.x + to.x) / 2;
          const midY = (startY + endY) / 2;

          return (
            <React.Fragment key={conn.id}>
              <ConnectorLine
                fromX={from.x}
                fromY={startY}
                toX={to.x}
                toY={endY}
                color={color}
                connStyle={connStyle}
                label={conn.label}
                dim={dim}
              />
              {!dim && (
                <TouchableOpacity
                  onPress={() => openConnEditor(conn)}
                  activeOpacity={0.7}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  style={[
                    styles.connHandle,
                    { left: midX - 13, top: midY - 13, borderColor: color },
                  ]}
                >
                  <Pencil size={11} color={color} />
                </TouchableOpacity>
              )}
            </React.Fragment>
          );
        })}
      </>
    );
  }, [currentStrategy, visibleConnections, draggingNodeId, openConnEditor]);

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
          <Text style={styles.listSubtitle}>Build your game like a workflow</Text>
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
            Map out your BJJ game — chain positions, submissions, sweeps, and escapes into a visual
            workflow. Each link is a trigger that takes you to the next step.
          </Text>
        </View>
      ) : (
        <View style={styles.cardList}>
          {strategies.map((strat, i) => (
            <TouchableOpacity
              key={strat.id}
              onPress={() => {
                resetCanvas();
                setSelectedStrategyId(strat.id);
              }}
              activeOpacity={0.8}
            >
              <View style={styles.cardWrap}>
                <LinearGradient
                  colors={[`${Object.values(CATEGORY_COLORS)[i % 6]}12`, 'transparent']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.cardGrad}
                >
                  <View style={styles.card}>
                    <View
                      style={[
                        styles.cardIcon,
                        { backgroundColor: `${Object.values(CATEGORY_COLORS)[i % 6]}18` },
                      ]}
                    >
                      <GitBranch size={22} color={Object.values(CATEGORY_COLORS)[i % 6]} />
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
                          <Text style={styles.metaPillText}>{strat.nodes.length} techniques</Text>
                        </View>
                        {strat.connections.length > 0 && (
                          <View style={styles.metaPill}>
                            <Text style={styles.metaPillText}>{strat.connections.length} links</Text>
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
              resetCanvas();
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

          <TouchableOpacity
            onPress={handleToggleFocus}
            style={[styles.focusBtn, focusMode && styles.focusBtnActive]}
            activeOpacity={0.7}
          >
            {focusMode ? (
              <EyeOff size={18} color={Colors.dark.background} />
            ) : (
              <Eye size={18} color={Colors.dark.accent} />
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.addBtn, !canCreateNode && styles.addBtnDisabled]}
            onPress={() => setShowAddNodeModal(true)}
            disabled={!canCreateNode}
            activeOpacity={0.7}
          >
            <Plus size={18} color={canCreateNode ? Colors.dark.background : Colors.dark.textMuted} />
          </TouchableOpacity>
        </View>

        {/* ---- Workflow hint / linking banner ---- */}
        {hasNodes &&
          (linkingFromId ? (
            <TouchableOpacity
              style={styles.linkBanner}
              onPress={() => setLinkingFromId(null)}
              activeOpacity={0.85}
            >
              <Link2 size={14} color="#1A1A1A" />
              <Text style={styles.linkBannerText} numberOfLines={1}>
                Tap a target node to draw the link · tap here to cancel
              </Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.hintBar}>
              <GitBranch size={13} color={Colors.dark.accent} />
              <Text style={styles.hintText} numberOfLines={1}>
                {selectedNodeId
                  ? 'Tap + for next step · drag to move · tap a ✎ to edit a link'
                  : 'Tap a node to select it, then + adds the next step'}
              </Text>
            </View>
          ))}

        {/* ---- Selected node action bar ---- */}
        {selNode && !focusMode && (
          <View style={styles.selBar}>
            <View style={styles.selBarLeft}>
              <View style={[styles.selBarDot, { backgroundColor: getNodeLevelColor(selNode) }]} />
              <Text style={styles.selBarText} numberOfLines={1}>
                {selNode.label}
              </Text>
            </View>
            <View style={styles.selBarActions}>
              <TouchableOpacity style={styles.selBarBtn} onPress={() => setShowAddNodeModal(true)}>
                <Plus size={16} color={Colors.dark.accent} />
              </TouchableOpacity>
              <TouchableOpacity style={styles.selBarBtn} onPress={handleStartLink}>
                <Link2 size={16} color={Colors.dark.accent} />
              </TouchableOpacity>
              <TouchableOpacity style={styles.selBarBtn} onPress={() => setSelectedNodeId(null)}>
                <X size={16} color={Colors.dark.textMuted} />
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* ---- Canvas area ---- */}
        <View style={styles.canvasArea} onLayout={onCanvasLayout}>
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
                  Tap here to add your first technique. From there, select it and keep adding the
                  next steps to grow your workflow.
                </Text>
              </View>
            </TouchableOpacity>
          ) : (
            <GestureDetector gesture={canvasGesture}>
              <View style={styles.canvasViewport} collapsable={false}>
                <Animated.View
                  style={[
                    styles.canvasContent,
                    {
                      transform: [
                        { translateX: panX },
                        { translateY: panY },
                        { scale: scaleAnim },
                      ],
                    },
                  ]}
                >
                  {renderConnections()}
                  {visibleNodes.map((node) => (
                    <NodeView
                      key={node.id}
                      node={node}
                      isSelected={selectedNodeId === node.id}
                      isLinkSource={linkingFromId === node.id}
                      faded={focusMode && selectedNodeId !== null && selectedNodeId !== node.id}
                      levelColor={getNodeLevelColor(node)}
                      scaleRef={scaleRef}
                      onSelect={handleNodeSelect}
                      onDragStart={handleNodeDragStart}
                      onDragEnd={handleNodeDragEnd}
                      onCommit={handleNodeCommit}
                    />
                  ))}
                </Animated.View>
              </View>
            </GestureDetector>
          )}
        </View>

        {/* ---- Zoom / layout controls ---- */}
        {hasNodes && (
          <View style={styles.zoomPanel}>
            <TouchableOpacity style={[styles.zoomBtn, styles.zoomBtnAccent]} onPress={handleTidy}>
              <Sparkles size={18} color={Colors.dark.accent} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.zoomBtn} onPress={() => fitAll()}>
              <Maximize size={18} color={Colors.dark.text} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.zoomBtn} onPress={handleZoomIn}>
              <ZoomIn size={18} color={Colors.dark.text} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.zoomBtn} onPress={handleZoomOut}>
              <ZoomOut size={18} color={Colors.dark.text} />
            </TouchableOpacity>
            <Text style={styles.zoomLabel}>{zoomPct}%</Text>
          </View>
        )}

        {focusMode && (
          <View style={styles.focusIndicator}>
            <Eye size={14} color={Colors.dark.accent} />
            <Text style={styles.focusIndicatorText}>Focus Mode</Text>
          </View>
        )}

        {!hasNodes && (
          <View style={styles.legendBar}>
            <Text style={styles.legendTitle}>Node colors by level:</Text>
            <View style={styles.legendRow}>
              {(['beginner', 'intermediate', 'pro'] as const).map((lvl) => (
                <View key={lvl} style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: LEVEL_COLORS[lvl] }]} />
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
  // RENDER: Bottom panel
  // ============================================================
  const renderBottomPanel = () => {
    if (!currentStrategy || !selectedNodeId) return null;
    const node = currentStrategy.nodes.find((n) => n.id === selectedNodeId);
    if (!node) return null;
    const tech = techniques.find((tq) => tq.id === node.techniqueId);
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
                  <Text style={[styles.bpTagText, { color: catColor }]}>{node.category}</Text>
                </View>
                {tech?.level && (
                  <View style={[styles.bpTag, { backgroundColor: `${levelColor}20` }]}>
                    <View style={[styles.bpTagDot, { backgroundColor: levelColor }]} />
                    <Text style={[styles.bpTagText, { color: levelColor }]}>{tech.level}</Text>
                  </View>
                )}
              </View>
            </View>
            <View style={styles.bpActions}>
              <TouchableOpacity
                style={[styles.bpAction, node.isAGame && styles.bpActionStarActive]}
                onPress={() => toggleAGame(node.id)}
              >
                <Star
                  size={18}
                  color={node.isAGame ? '#1A1A1A' : '#FFD700'}
                  fill={node.isAGame ? '#1A1A1A' : 'transparent'}
                />
              </TouchableOpacity>
              <TouchableOpacity style={styles.bpAction} onPress={() => setShowAddNodeModal(true)}>
                <GitBranch size={18} color={Colors.dark.accent} />
              </TouchableOpacity>
              <TouchableOpacity style={styles.bpAction} onPress={() => handleDeleteNode(node.id)}>
                <Trash2 size={18} color={Colors.dark.error} />
              </TouchableOpacity>
            </View>
          </View>

          {/* ---- Confidence ---- */}
          <View style={styles.confRow}>
            <View style={styles.confLabelWrap}>
              <Gauge size={13} color={Colors.dark.textMuted} />
              <Text style={styles.confLabel}>Confidence</Text>
            </View>
            <View style={styles.confChips}>
              {CONFIDENCE_LEVELS.map((lvl) => {
                const active = node.confidence === lvl.value;
                return (
                  <TouchableOpacity
                    key={lvl.key}
                    onPress={() => setConfidence(node.id, lvl.value)}
                    activeOpacity={0.8}
                    style={[
                      styles.confChip,
                      active && { backgroundColor: `${lvl.color}22`, borderColor: lvl.color },
                    ]}
                  >
                    {active && <Check size={11} color={lvl.color} />}
                    <Text style={[styles.confChipText, active && { color: lvl.color }]}>
                      {lvl.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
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
            placeholder="Game plan name (e.g. Closed Guard System)"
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
          <TouchableOpacity style={styles.modalSubmit} onPress={handleCreateStrategy}>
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

  const parentNodeLabel =
    selectedNodeId && currentStrategy
      ? currentStrategy.nodes.find((n) => n.id === selectedNodeId)?.label
      : null;

  const renderAddNodeModal = () => (
    <Modal visible={showAddNodeModal} transparent animationType="slide">
      <View style={styles.modalOverlay}>
        <View style={styles.addNodeSheet}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>
              {parentNodeLabel ? 'Add Next Step' : 'Add Technique'}
            </Text>
            <TouchableOpacity
              onPress={() => {
                setShowAddNodeModal(false);
                setLinkLabel('');
              }}
            >
              <X size={22} color={Colors.dark.text} />
            </TouchableOpacity>
          </View>

          {parentNodeLabel && (
            <View style={styles.linkInfo}>
              <Text style={styles.linkInfoText}>
                Linking from: <Text style={{ fontWeight: '700' }}>{parentNodeLabel}</Text>
              </Text>
              <TextInput
                style={styles.linkLabelInput}
                placeholder="Trigger / transition (optional) — e.g. they posture up"
                placeholderTextColor={Colors.dark.textMuted}
                value={linkLabel}
                onChangeText={setLinkLabel}
              />
            </View>
          )}

          <ScrollView style={styles.techScroll} showsVerticalScrollIndicator={false}>
            {techniques.length === 0 ? (
              <View style={styles.noTech}>
                <Layers size={40} color={Colors.dark.textMuted} />
                <Text style={styles.noTechTitle}>No techniques in vault</Text>
                <Text style={styles.noTechDesc}>
                  Add techniques to your vault first, then come back to build your game plan.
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
                const isAdded = currentStrategy?.nodes.some((n) => n.techniqueId === tech.id);
                const catColor = CATEGORY_COLORS[tech.category];
                const lvlColor = LEVEL_COLORS[tech.level] ?? LEVEL_COLORS.beginner;
                return (
                  <TouchableOpacity
                    key={tech.id}
                    style={[styles.techItem, isAdded && styles.techItemDisabled]}
                    onPress={() => !isAdded && handleAddNode(tech)}
                    disabled={isAdded}
                    activeOpacity={0.7}
                  >
                    <View style={[styles.techColorBar, { backgroundColor: catColor }]} />
                    <View style={styles.techContent}>
                      <Text style={styles.techName}>{tech.name}</Text>
                      <View style={styles.techMeta}>
                        <Text style={styles.techCat}>{tech.category}</Text>
                        <View style={[styles.techLevel, { backgroundColor: `${lvlColor}20` }]}>
                          <View style={[styles.techLevelDot, { backgroundColor: lvlColor }]} />
                          <Text style={[styles.techLevelText, { color: lvlColor }]}>
                            {tech.level}
                          </Text>
                        </View>
                      </View>
                    </View>
                    {isAdded && <Text style={styles.addedLabel}>Added</Text>}
                  </TouchableOpacity>
                );
              })
            )}
            <View style={{ height: 20 }} />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );

  const renderConnEditor = () => {
    const conn = editingConn;
    const fromLabel = conn
      ? currentStrategy?.nodes.find((n) => n.id === conn.fromNodeId)?.label
      : null;
    const toLabel = conn
      ? currentStrategy?.nodes.find((n) => n.id === conn.toNodeId)?.label
      : null;
    return (
      <Modal visible={!!editingConn} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          {Platform.OS !== 'web' ? (
            <BlurView intensity={20} tint="dark" style={StyleSheet.absoluteFill} />
          ) : (
            <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.7)' }]} />
          )}
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Edit Link</Text>
              <TouchableOpacity onPress={() => setEditingConn(null)}>
                <X size={22} color={Colors.dark.text} />
              </TouchableOpacity>
            </View>

            {conn && (
              <View style={styles.connPathRow}>
                <Text style={styles.connPathText} numberOfLines={1}>
                  {fromLabel}
                </Text>
                <ArrowRightLeft size={14} color={Colors.dark.textMuted} />
                <Text style={styles.connPathText} numberOfLines={1}>
                  {toLabel}
                </Text>
              </View>
            )}

            <TextInput
              style={styles.modalInput}
              placeholder="Trigger / transition (e.g. they posture up)"
              placeholderTextColor={Colors.dark.textMuted}
              value={connLabelDraft}
              onChangeText={setConnLabelDraft}
            />

            <Text style={styles.connStyleHeading}>Link type</Text>
            <View style={styles.connStyleRow}>
              {CONNECTION_STYLES.map((s) => {
                const active = connStyleDraft === s.key;
                const c = CONNECTION_STYLE_COLORS[s.key];
                return (
                  <TouchableOpacity
                    key={s.key}
                    onPress={() => setConnStyleDraft(s.key)}
                    activeOpacity={0.8}
                    style={[
                      styles.connStyleChip,
                      active && { borderColor: c, backgroundColor: `${c}1A` },
                    ]}
                  >
                    <View style={[styles.connStyleSwatch, { backgroundColor: c }]} />
                    <Text style={[styles.connStyleChipText, active && { color: c }]}>
                      {s.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.connEditorActions}>
              <TouchableOpacity style={styles.connDeleteBtn} onPress={deleteConn} activeOpacity={0.8}>
                <Unlink size={16} color={Colors.dark.error} />
                <Text style={styles.connDeleteText}>Delete</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.connSaveBtn} onPress={saveConn} activeOpacity={0.85}>
                <Text style={styles.connSaveText}>Save Link</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    );
  };

  return (
    <ErrorBoundary label="Game Map">
      <View style={styles.root}>
        {selectedStrategyId ? renderCanvas() : renderStrategyList()}
        {renderBottomPanel()}
        {renderNewStrategyModal()}
        {renderAddNodeModal()}
        {renderConnEditor()}
      </View>
    </ErrorBoundary>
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
  hintBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 16,
    paddingVertical: 7,
    backgroundColor: `${Colors.dark.accent}0C`,
  },
  hintText: {
    flex: 1,
    fontSize: 11.5,
    color: Colors.dark.textSecondary,
    fontWeight: '500' as const,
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
    ...StyleSheet.absoluteFillObject,
    overflow: 'visible',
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
    left: 0,
    top: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectionRing: {
    position: 'absolute',
    top: -4,
    left: -4,
    borderWidth: 3,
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
  escapeWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  hexagonShape: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderRadius: 20,
    gap: 2,
    transform: [{ rotate: '30deg' }],
    overflow: 'hidden',
  },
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

  // ---- Connection label ----
  connLabelPill: {
    backgroundColor: '#16161A',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: Colors.dark.cardBorder,
  },
  connLabelText: {
    fontSize: 9,
    fontWeight: '700' as const,
    textAlign: 'center',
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
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    marginBottom: 10,
    gap: 8,
  },
  linkInfoText: {
    fontSize: 12,
    color: Colors.dark.accent,
    fontWeight: '500' as const,
  },
  linkLabelInput: {
    backgroundColor: Colors.dark.surfaceLight,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: Colors.dark.text,
    borderWidth: 1,
    borderColor: Colors.dark.cardBorder,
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

  // ---- Linking banner ----
  linkBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 9,
    backgroundColor: '#FFD700',
  },
  linkBannerText: {
    flex: 1,
    fontSize: 12,
    color: '#1A1A1A',
    fontWeight: '700' as const,
  },

  // ---- Zoom panel accent button ----
  zoomBtnAccent: {
    backgroundColor: `${Colors.dark.accent}1F`,
    borderWidth: 1,
    borderColor: `${Colors.dark.accent}55`,
  },

  // ---- Node overlays ----
  starBadge: {
    position: 'absolute',
    top: -7,
    right: -7,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#FFD700',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: Colors.dark.background,
  },
  confTrack: {
    position: 'absolute',
    bottom: -8,
    alignSelf: 'center',
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.12)',
    overflow: 'hidden',
  },

  // ---- Connection handle (tap to edit) ----
  connHandle: {
    position: 'absolute',
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#16161A',
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 6,
  },

  // ---- Bottom panel: star + confidence ----
  bpActionStarActive: {
    backgroundColor: '#FFD700',
  },
  confRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 16,
    gap: 10,
  },
  confLabelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  confLabel: {
    fontSize: 12,
    color: Colors.dark.textMuted,
    fontWeight: '600' as const,
  },
  confChips: {
    flexDirection: 'row',
    gap: 6,
    flex: 1,
    justifyContent: 'flex-end',
  },
  confChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: Colors.dark.cardBorder,
    backgroundColor: Colors.dark.surfaceLight,
  },
  confChipText: {
    fontSize: 11,
    fontWeight: '600' as const,
    color: Colors.dark.textSecondary,
  },

  // ---- Connection editor ----
  connPathRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginBottom: 16,
    paddingHorizontal: 8,
  },
  connPathText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600' as const,
    color: Colors.dark.text,
    textAlign: 'center',
  },
  connStyleHeading: {
    fontSize: 12,
    color: Colors.dark.textMuted,
    fontWeight: '600' as const,
    marginTop: 4,
    marginBottom: 10,
  },
  connStyleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 18,
  },
  connStyleChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: Colors.dark.cardBorder,
    backgroundColor: Colors.dark.surfaceLight,
  },
  connStyleSwatch: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  connStyleChipText: {
    fontSize: 12,
    fontWeight: '600' as const,
    color: Colors.dark.textSecondary,
  },
  connEditorActions: {
    flexDirection: 'row',
    gap: 12,
  },
  connDeleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 15,
    paddingHorizontal: 18,
    borderRadius: 14,
    backgroundColor: `${Colors.dark.error}15`,
    borderWidth: 1,
    borderColor: `${Colors.dark.error}40`,
  },
  connDeleteText: {
    fontSize: 14,
    fontWeight: '600' as const,
    color: Colors.dark.error,
  },
  connSaveBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 15,
    borderRadius: 14,
    backgroundColor: Colors.dark.accent,
  },
  connSaveText: {
    fontSize: 15,
    fontWeight: '700' as const,
    color: Colors.dark.background,
  },
});
