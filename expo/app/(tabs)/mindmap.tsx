import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Modal,
  TextInput,
  Alert,
  Platform,
  Animated,
  Dimensions,
  PanResponder,
  type GestureResponderEvent,
  type PanResponderGestureState,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path, G, Rect, Text as SvgText, Polygon } from 'react-native-svg';
import {
  ChevronLeft,
  ChevronRight,
  X,
  Plus,
  Minus,
  Trash2,
  Star,
  FileText,
  Zap,
  Shield,
  Target,
  ArrowRightLeft,
  GitFork,
  ListTree,
  Layers,
  Check,
  ArrowRight,
  CornerDownRight,
  Maximize,
  Sparkles,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import Colors from '@/constants/colors';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { Entrance, PressableScale } from '@/components/motion';
import { Fonts } from '@/lib/typography';
import { useApp } from '@/context/AppContext';
import { useRouter } from 'expo-router';
import { Technique, MindmapNode, MindmapConnection, TechniqueCategory } from '@/types';

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');

const ORIGIN_X = 2000;
const ORIGIN_Y = 1000;
const TILE = 58; // the KNIME-style icon tile
const NODE_W = 112; // full node box (tile + title underneath)
const NODE_H = 104;
const POS_H = 36; // position/consequence chip height (small pill)
const POS_HIT_W = 116; // generous hit width for a position chip
const MIN_SCALE = 0.25;
const MAX_SCALE = 2.4;
const DETAIL_SCALE = 0.9; // above this zoom, node details appear

// Positions/consequences (mount, side control, back…) read as GOLD "checkpoint"
// chips — visually unmistakable from the technique tiles you act with.
const POS_GOLD = '#FFC93C';
const POS_SOFT = 'rgba(255,201,60,0.16)';
const POSITION_PRESETS = [
  'Mount',
  'Back control',
  'Side control',
  'Knee on belly',
  'North–south',
  'Closed guard',
  'Half guard',
  'Open guard',
  'Turtle',
  'Standing',
];

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);
const haptic = (s: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light) => {
  if (Platform.OS !== 'web') Haptics.impactAsync(s).catch(() => {});
};
const success = () => {
  if (Platform.OS !== 'web')
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
};

// ---- type system (color/label/icon) ----
type NodeType = 'position' | 'transition' | 'submission' | 'defense';
function typeOf(cat: TechniqueCategory): NodeType {
  switch (cat) {
    case 'submission':
      return 'submission';
    case 'escape':
      return 'defense';
    case 'guard':
      return 'position';
    default:
      return 'transition';
  }
}
const TYPE: Record<
  NodeType,
  { color: string; soft: string; label: string; Icon: React.ComponentType<{ size?: number; color?: string }> }
> = {
  position: { color: '#94A3B8', soft: 'rgba(148,163,184,0.16)', label: 'Position', Icon: Shield },
  transition: { color: '#3B9EFF', soft: 'rgba(59,158,255,0.16)', label: 'Transition', Icon: ArrowRightLeft },
  submission: { color: '#22C55E', soft: 'rgba(34,197,94,0.16)', label: 'Submission', Icon: Zap },
  defense: { color: '#FF8A4C', soft: 'rgba(255,138,76,0.16)', label: 'Defense', Icon: Target },
};

const CONF_LEVELS = [
  { key: 'drilling', label: 'Drilling', value: 33, color: '#F59E0B' },
  { key: 'rolling', label: 'Rolling', value: 66, color: '#2563EB' },
  { key: 'mastered', label: 'Mastered', value: 100, color: '#16A34A' },
];

// Distinct tile SHAPE per type (submission=circle, defense=square,
// position=rounded, transition=diamond) — quick visual read like a flowchart.
function tileShape(t: NodeType): { radius: number; rotate?: boolean } {
  switch (t) {
    case 'submission':
      return { radius: TILE / 2 }; // circle
    case 'defense':
      return { radius: 5 }; // square
    case 'transition':
      return { radius: 9, rotate: true }; // diamond
    case 'position':
    default:
      return { radius: 16 }; // rounded square
  }
}
const confDots = (c?: number) => (c == null ? 0 : c >= 100 ? 3 : c >= 66 ? 2 : 1);

// edge kind from target type: attack (→submission) vs recovery (→position/defense)
function edgeKind(targetType: NodeType): 'attack' | 'recovery' | 'normal' {
  if (targetType === 'submission') return 'attack';
  if (targetType === 'position' || targetType === 'defense') return 'recovery';
  return 'normal';
}

// ============================================================
// FORCE-DIRECTED AUTO-LAYOUT (clusters by connectivity)
// ============================================================
function forceLayout(nodes: MindmapNode[], connections: MindmapConnection[]): MindmapNode[] {
  const n = nodes.length;
  if (n === 0) return nodes;
  const pos = nodes.map((nd, i) => ({
    id: nd.id,
    x: nd.x || ORIGIN_X + Math.cos((i / n) * 6.28) * 300 + (Math.random() - 0.5) * 40,
    y: nd.y || ORIGIN_Y + Math.sin((i / n) * 6.28) * 300 + (Math.random() - 0.5) * 40,
  }));
  const idx = new Map(pos.map((p, i) => [p.id, i]));
  const edges = connections
    .filter((c) => idx.has(c.fromNodeId) && idx.has(c.toNodeId))
    .map((c) => [idx.get(c.fromNodeId)!, idx.get(c.toNodeId)!] as [number, number]);
  const REST = 230;
  const K_SPRING = 0.04;
  const K_REP = 90000;
  for (let it = 0; it < 320; it++) {
    const fx = new Array(n).fill(0);
    const fy = new Array(n).fill(0);
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        let dx = pos[i].x - pos[j].x;
        let dy = pos[i].y - pos[j].y;
        let d2 = dx * dx + dy * dy || 1;
        const f = K_REP / d2;
        const d = Math.sqrt(d2);
        fx[i] += (dx / d) * f;
        fy[i] += (dy / d) * f;
        fx[j] -= (dx / d) * f;
        fy[j] -= (dy / d) * f;
      }
    }
    for (const [a, b] of edges) {
      const dx = pos[b].x - pos[a].x;
      const dy = pos[b].y - pos[a].y;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      const f = (d - REST) * K_SPRING;
      fx[a] += (dx / d) * f;
      fy[a] += (dy / d) * f;
      fx[b] -= (dx / d) * f;
      fy[b] -= (dy / d) * f;
    }
    for (let i = 0; i < n; i++) {
      pos[i].x += clamp(fx[i], -40, 40);
      pos[i].y += clamp(fy[i], -40, 40);
    }
  }
  const cx = pos.reduce((s, p) => s + p.x, 0) / n;
  const cy = pos.reduce((s, p) => s + p.y, 0) / n;
  return nodes.map((nd) => {
    const p = pos[idx.get(nd.id)!];
    return { ...nd, x: ORIGIN_X + (p.x - cx), y: ORIGIN_Y + (p.y - cy) };
  });
}

// ============================================================
// EDGES — curved SVG connectors, recomputed live from node centers
// ============================================================
type Hi = 'normal' | 'dim' | 'bright' | 'path';

const isPos = (n: MindmapNode) => n.kind === 'position';
// color/icon/label for a node anywhere off-canvas (focus mode, detail sheet, list)
const visualOf = (
  n: MindmapNode,
): { color: string; soft: string; label: string; Icon: React.ComponentType<{ size?: number; color?: string }> } =>
  isPos(n) ? { color: POS_GOLD, soft: POS_SOFT, label: 'Position', Icon: Shield } : TYPE[typeOf(n.category)];
// how far the line stops short of a node so it docks cleanly on the tile/chip
const nodeRadius = (n: MindmapNode) => (isPos(n) ? POS_H / 2 : TILE / 2) + 7;
const edgeColorFor = (kind: 'attack' | 'recovery' | 'normal') =>
  kind === 'attack' ? TYPE.submission.color : kind === 'recovery' ? TYPE.defense.color : TYPE.transition.color;

const AnimatedPath = Animated.createAnimatedComponent(Path);

// One memoized connector. Curves via a quadratic Bézier whose control point bows
// perpendicular to the chord — the link bends instead of running dead straight,
// and stays welded to both tiles while a node is dragged. Memo means only the
// edges touching a dragged node actually re-render.
const EdgePath = React.memo(function EdgePath({
  d, color, width, opacity, glow, arrow, label, lx, ly,
}: {
  d: string; color: string; width: number; opacity: number; glow: boolean;
  arrow: string; label?: string; lx: number; ly: number;
}) {
  const lw = label ? label.length * 6.4 + 16 : 0;
  return (
    <G>
      {glow ? <Path d={d} stroke={color} strokeWidth={width + 7} strokeOpacity={0.16} fill="none" strokeLinecap="round" /> : null}
      <Path d={d} stroke={color} strokeWidth={width} strokeOpacity={opacity} fill="none" strokeLinecap="round" />
      {arrow ? <Polygon points={arrow} fill={color} opacity={opacity} /> : null}
      {label ? (
        <G>
          <Rect x={lx - lw / 2} y={ly - 10} width={lw} height={20} rx={7} fill="#141720" stroke={color} strokeWidth={1} opacity={0.97} />
          <SvgText x={lx} y={ly + 4} fill={color} fontSize={10} fontWeight="700" textAnchor="middle">{label}</SvgText>
        </G>
      ) : null}
    </G>
  );
});

// The whole connector field lives in one SVG sized to the node bounds and placed
// INSIDE the transformed canvas, so it pans/zooms for free. Only node drags /
// auto-arrange recompute geometry (driven by a tick bump from the parent).
function EdgesLayer({
  nodes, connections, nodeById, centerMap, edgeHi, pulse, detail, tick,
}: {
  nodes: MindmapNode[];
  connections: MindmapConnection[];
  nodeById: Map<string, MindmapNode>;
  centerMap: Map<string, { x: number; y: number }>;
  edgeHi: (c: MindmapConnection) => Hi;
  pulse: Animated.Value;
  detail: boolean;
  tick: number; // re-render signal — bumped on drag / auto-arrange to recompute curves
}) {
  if (nodes.length === 0 || tick < 0) return null;
  const PAD = 260;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const n of nodes) {
    const c = centerMap.get(n.id) ?? { x: n.x, y: n.y };
    if (c.x < minX) minX = c.x;
    if (c.y < minY) minY = c.y;
    if (c.x > maxX) maxX = c.x;
    if (c.y > maxY) maxY = c.y;
  }
  const offX = minX - PAD, offY = minY - PAD;
  const W = maxX - minX + PAD * 2, H = maxY - minY + PAD * 2;

  const statics: React.ReactNode[] = [];
  const actives: React.ReactNode[] = [];
  for (const c of connections) {
    const f = centerMap.get(c.fromNodeId);
    const t = centerMap.get(c.toNodeId);
    const fn = nodeById.get(c.fromNodeId);
    const tn = nodeById.get(c.toNodeId);
    if (!f || !t || !fn || !tn) continue;
    const dx = t.x - f.x, dy = t.y - f.y;
    const len = Math.max(Math.hypot(dx, dy), 1);
    const ux = dx / len, uy = dy / len;
    const sx = f.x + ux * nodeRadius(fn) - offX;
    const sy = f.y + uy * nodeRadius(fn) - offY;
    const ex = t.x - ux * nodeRadius(tn) - offX;
    const ey = t.y - uy * nodeRadius(tn) - offY;
    const mx = (sx + ex) / 2, my = (sy + ey) / 2;
    const seLen = Math.max(Math.hypot(ex - sx, ey - sy), 1);
    const perpX = -(ey - sy) / seLen, perpY = (ex - sx) / seLen;
    const side = dx === 0 ? 1 : Math.sign(dx); // siblings fan to their own side
    const bow = clamp(seLen * 0.16, 14, 64) * side;
    const cxp = mx + perpX * bow, cyp = my + perpY * bow;
    const d = `M ${sx} ${sy} Q ${cxp} ${cyp} ${ex} ${ey}`;

    const hi = edgeHi(c);
    const kind = isPos(tn) ? 'recovery' : edgeKind(typeOf(tn.category));
    // OUTCOME wins the color: success = green, fail = red, else type/position color
    const color = c.outcome === 'success' ? Colors.dark.success
      : c.outcome === 'fail' ? Colors.dark.error
      : isPos(tn) ? POS_GOLD : edgeColorFor(kind);
    const width = hi === 'path' ? 4 : hi === 'bright' ? 3.4 : 2.2;
    const baseOp = hi === 'dim' ? 0.12 : hi === 'bright' ? 0.95 : 0.52;
    const glow = hi === 'path' || hi === 'bright';

    const ang = Math.atan2(ey - cyp, ex - cxp); // end tangent for arrowhead
    const aSize = hi === 'dim' ? 0 : 8.5;
    const arrow = aSize
      ? `${ex},${ey} ${ex - aSize * Math.cos(ang - 0.45)},${ey - aSize * Math.sin(ang - 0.45)} ${ex - aSize * Math.cos(ang + 0.45)},${ey - aSize * Math.sin(ang + 0.45)}`
      : '';

    const lx = 0.25 * sx + 0.5 * cxp + 0.25 * ex;
    const ly = 0.25 * sy + 0.5 * cyp + 0.25 * ey;
    const showLabel = !!c.label && (detail || hi === 'bright' || hi === 'path');
    const lw = c.label ? c.label.length * 6.4 + 16 : 0;

    if (hi === 'path') {
      actives.push(
        <G key={c.id}>
          <Path d={d} stroke={color} strokeWidth={width + 7} strokeOpacity={0.2} fill="none" strokeLinecap="round" />
          <AnimatedPath
            d={d}
            stroke={color}
            strokeWidth={width}
            fill="none"
            strokeLinecap="round"
            strokeOpacity={pulse.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }) as any}
          />
          {arrow ? <Polygon points={arrow} fill={color} /> : null}
          {showLabel ? (
            <G>
              <Rect x={lx - lw / 2} y={ly - 10} width={lw} height={20} rx={7} fill="#141720" stroke={color} strokeWidth={1} />
              <SvgText x={lx} y={ly + 4} fill={color} fontSize={10} fontWeight="700" textAnchor="middle">{c.label}</SvgText>
            </G>
          ) : null}
        </G>,
      );
    } else {
      statics.push(
        <EdgePath
          key={c.id}
          d={d}
          color={color}
          width={width}
          opacity={baseOp}
          glow={glow}
          arrow={arrow}
          label={showLabel ? c.label : undefined}
          lx={lx}
          ly={ly}
        />,
      );
    }
  }

  return (
    <Svg pointerEvents="none" style={{ position: 'absolute', left: offX, top: offY }} width={W} height={H}>
      {statics}
      {actives}
    </Svg>
  );
}

// ============================================================
// NODE — technique TILE (an action) or position CHIP (a consequence)
// ============================================================
const NodeView = React.memo(
  function NodeView({
    node,
    pos,
    hi,
    detail,
    outcomeColor,
  }: {
    node: MindmapNode;
    pos: Animated.ValueXY;
    hi: Hi;
    detail: boolean;
    outcomeColor?: string; // green/red of the consequence you arrived on
  }) {
    const bright = hi === 'bright' || hi === 'path';
    const opacity = hi === 'dim' ? 0.3 : 1;
    const mastered = node.confidence === 100; // gamify: fully-drilled = gold

    // Motion: mount pops the node in (scale 0.55 → 1, springy). After mount the
    // spring toggles 1 ↔ 1.1 on select — confirms the tap and lifts it above neighbors.
    const scaleAnim = useRef(new Animated.Value(0.55)).current;
    const opacityAnim = useRef(new Animated.Value(0)).current;
    const haloAnim = useRef(new Animated.Value(0)).current; // one-shot select halo
    const mountedRef = useRef(false);
    useEffect(() => {
      if (!mountedRef.current) {
        mountedRef.current = true;
        Animated.parallel([
          Animated.spring(scaleAnim, { toValue: bright ? 1.1 : 1, friction: 6, tension: 80, useNativeDriver: false }),
          Animated.timing(opacityAnim, { toValue: 1, duration: 220, useNativeDriver: false }),
        ]).start();
      } else {
        Animated.spring(scaleAnim, { toValue: bright ? 1.1 : 1, friction: 5.5, tension: 90, useNativeDriver: false }).start();
      }
      // halo blooms out when this node lights up (select / path), settles back when not
      Animated.spring(haloAnim, { toValue: bright ? 1 : 0, friction: 6, tension: 70, useNativeDriver: false }).start();
    }, [bright, scaleAnim, opacityAnim, haloAnim]);

    const wrapStyle = [
      styles.nodeWrap,
      {
        width: NODE_W,
        height: NODE_H,
        opacity: opacityAnim.interpolate({ inputRange: [0, 1], outputRange: [0, opacity] }),
        zIndex: bright ? 50 : 10,
        transform: [...pos.getTranslateTransform(), { scale: scaleAnim }],
      },
    ];

    // ---- POSITION / CONSEQUENCE: small gold checkpoint chip ----
    if (isPos(node)) {
      return (
        <Animated.View pointerEvents="none" style={wrapStyle}>
          <View style={styles.posSlot}>
            <View style={[styles.posPill, bright && styles.posPillBright, outcomeColor ? { borderColor: outcomeColor } : null]}>
              <View style={[styles.posDot, outcomeColor ? { backgroundColor: outcomeColor } : null]} />
              <Text style={[styles.posLabel, outcomeColor ? { color: outcomeColor } : null]} numberOfLines={1}>{node.label}</Text>
              {node.isAGame && <Star size={10} color={POS_GOLD} fill={POS_GOLD} />}
            </View>
          </View>
        </Animated.View>
      );
    }

    // ---- TECHNIQUE: icon tile + title + confidence lights ----
    const t = typeOf(node.category);
    const tm = TYPE[t];
    const Icon = tm.Icon;
    const shape = tileShape(t);
    const dots = confDots(node.confidence);
    // consequence color wins the ring, then mastered gold, then the type color
    const ring = outcomeColor ?? (mastered ? POS_GOLD : tm.color);
    const lit = bright || mastered || !!outcomeColor;

    return (
      <Animated.View pointerEvents="none" style={wrapStyle}>
        <Animated.View
          pointerEvents="none"
          style={[
            styles.halo,
            {
              borderColor: ring,
              opacity: haloAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 0.45] }),
              transform: [{ scale: haloAnim.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }],
            },
          ]}
        />
        <View
          style={[
            styles.tile,
            {
              backgroundColor: bright ? tm.color : outcomeColor ? `${outcomeColor}22` : tm.soft,
              borderColor: ring,
              borderWidth: outcomeColor || mastered ? 3 : bright ? 2.5 : 1.5,
              borderRadius: shape.radius,
              shadowColor: ring,
              shadowOpacity: lit ? 0.65 : 0,
              shadowRadius: outcomeColor || mastered ? 12 : 8,
              transform: shape.rotate ? [{ rotate: '45deg' }] : undefined,
            },
          ]}
        >
          <View style={shape.rotate ? { transform: [{ rotate: '-45deg' }] } : undefined}>
            <Icon size={24} color={bright ? Colors.dark.background : tm.color} />
          </View>
        </View>

        {node.isAGame && (
          <View style={styles.tileStar}>
            <Star size={11} color="#1A1A1A" fill="#1A1A1A" />
          </View>
        )}
        {!!node.notes && (
          <View style={styles.tileNote}>
            <FileText size={9} color={Colors.dark.onAccent} />
          </View>
        )}

        <Text style={[styles.nodeTitle, bright && { color: Colors.dark.text }]} numberOfLines={2}>
          {node.label}
        </Text>

        <View style={styles.dotsRow}>
          {[0, 1, 2].map((i) => (
            <View
              key={i}
              style={[
                styles.dot,
                { backgroundColor: i < dots ? CONF_LEVELS[dots - 1].color : 'rgba(255,255,255,0.14)' },
              ]}
            />
          ))}
        </View>
      </Animated.View>
    );
  },
  (a, b) => a.node === b.node && a.pos === b.pos && a.hi === b.hi && a.detail === b.detail && a.outcomeColor === b.outcomeColor,
);

// ============================================================
// MAIN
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
  const router = useRouter();

  const [stratId, setStratId] = useState<string | null>(null);
  const [mode, setMode] = useState<'map' | 'focus'>('map');
  // Animated slider behind the Map/Focus pills — springs from one side to the
  // other on mode change instead of swapping a background style.
  const modeIndicator = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(modeIndicator, {
      toValue: mode === 'map' ? 0 : 1,
      friction: 8,
      tension: 110,
      useNativeDriver: false,
    }).start();
  }, [mode, modeIndicator]);

  // shared selection
  const [selId, setSelId] = useState<string | null>(null);
  const selRef = useRef<string | null>(null);
  selRef.current = selId;
  const [pathSel, setPathSel] = useState<string[]>([]); // active path (map) / breadcrumb (focus)
  const [dragId, setDragId] = useState<string | null>(null);
  const [detail, setDetail] = useState(false);

  // modals
  const [showNew, setShowNew] = useState(false);
  const [newName, setNewName] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [addMode, setAddMode] = useState<'new' | 'existing'>('new');
  const [addKind, setAddKind] = useState<'technique' | 'position'>('technique');
  const [posName, setPosName] = useState('');
  const [trigger, setTrigger] = useState('');
  const [addOutcome, setAddOutcome] = useState<'success' | 'fail' | 'neutral'>('neutral');
  const [notesOpen, setNotesOpen] = useState(false);
  const [notesDraft, setNotesDraft] = useState('');

  const strategy = useMemo(() => strategies.find((s) => s.id === stratId) ?? null, [strategies, stratId]);
  const nodeById = useMemo(() => {
    const m = new Map<string, MindmapNode>();
    strategy?.nodes.forEach((n) => m.set(n.id, n));
    return m;
  }, [strategy]);
  const stratRef = useRef(strategy);
  useEffect(() => {
    stratRef.current = strategy;
  }, [strategy]);

  const selNode = selId ? nodeById.get(selId) ?? null : null;

  // adjacency for highlighting
  const adj = useMemo(() => {
    const out = new Map<string, Set<string>>();
    const inb = new Map<string, Set<string>>();
    const eset = new Set<string>();
    strategy?.connections.forEach((c) => {
      (out.get(c.fromNodeId) ?? out.set(c.fromNodeId, new Set()).get(c.fromNodeId)!).add(c.toNodeId);
      (inb.get(c.toNodeId) ?? inb.set(c.toNodeId, new Set()).get(c.toNodeId)!).add(c.fromNodeId);
    });
    return { out, inb, eset };
  }, [strategy]);

  const neighbors = useMemo(() => {
    if (!selId) return null;
    const s = new Set<string>([selId]);
    adj.out.get(selId)?.forEach((id) => s.add(id));
    adj.inb.get(selId)?.forEach((id) => s.add(id));
    return s;
  }, [selId, adj]);

  const pathPairs = useMemo(() => {
    const s = new Set<string>();
    for (let i = 0; i < pathSel.length - 1; i++) s.add(`${pathSel[i]}>${pathSel[i + 1]}`);
    return s;
  }, [pathSel]);

  // ---- camera ----
  const panX = useRef(new Animated.Value(0)).current;
  const panY = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(1)).current;
  const pxRef = useRef(0);
  const pyRef = useRef(0);
  const sRef = useRef(1);
  const area = useRef({ w: 0, h: 0 });
  const pendingFit = useRef(false);

  const posMap = useRef(new Map<string, Animated.ValueXY>()).current;
  const centerMap = useRef(new Map<string, { x: number; y: number }>()).current;
  const dragRef = useRef<string | null>(null);
  dragRef.current = dragId;

  // Curved edges are derived from live node centers — they hold no animated values
  // of their own. A tick forces the SVG edge layer to recompute when a node moves
  // (drag / auto-arrange); rAF-coalesced so we re-render at most once per frame.
  const [edgeTick, setEdgeTick] = useState(0);
  const edgeRaf = useRef<number | null>(null);
  const bumpEdges = useCallback(() => {
    if (edgeRaf.current != null) return;
    edgeRaf.current = requestAnimationFrame(() => {
      edgeRaf.current = null;
      setEdgeTick((t) => (t + 1) % 1000000);
    });
  }, []);

  // ---- auto-arrange motion ----
  // When `arrange` runs, nodes don't teleport to their new force-directed spots:
  // a single 0→1 progress value lerps every node each frame and bumps the edge
  // layer so the whole graph re-flows as one fluid system. The flag tells the
  // data-sync effect to keep its hands off positions while we own them.
  const animatingLayout = useRef(false);
  const layoutProg = useRef(new Animated.Value(0)).current;
  const arrangeSpin = useRef(new Animated.Value(0)).current; // spins the ✦ button

  // pulse for active path — ONLY loops while an active path is shown. Left running
  // always (the old behavior) it taxed the JS thread every frame and made panning
  // stutter; now an idle map costs nothing.
  const pulse = useRef(new Animated.Value(1)).current;
  const hasActivePath = pathSel.length > 1;
  useEffect(() => {
    if (!hasActivePath) {
      pulse.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: false }),
        Animated.timing(pulse, { toValue: 0, duration: 700, useNativeDriver: false }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [hasActivePath, pulse]);

  useEffect(() => {
    const a = panX.addListener(({ value }) => (pxRef.current = value));
    const b = panY.addListener(({ value }) => (pyRef.current = value));
    const c = scale.addListener(({ value }) => {
      sRef.current = value;
    });
    return () => {
      panX.removeListener(a);
      panY.removeListener(b);
      scale.removeListener(c);
    };
  }, [panX, panY, scale]);

  // ---- registries ----
  const getPos = useCallback(
    (n: MindmapNode) => {
      let p = posMap.get(n.id);
      if (!p) {
        p = new Animated.ValueXY({ x: n.x - NODE_W / 2, y: n.y - TILE / 2 });
        posMap.set(n.id, p);
      }
      if (!centerMap.has(n.id)) centerMap.set(n.id, { x: n.x, y: n.y });
      return p;
    },
    [posMap, centerMap],
  );
  useEffect(() => {
    if (!strategy) return;
    for (const n of strategy.nodes) {
      const p = getPos(n);
      // While auto-arrange is animating it drives positions/centers itself — skip
      // the instant snap so the two don't fight (getPos still runs so brand-new
      // nodes get registered).
      if (animatingLayout.current) continue;
      centerMap.set(n.id, { x: n.x, y: n.y });
      if (dragRef.current !== n.id) p.setValue({ x: n.x - NODE_W / 2, y: n.y - TILE / 2 });
    }
    const nIds = new Set(strategy.nodes.map((n) => n.id));
    for (const k of Array.from(posMap.keys())) if (!nIds.has(k)) posMap.delete(k);
    for (const k of Array.from(centerMap.keys())) if (!nIds.has(k)) centerMap.delete(k);
  }, [strategy, getPos, posMap, centerMap]);

  // ---- camera helpers ----
  const setCam = useCallback(
    (tx: number, ty: number, s: number, animate: boolean) => {
      if (animate) {
        // Spring (not linear) + NATIVE driver: the camera transform runs entirely
        // on the UI thread, so pan/zoom stays smooth even while JS is busy. We keep
        // pxRef/pyRef/sRef in sync ourselves (below + in the gesture handlers), so
        // gesture math never needs to read back from the animated value.
        Animated.parallel([
          Animated.spring(panX, { toValue: tx, friction: 9, tension: 52, useNativeDriver: false }),
          Animated.spring(panY, { toValue: ty, friction: 9, tension: 52, useNativeDriver: false }),
          Animated.spring(scale, { toValue: s, friction: 10, tension: 60, useNativeDriver: false }),
        ]).start();
      } else {
        panX.setValue(tx);
        panY.setValue(ty);
        scale.setValue(s);
      }
      pxRef.current = tx;
      pyRef.current = ty;
      sRef.current = s;
      setDetail(s >= DETAIL_SCALE);
    },
    [panX, panY, scale],
  );
  const fitAll = useCallback(
    (nodesArg?: MindmapNode[], animate = true) => {
      const nodes = nodesArg ?? stratRef.current?.nodes;
      if (!nodes || nodes.length === 0 || area.current.w <= 0) return;
      const xs = nodes.map((n) => n.x);
      const ys = nodes.map((n) => n.y);
      const minX = Math.min(...xs) - 120;
      const maxX = Math.max(...xs) + 120;
      const minY = Math.min(...ys) - 110;
      const maxY = Math.max(...ys) + 110;
      const bw = Math.max(maxX - minX, 1);
      // when a move is selected the bottom sheet covers ~45% of the canvas,
      // so fit into (and center within) the visible region above it.
      const bottomInset = selRef.current ? area.current.h * 0.45 : 0;
      const visH = Math.max(area.current.h - bottomInset, 1);
      const bh = Math.max(maxY - minY, 1);
      const s = clamp(Math.min(area.current.w / bw, visH / bh), MIN_SCALE, MAX_SCALE);
      // center-pivot: pan = targetScreen - s*worldCenter - origin*(1-s)
      const ox = area.current.w / 2;
      const oy = area.current.h / 2;
      const mx = (minX + maxX) / 2;
      const my = (minY + maxY) / 2;
      setCam(area.current.w / 2 - s * mx - ox * (1 - s), visH / 2 - s * my - oy * (1 - s), s, animate);
    },
    [setCam],
  );
  const zoomBy = useCallback(
    (factor: number) => {
      const cur = sRef.current || 1;
      const ns = clamp(cur * factor, MIN_SCALE, MAX_SCALE);
      // zoom is centered on the screen center, which IS the scale pivot, so the
      // pan simply scales by the zoom ratio (origin terms cancel out).
      const ratio = ns / cur;
      setCam(pxRef.current * ratio, pyRef.current * ratio, ns, true);
      haptic();
    },
    [setCam],
  );
  const applyFit = useCallback(() => {
    if (!pendingFit.current || area.current.w <= 0) return;
    pendingFit.current = false;
    const s = stratRef.current;
    if (s && s.nodes.length > 0) fitAll(s.nodes, false);
    else setCam(area.current.w / 2 - ORIGIN_X, area.current.h / 2 - ORIGIN_Y, 0.8, false);
  }, [fitAll, setCam]);
  useEffect(() => {
    if (!stratId || mode !== 'map') return;
    pendingFit.current = true;
    applyFit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stratId, mode]);
  const onLayout = useCallback(
    (e: { nativeEvent: { layout: { width: number; height: number } } }) => {
      area.current = { w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height };
      applyFit();
    },
    [applyFit],
  );

  // ---- node edits ----
  const patch = useCallback(
    (id: string, p: Partial<MindmapNode>) => {
      const s = stratRef.current;
      if (s) updateStrategy(s.id, { nodes: s.nodes.map((n) => (n.id === id ? { ...n, ...p } : n)) });
    },
    [updateStrategy],
  );
  const commitPos = useCallback((id: string, cx: number, cy: number) => {
    const s = stratRef.current;
    if (s) updateNodePosition(s.id, id, cx, cy);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const deleteNode = useCallback(
    (id: string) => {
      const s = stratRef.current;
      const node = s?.nodes.find((n) => n.id === id);
      if (!s || !node) return;
      Alert.alert('Delete move', `Remove "${node.label}"?`, [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            removeNodeFromStrategy(s.id, id);
            setSelId(null);
            setPathSel((p) => p.filter((x) => x !== id));
          },
        },
      ]);
    },
    [removeNodeFromStrategy],
  );

  // ---- selection (map) ----
  const tapNode = useCallback(
    (id: string) => {
      // tapping the already-selected move deselects it (easy unselect)
      if (selRef.current === id) {
        setSelId(null);
        setPathSel([]);
        haptic();
        return;
      }
      setSelId(id);
      setPathSel((prev) => {
        if (prev.length === 0) return [id];
        const last = prev[prev.length - 1];
        if (last === id) return prev;
        const connected =
          adj.out.get(last)?.has(id) || adj.inb.get(last)?.has(id) || adj.out.get(id)?.has(last) || adj.inb.get(id)?.has(last);
        if (connected) return [...prev, id];
        return [id];
      });
      haptic();
    },
    [adj],
  );

  // ---- add ----
  const addNew = useCallback(
    (tech: Technique) => {
      const s = stratRef.current;
      if (!s) return;
      if (s.nodes.some((n) => n.techniqueId === tech.id)) {
        Alert.alert('Already added', 'This technique is already on the map.');
        return;
      }
      const parent = selRef.current ? s.nodes.find((n) => n.id === selRef.current) : null;
      // Mandatory rule: only the FIRST move can have no parent.
      if (s.nodes.length > 0 && !parent) {
        Alert.alert('Pick a move first', 'Select the move this one follows from, then add the follow-up.');
        return;
      }
      const id = `n_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      let nx = ORIGIN_X;
      let ny = ORIGIN_Y;
      if (parent) {
        // Spread siblings on a fan around the parent (not a straight line down)
        // so the graph reads as a flexible cluster, not a rigid tree row.
        // Cards never stack — direction alternates and the radius grows with each sibling.
        const sibs = s.connections.filter((c) => c.fromNodeId === parent.id).length;
        const dir = sibs % 2 === 0 ? 1 : -1;
        const step = Math.floor(sibs / 2) + 1;
        const baseAngle = Math.PI / 2; // pointing down
        const spread = (Math.PI / 6) * step * dir; // ±30° per ring
        const angle = baseAngle + spread;
        const radius = 175 + step * 14 + (Math.random() - 0.5) * 22;
        nx = parent.x + Math.cos(angle) * radius;
        ny = parent.y + Math.sin(angle) * radius;
      }
      const node: MindmapNode = { id, techniqueId: tech.id, x: nx, y: ny, label: tech.name, category: tech.category };
      updateStrategy(s.id, {
        nodes: [...s.nodes, node],
        connections: parent
          ? [...s.connections, { id: `c_${Date.now()}`, fromNodeId: parent.id, toNodeId: id, label: trigger.trim() || undefined, outcome: addOutcome !== 'neutral' ? addOutcome : undefined }]
          : s.connections,
      });
      setTrigger('');
      setShowAdd(false);
      setSelId(id);
      requestAnimationFrame(() => fitAll(undefined, true));
      success();
    },
    [trigger, addOutcome, updateStrategy, fitAll],
  );
  // Add a POSITION/consequence (mount, side control…) — a small gold chip you pass
  // through, not a technique from the vault. Same fan-placement rules as moves.
  const addPosition = useCallback(
    (rawName: string) => {
      const s = stratRef.current;
      const name = rawName.trim();
      if (!s || !name) return;
      const parent = selRef.current ? s.nodes.find((n) => n.id === selRef.current) : null;
      if (s.nodes.length > 0 && !parent) {
        Alert.alert('Pick a move first', 'Select the move this position follows from, then add it.');
        return;
      }
      const id = `n_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      let nx = ORIGIN_X;
      let ny = ORIGIN_Y;
      if (parent) {
        const sibs = s.connections.filter((c) => c.fromNodeId === parent.id).length;
        const dir = sibs % 2 === 0 ? 1 : -1;
        const step = Math.floor(sibs / 2) + 1;
        const angle = Math.PI / 2 + (Math.PI / 6) * step * dir;
        const radius = 165 + step * 14 + (Math.random() - 0.5) * 22;
        nx = parent.x + Math.cos(angle) * radius;
        ny = parent.y + Math.sin(angle) * radius;
      }
      const node: MindmapNode = { id, techniqueId: '', x: nx, y: ny, label: name, category: 'guard', kind: 'position' };
      updateStrategy(s.id, {
        nodes: [...s.nodes, node],
        connections: parent
          ? [...s.connections, { id: `c_${Date.now()}`, fromNodeId: parent.id, toNodeId: id, label: trigger.trim() || undefined, outcome: addOutcome !== 'neutral' ? addOutcome : undefined }]
          : s.connections,
      });
      setTrigger('');
      setPosName('');
      setShowAdd(false);
      setSelId(id);
      requestAnimationFrame(() => fitAll(undefined, true));
      success();
    },
    [trigger, addOutcome, updateStrategy, fitAll],
  );
  const linkExisting = useCallback(
    (targetId: string) => {
      const s = stratRef.current;
      if (!s || !selId) return;
      if (s.connections.some((c) => c.fromNodeId === selId && c.toNodeId === targetId)) {
        Alert.alert('Already linked', 'This follow-up already exists.');
        return;
      }
      addConnectionToStrategy(s.id, { id: `c_${Date.now()}`, fromNodeId: selId, toNodeId: targetId, label: trigger.trim() || undefined, outcome: addOutcome !== 'neutral' ? addOutcome : undefined });
      setTrigger('');
      setShowAdd(false);
      success();
    },
    [selId, trigger, addOutcome, addConnectionToStrategy],
  );
  const saveNotes = useCallback(() => {
    if (selId) patch(selId, { notes: notesDraft.trim() || undefined });
    setNotesOpen(false);
    success();
  }, [selId, notesDraft, patch]);
  // change the success/fail color of an existing connector
  const setConnOutcome = useCallback(
    (connId: string, outcome?: 'success' | 'fail') => {
      const s = stratRef.current;
      if (!s) return;
      updateStrategy(s.id, { connections: s.connections.map((c) => (c.id === connId ? { ...c, outcome } : c)) });
      success();
    },
    [updateStrategy],
  );

  const arrange = useCallback(() => {
    const s = stratRef.current;
    if (!s || s.nodes.length === 0) return;
    const laid = forceLayout(s.nodes, s.connections);

    // spin the trigger button as feedback (pure transform → native thread)
    arrangeSpin.setValue(0);
    Animated.timing(arrangeSpin, { toValue: 1, duration: 650, useNativeDriver: true }).start();

    // capture where each node is now vs. where it's headed
    const starts = new Map<string, { x: number; y: number }>();
    const ends = new Map<string, { x: number; y: number }>();
    for (const n of laid) {
      const cur = centerMap.get(n.id) ?? { x: n.x, y: n.y };
      starts.set(n.id, { x: cur.x, y: cur.y });
      ends.set(n.id, { x: n.x, y: n.y });
    }

    animatingLayout.current = true;
    updateStrategy(s.id, { nodes: laid }); // commit data (effect skips positions)
    // stopAnimation fires any in-flight run's completion (which clears the flag),
    // so re-assert it afterwards before the new tween takes over.
    layoutProg.stopAnimation();
    layoutProg.setValue(0);
    animatingLayout.current = true;
    const sub = layoutProg.addListener(({ value }) => {
      for (const [id, st] of starts) {
        const en = ends.get(id)!;
        const cx = st.x + (en.x - st.x) * value;
        const cy = st.y + (en.y - st.y) * value;
        posMap.get(id)?.setValue({ x: cx - NODE_W / 2, y: cy - TILE / 2 });
        centerMap.set(id, { x: cx, y: cy });
      }
      bumpEdges(); // curves follow the re-flow
    });
    // mild overshoot (friction 8 / tension 40) makes the cluster settle organically
    Animated.spring(layoutProg, { toValue: 1, friction: 8, tension: 40, useNativeDriver: false }).start(() => {
      layoutProg.removeListener(sub);
      animatingLayout.current = false;
      for (const [id, en] of ends) {
        posMap.get(id)?.setValue({ x: en.x - NODE_W / 2, y: en.y - TILE / 2 });
        centerMap.set(id, { x: en.x, y: en.y });
      }
      bumpEdges();
    });

    requestAnimationFrame(() => fitAll(laid, true)); // camera glides to frame it
    success();
  }, [updateStrategy, fitAll, posMap, centerMap, bumpEdges, layoutProg, arrangeSpin]);

  // ============================================================
  // TOUCH (PanResponder: pan / drag node / pinch / tap)
  // ============================================================
  // Hit-test in SCREEN space: project each node's tile center to screen, then test
  // a generous box with comfortable pixel minimums. This is why selection now works
  // at every zoom — zoomed way out, the min keeps tiles tappable; zoomed in, the
  // box scales up with the tile. Closest-center wins when boxes overlap.
  const hitNode = useCallback(
    (lx: number, ly: number) => {
      const s = stratRef.current;
      if (!s) return null;
      const sc = sRef.current || 1;
      const px = pxRef.current;
      const py = pyRef.current;
      // RN scales the canvas around its CENTER, so a node's screen position is
      // world*scale + pan + center*(1-scale). Include that origin term or taps
      // drift from the node as you zoom.
      const ox = area.current.w / 2;
      const oy = area.current.h / 2;
      let hit: string | null = null;
      let best = Infinity;
      for (const n of s.nodes) {
        const c = centerMap.get(n.id) ?? { x: n.x, y: n.y };
        const cxS = c.x * sc + px + ox * (1 - sc);
        const cyS = c.y * sc + py + oy * (1 - sc);
        const pos = isPos(n);
        const halfW = Math.max(((pos ? POS_HIT_W : NODE_W) / 2) * sc, 26);
        const up = Math.max(((pos ? POS_H : TILE) / 2) * sc, 22);
        // technique tiles carry a title below; positions are symmetric chips
        const down = pos ? up : Math.max((NODE_H - TILE / 2) * sc, 30);
        if (lx >= cxS - halfW && lx <= cxS + halfW && ly >= cyS - up && ly <= cyS + down) {
          const d = Math.hypot(lx - cxS, ly - cyS);
          if (d < best) {
            best = d;
            hit = n.id;
          }
        }
      }
      return hit;
    },
    [centerMap],
  );
  const TAP_SLOP = 16; // finger jitter under this = a tap (select), not a drag
  const viewportRef = useRef<View>(null);

  const g = useRef({ mode: 'none' as 'none' | 'pan' | 'node' | 'pinch', id: null as string | null, sx: 0, sy: 0, px: 0, py: 0, dist: 0, sc: 1, fx: 0, fy: 0, moved: false });
  // Touch coords come straight from the responder view via locationX/Y — already
  // relative to the viewport's top-left. Every canvas child is pointerEvents="none",
  // so the viewport is always the touch target and there's no window-measure /
  // status-bar offset to make selection land away from the finger.
  const dist2 = (t: { pageX: number; pageY: number }[]) => Math.hypot(t[0].pageX - t[1].pageX, t[0].pageY - t[1].pageY);
  const focalOf = (t: { locationX: number; locationY: number }[]) => ({
    x: (t[0].locationX + t[1].locationX) / 2,
    y: (t[0].locationY + t[1].locationY) / 2,
  });
  const localOf = (e: GestureResponderEvent) => ({
    x: e.nativeEvent.locationX,
    y: e.nativeEvent.locationY,
  });

  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (e: GestureResponderEvent) => {
          const ts = e.nativeEvent.touches;
          g.current.moved = false;
          if (ts.length >= 2) {
            const f = focalOf(ts as any);
            g.current.mode = 'pinch';
            g.current.dist = dist2(ts as any);
            g.current.sc = sRef.current;
            g.current.px = pxRef.current;
            g.current.py = pyRef.current;
            g.current.fx = f.x;
            g.current.fy = f.y;
            return;
          }
          const p = localOf(e);
          const id = hitNode(p.x, p.y);
          if (id) {
            g.current.mode = 'node';
            g.current.id = id;
            const c = centerMap.get(id) ?? { x: 0, y: 0 };
            g.current.sx = c.x;
            g.current.sy = c.y;
          } else {
            g.current.mode = 'pan';
            g.current.px = pxRef.current;
            g.current.py = pyRef.current;
          }
        },
        onPanResponderMove: (e: GestureResponderEvent, gs: PanResponderGestureState) => {
          const ts = e.nativeEvent.touches;
          if (Math.hypot(gs.dx, gs.dy) > TAP_SLOP) g.current.moved = true;
          if (ts.length >= 2) {
            if (g.current.mode !== 'pinch') {
              const f = focalOf(ts as any);
              g.current.mode = 'pinch';
              g.current.dist = dist2(ts as any);
              g.current.sc = sRef.current;
              g.current.px = pxRef.current;
              g.current.py = pyRef.current;
              g.current.fx = f.x;
              g.current.fy = f.y;
              return;
            }
            const ns = clamp(g.current.sc * (dist2(ts as any) / (g.current.dist || 1)), MIN_SCALE, MAX_SCALE);
            // center-pivot pinch: keep the world point under the focal fixed,
            // accounting for the center origin term.
            const ox = area.current.w / 2;
            const oy = area.current.h / 2;
            const wx = (g.current.fx - g.current.px - ox * (1 - g.current.sc)) / g.current.sc;
            const wy = (g.current.fy - g.current.py - oy * (1 - g.current.sc)) / g.current.sc;
            const npx = g.current.fx - ns * wx - ox * (1 - ns);
            const npy = g.current.fy - ns * wy - oy * (1 - ns);
            scale.setValue(ns);
            panX.setValue(npx);
            panY.setValue(npy);
            sRef.current = ns;
            pxRef.current = npx;
            pyRef.current = npy;
            return;
          }
          if (g.current.mode === 'node' && g.current.id) {
            if (!g.current.moved) return; // ignore micro-movement so taps still select
            const id = g.current.id;
            const s = sRef.current || 1;
            const cx = g.current.sx + gs.dx / s;
            const cy = g.current.sy + gs.dy / s;
            if (dragRef.current !== id) setDragId(id);
            posMap.get(id)?.setValue({ x: cx - NODE_W / 2, y: cy - TILE / 2 });
            centerMap.set(id, { x: cx, y: cy });
            bumpEdges(); // curved connectors follow the node, staying attached
            return;
          }
          if (!g.current.moved) return;
          panX.setValue(g.current.px + gs.dx);
          panY.setValue(g.current.py + gs.dy);
          pxRef.current = g.current.px + gs.dx;
          pyRef.current = g.current.py + gs.dy;
        },
        onPanResponderRelease: (_e: GestureResponderEvent, gs: PanResponderGestureState) => {
          const m = g.current;
          const tap = Math.hypot(gs.dx, gs.dy) < TAP_SLOP;
          if (m.mode === 'node' && m.id) {
            if (tap) {
              tapNode(m.id);
            } else {
              const c = centerMap.get(m.id);
              if (c) commitPos(m.id, c.x, c.y);
              setDragId(null);
            }
          } else if (m.mode === 'pan' && tap) {
            setSelId(null);
            setPathSel([]);
          } else if (m.mode === 'pinch') {
            setDetail(sRef.current >= DETAIL_SCALE);
          }
          m.mode = 'none';
          m.id = null;
        },
        onPanResponderTerminate: () => {
          g.current.mode = 'none';
          g.current.id = null;
          setDragId(null);
        },
      }),
    [panX, panY, scale, posMap, centerMap, hitNode, bumpEdges, commitPos, tapNode],
  );

  // edge highlight resolver
  const edgeHi = useCallback(
    (c: MindmapConnection): Hi => {
      if (pathPairs.has(`${c.fromNodeId}>${c.toNodeId}`) || pathPairs.has(`${c.toNodeId}>${c.fromNodeId}`)) return 'path';
      if (!selId) return 'normal';
      if (c.fromNodeId === selId || c.toNodeId === selId) return 'bright';
      return 'dim';
    },
    [pathPairs, selId],
  );
  const nodeHi = useCallback(
    (id: string): Hi => {
      if (pathSel.includes(id)) return 'path';
      if (!selId) return 'normal';
      if (neighbors?.has(id)) return 'bright';
      return 'dim';
    },
    [pathSel, selId, neighbors],
  );

  // A node's CONSEQUENCE color = the outcome of the link you arrive on. The node
  // itself wears green (success) / red (fail) so the graph reads as a results map.
  const incomingOutcome = useMemo(() => {
    const m = new Map<string, 'success' | 'fail'>();
    strategy?.connections.forEach((c) => {
      if (!c.outcome) return;
      if (m.get(c.toNodeId) === 'fail') return; // fail is the louder signal — keep it
      m.set(c.toNodeId, c.outcome);
    });
    return m;
  }, [strategy]);
  const outcomeColorOf = useCallback(
    (id: string) => {
      const o = incomingOutcome.get(id);
      return o === 'success' ? Colors.dark.success : o === 'fail' ? Colors.dark.error : undefined;
    },
    [incomingOutcome],
  );
  // set the consequence on every link arriving at a node (drives the node color)
  const setNodeOutcome = useCallback(
    (nodeId: string, outcome?: 'success' | 'fail') => {
      const s = stratRef.current;
      if (!s) return;
      updateStrategy(s.id, { connections: s.connections.map((c) => (c.toNodeId === nodeId ? { ...c, outcome } : c)) });
      success();
    },
    [updateStrategy],
  );

  // ============================================================
  // STRATEGY LIST
  // ============================================================
  const createNew = () => {
    if (!newName.trim()) {
      Alert.alert('Name needed', 'Give your game plan a name.');
      return;
    }
    const s = createStrategy(newName.trim());
    setNewName('');
    setShowNew(false);
    setSelId(null);
    setPathSel([]);
    setStratId(s.id);
    success();
  };

  if (!strategy) {
    return (
      <ErrorBoundary label="Game Map">
        <View style={styles.root}>
          <ScrollView contentContainerStyle={styles.listPad} showsVerticalScrollIndicator={false}>
            <Entrance from="top">
              <View style={styles.listHead}>
                <View style={styles.listIcon}>
                  <GitFork size={24} color={Colors.dark.accent} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.h1}>Game Plans</Text>
                  <Text style={styles.sub}>Map your BJJ game as a strategy graph</Text>
                </View>
              </View>
            </Entrance>
            <Entrance index={1}>
              <PressableScale onPress={() => setShowNew(true)} style={styles.newBtn}>
                <LinearGradient colors={[Colors.dark.accent, Colors.dark.gradient.end]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.newBtnGrad}>
                  <Plus size={20} color={Colors.dark.onAccent} />
                  <Text style={styles.newBtnText}>New Game Plan</Text>
                </LinearGradient>
              </PressableScale>
            </Entrance>
            {strategies.length === 0 ? (
              <Entrance index={2} from="scale">
                <View style={styles.empty}>
                  <View style={styles.emptyCircle}>
                    <Target size={44} color={Colors.dark.accent} />
                  </View>
                  <Text style={styles.emptyT}>No game plans yet</Text>
                  <Text style={styles.emptyD}>Build a graph of your game — positions, submissions and escapes, linked by what your opponent does.</Text>
                </View>
              </Entrance>
            ) : (
              strategies.map((s, i) => {
                const first = s.nodes[0];
                const tm = first ? visualOf(first) : TYPE.position;
                return (
                  <Entrance key={s.id} index={i + 2}>
                    <PressableScale onPress={() => { setSelId(null); setPathSel([]); setStratId(s.id); }} style={styles.card}>
                      <View style={[styles.cardIcon, { backgroundColor: tm.soft }]}>
                        <GitFork size={20} color={tm.color} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.cardName}>{s.name}</Text>
                        <Text style={styles.cardMeta}>{s.nodes.length} moves · {s.connections.length} links</Text>
                      </View>
                      <TouchableOpacity
                        hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                        onPress={() => Alert.alert('Delete game plan', `Delete "${s.name}"?`, [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => deleteStrategy(s.id) }])}
                        style={styles.cardDel}
                      >
                        <Trash2 size={16} color={Colors.dark.error} />
                      </TouchableOpacity>
                      <ChevronRight size={18} color={Colors.dark.textMuted} />
                    </PressableScale>
                  </Entrance>
                );
              })
            )}
            <View style={{ height: 100 }} />
          </ScrollView>
          <Modal visible={showNew} transparent animationType="fade">
            <View style={styles.overlay}>
              <View style={styles.dialog}>
                <View style={styles.dialogHead}>
                  <Text style={styles.dialogTitle}>New Game Plan</Text>
                  <TouchableOpacity onPress={() => setShowNew(false)}><X size={22} color={Colors.dark.text} /></TouchableOpacity>
                </View>
                <TextInput style={styles.input} placeholder="e.g. Closed Guard System" placeholderTextColor={Colors.dark.textMuted} value={newName} onChangeText={setNewName} autoFocus />
                <TouchableOpacity activeOpacity={0.85} onPress={createNew} style={styles.primaryBtn}><Text style={styles.primaryBtnText}>Create</Text></TouchableOpacity>
              </View>
            </View>
          </Modal>
        </View>
      </ErrorBoundary>
    );
  }

  const hasNodes = strategy.nodes.length > 0;
  // gamify: drilled-to-mastery progress drives a level + header bar
  const masteredCount = strategy.nodes.filter((n) => n.confidence === 100).length;
  const masteryPct = strategy.nodes.length ? Math.round((masteredCount / strategy.nodes.length) * 100) : 0;
  const level = 1 + Math.floor(masteredCount / 3);
  // focus-mode derived
  const focusCurrentId = pathSel[pathSel.length - 1] ?? strategy.nodes[0]?.id ?? null;
  const focusCurrent = focusCurrentId ? nodeById.get(focusCurrentId) : null;
  const focusEdges = focusCurrent
    ? strategy.connections.filter((c) => c.fromNodeId === focusCurrent.id).map((c) => ({ c, t: nodeById.get(c.toNodeId) })).filter((x): x is { c: MindmapConnection; t: MindmapNode } => !!x.t)
    : [];

  return (
    <ErrorBoundary label="Game Map">
      <View style={styles.root}>
        {/* header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => { setStratId(null); setSelId(null); setPathSel([]); }} style={styles.iconBtn}>
            <ChevronLeft size={24} color={Colors.dark.text} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle} numberOfLines={1}>{strategy.name}</Text>
            {hasNodes ? (
              <View style={styles.masteryRow}>
                <View style={styles.lvlBadge}><Text style={styles.lvlText}>LV {level}</Text></View>
                <View style={styles.masteryTrack}>
                  <LinearGradient
                    colors={[Colors.dark.accent, POS_GOLD]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={[styles.masteryFill, { width: `${masteryPct}%` }]}
                  />
                </View>
                <Text style={styles.masteryPct}>{masteryPct}%</Text>
              </View>
            ) : (
              <Text style={styles.headerSub}>{strategy.nodes.length} moves · {strategy.connections.length} links</Text>
            )}
          </View>
          <View style={styles.modeToggle}>
            <Animated.View
              pointerEvents="none"
              style={[
                styles.modeIndicator,
                { transform: [{ translateX: modeIndicator.interpolate({ inputRange: [0, 1], outputRange: [0, 40] }) }] },
              ]}
            />
            <TouchableOpacity onPress={() => setMode('map')} style={styles.modeBtn}>
              <GitFork size={16} color={mode === 'map' ? Colors.dark.background : Colors.dark.textSecondary} />
            </TouchableOpacity>
            <TouchableOpacity onPress={() => { setMode('focus'); setPathSel(focusCurrentId ? [focusCurrentId] : []); }} style={styles.modeBtn}>
              <ListTree size={16} color={mode === 'focus' ? Colors.dark.background : Colors.dark.textSecondary} />
            </TouchableOpacity>
          </View>
        </View>

        {/* ============ MAP MODE ============ */}
        {mode === 'map' && (
          <View style={styles.canvas} onLayout={onLayout}>
            {!hasNodes ? (
              <View style={styles.startWrap}>
                <View style={styles.startBox}>
                  <Plus size={40} color={Colors.dark.accent} />
                  <Text style={styles.startT}>Add your first move</Text>
                  <Text style={styles.startD}>Then tap it and add follow-ups for each opponent reaction.</Text>
                  <TouchableOpacity style={styles.primaryBtn} onPress={() => { setAddMode('new'); setShowAdd(true); }}>
                    <Text style={styles.primaryBtnText}>Choose a move</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <View ref={viewportRef} style={styles.viewport} collapsable={false} {...pan.panHandlers}>
                <Animated.View style={[styles.content, { transform: [{ translateX: panX }, { translateY: panY }, { scale }] }]}>
                  <EdgesLayer
                    nodes={strategy.nodes}
                    connections={strategy.connections}
                    nodeById={nodeById}
                    centerMap={centerMap}
                    edgeHi={edgeHi}
                    pulse={pulse}
                    detail={detail}
                    tick={edgeTick}
                  />
                  {strategy.nodes.map((n) => (
                    <NodeView key={n.id} node={n} pos={getPos(n)} hi={nodeHi(n.id)} detail={detail} outcomeColor={outcomeColorOf(n.id)} />
                  ))}
                </Animated.View>
              </View>
            )}

            {/* controls */}
            {hasNodes && (
              <Entrance from="right" distance={20} style={styles.ctrl}>
                <PressableScale style={[styles.ctrlBtn, styles.ctrlAccent]} onPress={arrange}>
                  <Animated.View style={{ transform: [{ rotate: arrangeSpin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }}>
                    <Sparkles size={18} color={Colors.dark.accent} />
                  </Animated.View>
                </PressableScale>
                <PressableScale style={styles.ctrlBtn} onPress={() => { fitAll(); haptic(); }}><Maximize size={18} color={Colors.dark.text} /></PressableScale>
                <PressableScale style={styles.ctrlBtn} onPress={() => zoomBy(1.3)}><Plus size={18} color={Colors.dark.text} /></PressableScale>
                <PressableScale style={styles.ctrlBtn} onPress={() => zoomBy(1 / 1.3)}><Minus size={18} color={Colors.dark.text} /></PressableScale>
              </Entrance>
            )}

            {hasNodes && !selNode && (
              <Entrance from="bottom" delay={250} style={styles.tipBar} pointerEventsNone>
                <Text style={styles.tipText}>Tap a move to select it · tap again to deselect</Text>
              </Entrance>
            )}
          </View>
        )}

        {/* ============ FOCUS MODE ============ */}
        {mode === 'focus' && (
          focusCurrent ? (
            <>
              {pathSel.length > 1 && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.crumbs}>
                  {pathSel.slice(-3).map((id, i, arr) => {
                    const n = nodeById.get(id);
                    if (!n) return null;
                    const realIdx = pathSel.length - arr.length + i;
                    const last = realIdx === pathSel.length - 1;
                    const tm = visualOf(n);
                    return (
                      <View key={`${id}_${realIdx}`} style={styles.crumbRow}>
                        {i > 0 && <ChevronRight size={13} color={Colors.dark.textMuted} />}
                        <TouchableOpacity disabled={last} onPress={() => { setPathSel((p) => p.slice(0, realIdx + 1)); setSelId(id); }} style={[styles.crumb, { borderColor: last ? tm.color : Colors.dark.cardBorder }]}>
                          <View style={[styles.crumbDot, { backgroundColor: tm.color }]} />
                          <Text style={[styles.crumbText, last && { color: Colors.dark.text }]} numberOfLines={1}>{n.label}</Text>
                        </TouchableOpacity>
                      </View>
                    );
                  })}
                </ScrollView>
              )}
              <ScrollView contentContainerStyle={styles.focusScroll} showsVerticalScrollIndicator={false}>
                {(() => {
                  const tm = visualOf(focusCurrent);
                  const CIcon = tm.Icon;
                  return (
                    <Entrance key={focusCurrent.id} from="top" distance={18}>
                      <PressableScale scaleTo={0.97} onPress={() => { setSelId(focusCurrent.id); setNotesDraft(focusCurrent.notes ?? ''); setNotesOpen(true); }} style={[styles.hub, { borderColor: tm.color, backgroundColor: tm.soft }]}>
                        <View style={styles.hubTop}>
                          <View style={[styles.hubBadge, { backgroundColor: tm.color }]}>
                            <CIcon size={13} color={Colors.dark.onAccent} />
                            <Text style={styles.hubBadgeText}>{tm.label}</Text>
                          </View>
                          {focusCurrent.isAGame && <Star size={14} color="#FFD700" fill="#FFD700" />}
                        </View>
                        <Text style={styles.hubTitle}>{focusCurrent.label}</Text>
                        {!!focusCurrent.notes && <Text style={styles.hubNotes} numberOfLines={3}>{focusCurrent.notes}</Text>}
                      </PressableScale>
                    </Entrance>
                  );
                })()}

                <View style={styles.metaRow}>
                  <TouchableOpacity style={[styles.metaBtn, focusCurrent.isAGame && styles.metaBtnOn]} onPress={() => patch(focusCurrent.id, { isAGame: !focusCurrent.isAGame })}>
                    <Star size={16} color={focusCurrent.isAGame ? '#1A1A1A' : '#FFD700'} fill={focusCurrent.isAGame ? '#1A1A1A' : 'transparent'} />
                  </TouchableOpacity>
                  {CONF_LEVELS.map((l) => {
                    const on = focusCurrent.confidence === l.value;
                    return (
                      <TouchableOpacity key={l.key} onPress={() => patch(focusCurrent.id, { confidence: on ? undefined : l.value })} style={[styles.confChip, on && { backgroundColor: `${l.color}22`, borderColor: l.color }]}>
                        {on && <Check size={11} color={l.color} />}
                        <Text style={[styles.confText, on && { color: l.color }]}>{l.label}</Text>
                      </TouchableOpacity>
                    );
                  })}
                  <TouchableOpacity style={styles.metaBtn} onPress={() => deleteNode(focusCurrent.id)}>
                    <Trash2 size={16} color={Colors.dark.error} />
                  </TouchableOpacity>
                </View>

                <View style={styles.futureHead}>
                  <CornerDownRight size={15} color={Colors.dark.textSecondary} />
                  <Text style={styles.futureTitle}>If your opponent…</Text>
                </View>
                {focusEdges.length === 0 ? (
                  <View style={styles.noEdges}><Text style={styles.noEdgesText}>No follow-ups yet. Add the next move below.</Text></View>
                ) : (
                  focusEdges.map(({ c, t }, i) => {
                    const tm = visualOf(t);
                    const TIcon = tm.Icon;
                    const loop = pathSel.includes(t.id);
                    return (
                      <Entrance key={c.id} index={i} from="right" distance={22}>
                        <PressableScale
                          scaleTo={0.97}
                          onPress={() => { setPathSel((p) => [...p, t.id]); setSelId(t.id); haptic(); }}
                          onLongPress={() => Alert.alert(t.label, c.label ? `Trigger: ${c.label}` : 'Follow-up', [{ text: 'Remove link', style: 'destructive', onPress: () => removeConnectionFromStrategy(strategy.id, c.id) }, { text: 'Close', style: 'cancel' }])}
                          style={[styles.edgeCard, { borderLeftColor: tm.color }]}
                        >
                          <View style={{ flex: 1 }}>
                            <Text style={styles.edgeTrigger} numberOfLines={2}>{c.label || 'reacts'}</Text>
                            <View style={styles.edgeTargetRow}>
                              <ArrowRight size={13} color={tm.color} />
                              <View style={[styles.edgeChip, { backgroundColor: tm.soft }]}>
                                <TIcon size={11} color={tm.color} />
                                <Text style={[styles.edgeTargetText, { color: tm.color }]} numberOfLines={1}>{t.label}</Text>
                              </View>
                              {loop && <Text style={styles.loopTag}>loop</Text>}
                            </View>
                          </View>
                          <ChevronRight size={20} color={Colors.dark.textMuted} />
                        </PressableScale>
                      </Entrance>
                    );
                  })
                )}
                <TouchableOpacity activeOpacity={0.85} style={styles.addFollow} onPress={() => { setSelId(focusCurrent.id); setAddMode('new'); setTrigger(''); setShowAdd(true); }}>
                  <Plus size={18} color={Colors.dark.accent} />
                  <Text style={styles.addFollowText}>Add follow-up</Text>
                </TouchableOpacity>
                <View style={{ height: 40 }} />
              </ScrollView>
            </>
          ) : (
            <View style={styles.startWrap}>
              <View style={styles.startBox}>
                <Plus size={40} color={Colors.dark.accent} />
                <Text style={styles.startT}>Add your first move</Text>
                <TouchableOpacity style={styles.primaryBtn} onPress={() => { setAddMode('new'); setShowAdd(true); }}>
                  <Text style={styles.primaryBtnText}>Choose a move</Text>
                </TouchableOpacity>
              </View>
            </View>
          )
        )}

        {/* selected-node detail sheet (map mode) */}
        {mode === 'map' && selNode && (() => {
          const tm = visualOf(selNode);
          const SIcon = tm.Icon;
          const inbound = strategy.connections
            .filter((c) => c.toNodeId === selNode.id)
            .map((c) => ({ c, other: nodeById.get(c.fromNodeId) }))
            .filter((x): x is { c: MindmapConnection; other: MindmapNode } => !!x.other);
          const outbound = strategy.connections
            .filter((c) => c.fromNodeId === selNode.id)
            .map((c) => ({ c, other: nodeById.get(c.toNodeId) }))
            .filter((x): x is { c: MindmapConnection; other: MindmapNode } => !!x.other);
          return (
            <SlideUp style={styles.sheet}>
              <View style={styles.sheetGrip} />
              <View style={styles.sheetTop}>
                <View style={[styles.detailGlyph, { backgroundColor: tm.soft, borderColor: tm.color, borderRadius: tileShape(typeOf(selNode.category)).radius / 1.4 }]}>
                  <SIcon size={18} color={tm.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.sheetName} numberOfLines={1}>{selNode.label}</Text>
                  <Text style={[styles.sheetCat, { color: tm.color }]}>{tm.label}{selNode.isAGame ? ' · A-game' : ''}</Text>
                </View>
                <TouchableOpacity onPress={() => { setSelId(null); setPathSel([]); }} style={styles.sheetClose}><X size={18} color={Colors.dark.textMuted} /></TouchableOpacity>
              </View>

              <View style={styles.sheetActions}>
                <SheetBtn icon={<Plus size={18} color={Colors.dark.onAccent} />} label="Next" primary onPress={() => { setAddMode('new'); setTrigger(''); setShowAdd(true); }} />
                <SheetBtn icon={<FileText size={18} color={selNode.notes ? Colors.dark.accent : Colors.dark.textSecondary} />} label="Notes" onPress={() => { setNotesDraft(selNode.notes ?? ''); setNotesOpen(true); }} />
                <SheetBtn icon={<Star size={18} color="#FFD700" fill={selNode.isAGame ? '#FFD700' : 'transparent'} />} label="A-game" onPress={() => patch(selNode.id, { isAGame: !selNode.isAGame })} />
                <SheetBtn icon={<Trash2 size={18} color={Colors.dark.error} />} label="Delete" onPress={() => deleteNode(selNode.id)} />
              </View>

              <ScrollView style={{ maxHeight: SCREEN_H * 0.4 }} showsVerticalScrollIndicator={false}>
                <View style={styles.confRow}>
                  {CONF_LEVELS.map((l) => {
                    const on = selNode.confidence === l.value;
                    return (
                      <TouchableOpacity key={l.key} onPress={() => patch(selNode.id, { confidence: on ? undefined : l.value })} style={[styles.confChip, on && { backgroundColor: `${l.color}22`, borderColor: l.color }]}>
                        {on && <Check size={11} color={l.color} />}
                        <Text style={[styles.confText, on && { color: l.color }]}>{l.label}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* CONSEQUENCE — colors this move (and the link reaching it) */}
                {inbound.length > 0 && (() => {
                  const cur = incomingOutcome.get(selNode.id);
                  const opts: { k: 'success' | 'fail' | 'neutral'; label: string; c: string }[] = [
                    { k: 'success', label: 'Success', c: Colors.dark.success },
                    { k: 'fail', label: 'Fail', c: Colors.dark.error },
                    { k: 'neutral', label: 'Neutral', c: Colors.dark.textSecondary },
                  ];
                  return (
                    <>
                      <Text style={styles.secLabel}>Consequence — how this move lands</Text>
                      <View style={styles.outcomeRow}>
                        {opts.map((o) => {
                          const on = o.k === 'neutral' ? !cur : cur === o.k;
                          return (
                            <TouchableOpacity
                              key={o.k}
                              onPress={() => setNodeOutcome(selNode.id, o.k === 'neutral' ? undefined : o.k)}
                              style={[styles.outcomeChip, on && { backgroundColor: `${o.c}22`, borderColor: o.c }]}
                            >
                              <View style={[styles.outcomeDot, { backgroundColor: o.c }]} />
                              <Text style={[styles.outcomeText, on && { color: o.c }]}>{o.label}</Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </>
                  );
                })()}

                {/* Notes / details */}
                <Text style={styles.secLabel}>Notes & grips</Text>
                <TouchableOpacity activeOpacity={0.85} onPress={() => { setNotesDraft(selNode.notes ?? ''); setNotesOpen(true); }} style={styles.notesCard}>
                  <Text style={[styles.notesCardText, !selNode.notes && { color: Colors.dark.textMuted, fontStyle: 'italic' }]}>
                    {selNode.notes || 'Tap to add details, grips, key points…'}
                  </Text>
                </TouchableOpacity>

                {/* Conditions that set this up */}
                {inbound.length > 0 && (
                  <>
                    <Text style={styles.secLabel}>Set up by</Text>
                    {inbound.map(({ c, other }) => {
                      const om = visualOf(other);
                      return (
                        <TouchableOpacity key={c.id} activeOpacity={0.85} onPress={() => tapNode(other.id)} style={styles.condRow}>
                          <View style={[styles.condDot, { backgroundColor: om.color }]} />
                          <Text style={styles.condFrom} numberOfLines={1}>{other.label}</Text>
                          {!!c.label && <Text style={styles.condTrig} numberOfLines={1}>· {c.label}</Text>}
                        </TouchableOpacity>
                      );
                    })}
                  </>
                )}

                {/* Reactions / follow-ups */}
                <View style={styles.secRow}>
                  <Text style={styles.secLabel}>If opponent reacts →</Text>
                  <TouchableOpacity onPress={() => { setAddMode('new'); setTrigger(''); setShowAdd(true); }}>
                    <Text style={styles.secAdd}>+ Add</Text>
                  </TouchableOpacity>
                </View>
                {outbound.length === 0 ? (
                  <Text style={styles.muted}>No follow-ups yet.</Text>
                ) : (
                  outbound.map(({ c, other }) => {
                    const om = visualOf(other);
                    const OIcon = om.Icon;
                    const oc = c.outcome === 'success' ? Colors.dark.success : c.outcome === 'fail' ? Colors.dark.error : Colors.dark.textMuted;
                    return (
                      <TouchableOpacity
                        key={c.id}
                        activeOpacity={0.85}
                        onPress={() => tapNode(other.id)}
                        onLongPress={() => Alert.alert(other.label, c.label ? `Trigger: ${c.label}` : 'Follow-up', [{ text: 'Remove link', style: 'destructive', onPress: () => removeConnectionFromStrategy(strategy.id, c.id) }, { text: 'Close', style: 'cancel' }])}
                        style={[styles.reactRow, { borderLeftWidth: 3, borderLeftColor: oc }]}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={styles.reactTrig} numberOfLines={1}>{c.label || 'reacts'}</Text>
                          <View style={styles.reactTo}>
                            <ArrowRight size={12} color={om.color} />
                            <View style={[styles.edgeChip, { backgroundColor: om.soft }]}>
                              <OIcon size={10} color={om.color} />
                              <Text style={[styles.edgeTargetText, { color: om.color }]} numberOfLines={1}>{other.label}</Text>
                            </View>
                          </View>
                        </View>
                        {/* tap to cycle the link's outcome color: neutral → success → fail */}
                        <TouchableOpacity
                          hitSlop={{ top: 12, bottom: 12, left: 12, right: 8 }}
                          onPress={() => setConnOutcome(c.id, c.outcome === undefined ? 'success' : c.outcome === 'success' ? 'fail' : undefined)}
                          style={[styles.outcomeMini, { borderColor: oc }]}
                        >
                          <View style={[styles.outcomeMiniDot, { backgroundColor: oc }]} />
                        </TouchableOpacity>
                        <ChevronRight size={18} color={Colors.dark.textMuted} />
                      </TouchableOpacity>
                    );
                  })
                )}
                <View style={{ height: 12 }} />
              </ScrollView>
            </SlideUp>
          );
        })()}

        {/* ADD MOVE */}
        <Modal visible={showAdd} transparent animationType="slide">
          <View style={styles.overlay}>
            <View style={styles.bottomSheet}>
              <View style={styles.dialogHead}>
                <Text style={styles.dialogTitle}>{selId ? 'Add follow-up' : 'Add a move'}</Text>
                <TouchableOpacity onPress={() => { setShowAdd(false); setTrigger(''); setPosName(''); setAddOutcome('neutral'); }}><X size={22} color={Colors.dark.text} /></TouchableOpacity>
              </View>

              {/* what kind of node — an action you do, or a place you end up */}
              <View style={[styles.segment, styles.kindSeg]}>
                <TouchableOpacity style={[styles.segBtn, addKind === 'technique' && styles.segBtnOn]} onPress={() => setAddKind('technique')}>
                  <Zap size={13} color={addKind === 'technique' ? Colors.dark.accent : Colors.dark.textMuted} />
                  <Text style={[styles.segText, addKind === 'technique' && styles.segTextOn]}>Technique</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.segBtn, addKind === 'position' && styles.segBtnOn]} onPress={() => setAddKind('position')}>
                  <Shield size={13} color={addKind === 'position' ? POS_GOLD : Colors.dark.textMuted} />
                  <Text style={[styles.segText, addKind === 'position' && { color: POS_GOLD }]}>Position</Text>
                </TouchableOpacity>
              </View>

              {selId && (
                <View style={styles.linkInfo}>
                  <Text style={styles.linkInfoText}>From <Text style={{ fontWeight: '700' }}>{selNode?.label}</Text>, if opponent:</Text>
                  <TextInput style={styles.smallInput} placeholder="Trigger — e.g. stands up / posts arm" placeholderTextColor={Colors.dark.textMuted} value={trigger} onChangeText={setTrigger} />
                  {/* outcome = the COLOR of the link (the consequence), not a node */}
                  <View style={styles.outcomeRow}>
                    {([
                      { k: 'success' as const, label: 'Success', c: Colors.dark.success },
                      { k: 'fail' as const, label: 'Fail', c: Colors.dark.error },
                      { k: 'neutral' as const, label: 'Neutral', c: Colors.dark.textSecondary },
                    ]).map((o) => {
                      const on = addOutcome === o.k;
                      return (
                        <TouchableOpacity
                          key={o.k}
                          onPress={() => setAddOutcome(o.k)}
                          style={[styles.outcomeChip, on && { backgroundColor: `${o.c}22`, borderColor: o.c }]}
                        >
                          <View style={[styles.outcomeDot, { backgroundColor: o.c }]} />
                          <Text style={[styles.outcomeText, on && { color: o.c }]}>{o.label}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                  {addKind === 'technique' && (
                    <View style={styles.segment}>
                      <TouchableOpacity style={[styles.segBtn, addMode === 'new' && styles.segBtnOn]} onPress={() => setAddMode('new')}><Text style={[styles.segText, addMode === 'new' && styles.segTextOn]}>New move</Text></TouchableOpacity>
                      <TouchableOpacity style={[styles.segBtn, addMode === 'existing' && styles.segBtnOn]} onPress={() => setAddMode('existing')}><Text style={[styles.segText, addMode === 'existing' && styles.segTextOn]}>Existing (loop)</Text></TouchableOpacity>
                    </View>
                  )}
                </View>
              )}
              <ScrollView style={{ maxHeight: SCREEN_H * 0.46 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                {addKind === 'position' ? (
                  <>
                    <Text style={styles.posHint}>Pick a spot you end up in — it drops in as a gold checkpoint.</Text>
                    <View style={styles.posPresetWrap}>
                      {POSITION_PRESETS.map((p) => (
                        <TouchableOpacity key={p} activeOpacity={0.8} style={styles.posPreset} onPress={() => addPosition(p)}>
                          <View style={styles.posPresetDot} />
                          <Text style={styles.posPresetText}>{p}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                    <View style={styles.posCustomRow}>
                      <TextInput
                        style={[styles.smallInput, { flex: 1 }]}
                        placeholder="Custom position…"
                        placeholderTextColor={Colors.dark.textMuted}
                        value={posName}
                        onChangeText={setPosName}
                        onSubmitEditing={() => addPosition(posName)}
                        returnKeyType="done"
                      />
                      <TouchableOpacity
                        style={[styles.posAddBtn, !posName.trim() && { opacity: 0.4 }]}
                        disabled={!posName.trim()}
                        onPress={() => addPosition(posName)}
                      >
                        <Plus size={20} color={Colors.dark.onAccent} />
                      </TouchableOpacity>
                    </View>
                  </>
                ) : selId && addMode === 'existing' ? (
                  strategy.nodes.filter((n) => n.id !== selId && !strategy.connections.some((c) => c.fromNodeId === selId && c.toNodeId === n.id)).map((n) => {
                    const tm = visualOf(n);
                    const TIcon = tm.Icon;
                    return (
                      <TouchableOpacity key={n.id} activeOpacity={0.8} onPress={() => linkExisting(n.id)} style={styles.techRow}>
                        <View style={[styles.techBar, { backgroundColor: tm.color }]} />
                        <TIcon size={15} color={tm.color} />
                        <Text style={styles.techName}>{n.label}</Text>
                      </TouchableOpacity>
                    );
                  })
                ) : techniques.length === 0 ? (
                  <View style={styles.noTech}>
                    <Layers size={36} color={Colors.dark.textMuted} />
                    <Text style={styles.noTechT}>No techniques in your vault</Text>
                    <TouchableOpacity style={styles.primaryBtn} onPress={() => { setShowAdd(false); router.push('/(tabs)/vault'); }}><Text style={styles.primaryBtnText}>Go to Vault</Text></TouchableOpacity>
                  </View>
                ) : (
                  techniques.filter((t) => !strategy.nodes.some((n) => n.techniqueId === t.id)).map((t) => {
                    const tm = TYPE[typeOf(t.category)];
                    const TIcon = tm.Icon;
                    return (
                      <TouchableOpacity key={t.id} activeOpacity={0.8} onPress={() => addNew(t)} style={styles.techRow}>
                        <View style={[styles.techBar, { backgroundColor: tm.color }]} />
                        <TIcon size={15} color={tm.color} />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.techName}>{t.name}</Text>
                          <Text style={styles.techCat}>{tm.label} · {t.level}</Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })
                )}
                <View style={{ height: 16 }} />
              </ScrollView>
            </View>
          </View>
        </Modal>

        {/* NOTES */}
        <Modal visible={notesOpen} transparent animationType="slide">
          <View style={styles.overlay}>
            <View style={styles.bottomSheet}>
              <View style={styles.dialogHead}>
                <Text style={styles.dialogTitle} numberOfLines={1}>Notes · {selNode?.label}</Text>
                <TouchableOpacity onPress={() => setNotesOpen(false)}><X size={22} color={Colors.dark.text} /></TouchableOpacity>
              </View>
              <TextInput style={styles.notesInput} placeholder="Grips, details, reactions…" placeholderTextColor={Colors.dark.textMuted} value={notesDraft} onChangeText={setNotesDraft} multiline autoFocus textAlignVertical="top" />
              <TouchableOpacity style={styles.primaryBtn} onPress={saveNotes}><Text style={styles.primaryBtnText}>Save Notes</Text></TouchableOpacity>
            </View>
          </View>
        </Modal>
      </View>
    </ErrorBoundary>
  );
}

function SheetBtn({ icon, label, onPress, primary }: { icon: React.ReactNode; label: string; onPress: () => void; primary?: boolean }) {
  return (
    <TouchableOpacity activeOpacity={0.85} onPress={onPress} style={styles.sheetBtn}>
      <View style={[styles.sheetBtnIcon, primary && { backgroundColor: Colors.dark.accent }]}>{icon}</View>
      <Text style={styles.sheetBtnLabel}>{label}</Text>
    </TouchableOpacity>
  );
}

// Spring the children up from below on mount — used for the selected-move detail
// sheet. Friction/tension picked to feel decisive (no over-bounce); the skill's
// "Snappy, responsive" preset (response ~0.3, damping ~0.7) translated to RN.
function SlideUp({ children, style }: { children: React.ReactNode; style?: any }) {
  const y = useRef(new Animated.Value(80)).current;
  const o = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.parallel([
      Animated.spring(y, { toValue: 0, friction: 9, tension: 80, useNativeDriver: false }),
      Animated.timing(o, { toValue: 1, duration: 200, useNativeDriver: false }),
    ]).start();
  }, [y, o]);
  return (
    <Animated.View style={[style, { opacity: o, transform: [{ translateY: y }] }]}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.dark.background },
  listPad: { paddingHorizontal: 20, paddingTop: 18 },
  listHead: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 22 },
  listIcon: { width: 52, height: 52, borderRadius: 15, backgroundColor: `${Colors.dark.accent}15`, alignItems: 'center', justifyContent: 'center' },
  h1: { fontFamily: Fonts.display, fontSize: 30, color: Colors.dark.text, textTransform: 'uppercase', letterSpacing: 0.5 },
  sub: { fontSize: 13, color: Colors.dark.textSecondary, marginTop: 2 },
  newBtn: { borderRadius: 16, overflow: 'hidden', marginBottom: 22 },
  newBtnGrad: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingVertical: 16 },
  newBtnText: { fontSize: 16, fontWeight: '600', color: Colors.dark.onAccent },
  empty: { alignItems: 'center', paddingVertical: 60 },
  emptyCircle: { width: 96, height: 96, borderRadius: 48, backgroundColor: `${Colors.dark.accent}10`, alignItems: 'center', justifyContent: 'center', marginBottom: 18 },
  emptyT: { fontSize: 19, fontWeight: '700', color: Colors.dark.text },
  emptyD: { fontSize: 14, color: Colors.dark.textSecondary, textAlign: 'center', marginTop: 10, paddingHorizontal: 24, lineHeight: 21 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, marginBottom: 12, backgroundColor: Colors.dark.surface, borderRadius: 16, borderWidth: 1, borderColor: Colors.dark.cardBorder },
  cardIcon: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  cardName: { fontSize: 16, fontWeight: '600', color: Colors.dark.text },
  cardMeta: { fontSize: 12, color: Colors.dark.textMuted, marginTop: 3 },
  cardDel: { width: 32, height: 32, borderRadius: 8, backgroundColor: `${Colors.dark.error}15`, alignItems: 'center', justifyContent: 'center' },

  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: Colors.dark.surface, borderBottomWidth: 1, borderBottomColor: Colors.dark.cardBorder },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Colors.dark.surfaceLight, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontFamily: Fonts.display, fontSize: 19, color: Colors.dark.text, textTransform: 'uppercase', letterSpacing: 0.4 },
  headerSub: { fontSize: 11, color: Colors.dark.textMuted, marginTop: 1 },
  masteryRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 4 },
  lvlBadge: { backgroundColor: POS_SOFT, borderWidth: 1, borderColor: `${POS_GOLD}66`, paddingHorizontal: 6, paddingVertical: 1, borderRadius: 5 },
  lvlText: { fontSize: 9, fontWeight: '800', color: POS_GOLD, letterSpacing: 0.4 },
  masteryTrack: { flex: 1, maxWidth: 130, height: 6, backgroundColor: Colors.dark.surfaceLight, borderRadius: 3, overflow: 'hidden' },
  masteryFill: { height: '100%', borderRadius: 3 },
  masteryPct: { fontSize: 10, fontWeight: '700', color: Colors.dark.textSecondary, minWidth: 26 },
  modeToggle: { flexDirection: 'row', backgroundColor: Colors.dark.background, borderRadius: 11, padding: 3, gap: 2, position: 'relative' },
  modeBtn: { width: 38, height: 34, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  modeIndicator: { position: 'absolute', left: 3, top: 3, width: 38, height: 34, borderRadius: 8, backgroundColor: Colors.dark.accent },

  canvas: { flex: 1, overflow: 'hidden', backgroundColor: '#070809' },
  viewport: { flex: 1, overflow: 'hidden' },
  // No transformOrigin — the view scales around its CENTER (RN default, which
  // renders reliably). The camera + hit-test math account for that center pivot
  // explicitly (see ORIGIN term in fitAll / zoomBy / pinch / hitNode).
  content: { ...StyleSheet.absoluteFillObject, overflow: 'visible' },
  startWrap: { flex: 1, padding: 20, justifyContent: 'center' },
  startBox: { backgroundColor: Colors.dark.surface, borderRadius: 20, borderWidth: 2, borderStyle: 'dashed', borderColor: Colors.dark.cardBorder, alignItems: 'center', gap: 12, padding: 28 },
  startT: { fontSize: 18, fontWeight: '700', color: Colors.dark.text },
  startD: { fontSize: 13, color: Colors.dark.textSecondary, textAlign: 'center', lineHeight: 19, marginBottom: 6 },

  ctrl: { position: 'absolute', right: 14, top: 16, gap: 8 },
  ctrlBtn: { width: 42, height: 42, borderRadius: 12, backgroundColor: Colors.dark.surface, borderWidth: 1, borderColor: Colors.dark.cardBorder, alignItems: 'center', justifyContent: 'center' },
  ctrlAccent: { backgroundColor: `${Colors.dark.accent}1F`, borderColor: `${Colors.dark.accent}55` },
  fab: { position: 'absolute', right: 18, bottom: 26, width: 58, height: 58, borderRadius: 29, backgroundColor: Colors.dark.accent, alignItems: 'center', justifyContent: 'center', shadowColor: Colors.dark.accent, shadowOpacity: 0.4, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 8 },
  tipBar: { position: 'absolute', left: 0, right: 0, bottom: 22, alignItems: 'center' },
  tipText: { fontSize: 12, fontWeight: '600', color: '#FFFFFF', backgroundColor: 'rgba(21,23,28,0.82)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, overflow: 'hidden' },

  nodeWrap: { position: 'absolute', left: 0, top: 0, alignItems: 'center' },
  halo: { position: 'absolute', top: -11, left: (NODE_W - (TILE + 22)) / 2, width: TILE + 22, height: TILE + 22, borderRadius: (TILE + 22) / 2, borderWidth: 2.5 },
  tile: { width: TILE, height: TILE, alignItems: 'center', justifyContent: 'center', shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 4 },
  tileStar: { position: 'absolute', top: -6, right: (NODE_W - TILE) / 2 - 6, width: 20, height: 20, borderRadius: 10, backgroundColor: '#FFD700', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: Colors.dark.background, zIndex: 2 },
  tileNote: { position: 'absolute', top: -6, left: (NODE_W - TILE) / 2 - 6, width: 18, height: 18, borderRadius: 9, backgroundColor: Colors.dark.accent, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: Colors.dark.background, zIndex: 2 },
  nodeTitle: { width: NODE_W, marginTop: 8, fontSize: 12.5, fontWeight: '700', color: Colors.dark.textSecondary, textAlign: 'center', lineHeight: 15 },
  dotsRow: { flexDirection: 'row', gap: 4, marginTop: 5 },
  dot: { width: 6, height: 6, borderRadius: 3 },

  // position / consequence chip (gold checkpoint)
  posSlot: { height: TILE, width: NODE_W, alignItems: 'center', justifyContent: 'center' },
  posPill: { flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: NODE_W, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 18, backgroundColor: '#2A2110', borderWidth: 1.5, borderColor: POS_GOLD },
  posPillBright: { backgroundColor: POS_SOFT, borderWidth: 2.5, shadowColor: POS_GOLD, shadowOpacity: 0.7, shadowRadius: 10, shadowOffset: { width: 0, height: 0 }, elevation: 6 },
  posDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: POS_GOLD },
  posLabel: { fontSize: 12.5, fontWeight: '800', color: POS_GOLD, maxWidth: 78 },

  // focus
  crumbs: { paddingHorizontal: 14, paddingVertical: 10, alignItems: 'center', gap: 4 },
  crumbRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  crumb: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, borderWidth: 1, backgroundColor: Colors.dark.surface, maxWidth: 150 },
  crumbDot: { width: 7, height: 7, borderRadius: 4 },
  crumbText: { fontSize: 12, color: Colors.dark.textSecondary, fontWeight: '600' },
  focusScroll: { padding: 18, paddingTop: 8 },
  hub: { borderRadius: 22, borderWidth: 2, padding: 20, minHeight: 120 },
  hubTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  hubBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 9 },
  hubBadgeText: { fontSize: 11, fontWeight: '800', color: Colors.dark.onAccent, textTransform: 'uppercase', letterSpacing: 0.5 },
  hubTitle: { fontFamily: Fonts.display, fontSize: 30, color: Colors.dark.text, textTransform: 'uppercase', letterSpacing: 0.5, lineHeight: 32 },
  hubNotes: { fontSize: 13, color: Colors.dark.textSecondary, marginTop: 10, lineHeight: 19 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 14 },
  metaBtn: { width: 40, height: 38, borderRadius: 11, backgroundColor: Colors.dark.surfaceLight, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Colors.dark.cardBorder },
  metaBtnOn: { backgroundColor: '#FFD700', borderColor: '#FFD700' },
  confChip: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 9, borderRadius: 11, borderWidth: 1, borderColor: Colors.dark.cardBorder, backgroundColor: Colors.dark.surfaceLight },
  confText: { fontSize: 11.5, fontWeight: '600', color: Colors.dark.textSecondary },
  futureHead: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 22, marginBottom: 10 },
  futureTitle: { fontSize: 14, fontWeight: '700', color: Colors.dark.textSecondary },
  noEdges: { padding: 18, borderRadius: 14, backgroundColor: Colors.dark.surface, borderWidth: 1, borderColor: Colors.dark.cardBorder },
  noEdgesText: { fontSize: 13, color: Colors.dark.textMuted, textAlign: 'center' },
  edgeCard: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 16, marginBottom: 10, backgroundColor: Colors.dark.surface, borderRadius: 16, borderWidth: 1, borderColor: Colors.dark.cardBorder, borderLeftWidth: 4 },
  edgeTrigger: { fontSize: 15, fontWeight: '700', color: Colors.dark.text },
  edgeTargetRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 7 },
  edgeChip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 7, maxWidth: 200 },
  edgeTargetText: { fontSize: 12, fontWeight: '700' },
  loopTag: { fontSize: 9, fontWeight: '700', color: Colors.dark.textMuted, textTransform: 'uppercase', borderWidth: 1, borderColor: Colors.dark.cardBorder, paddingHorizontal: 5, paddingVertical: 1, borderRadius: 5 },
  addFollow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 15, borderRadius: 14, borderWidth: 1.5, borderStyle: 'dashed', borderColor: `${Colors.dark.accent}66`, marginTop: 4 },
  addFollowText: { fontSize: 14, fontWeight: '700', color: Colors.dark.accent },

  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: Colors.dark.surface, borderTopLeftRadius: 22, borderTopRightRadius: 22, borderTopWidth: 1, borderColor: Colors.dark.cardBorder, paddingHorizontal: 16, paddingBottom: 26, paddingTop: 8, shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 14, shadowOffset: { width: 0, height: -4 }, elevation: 14 },
  sheetGrip: { width: 36, height: 4, borderRadius: 2, backgroundColor: Colors.dark.textMuted, alignSelf: 'center', marginBottom: 10 },
  sheetTop: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  sheetName: { fontSize: 17, fontWeight: '700', color: Colors.dark.text },
  sheetCat: { fontSize: 12, color: Colors.dark.textMuted, marginTop: 1 },
  sheetClose: { width: 32, height: 32, borderRadius: 8, backgroundColor: Colors.dark.surfaceLight, alignItems: 'center', justifyContent: 'center' },
  sheetActions: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 14 },
  sheetBtn: { alignItems: 'center', gap: 6, flex: 1 },
  sheetBtnIcon: { width: 46, height: 46, borderRadius: 14, backgroundColor: Colors.dark.surfaceLight, alignItems: 'center', justifyContent: 'center' },
  sheetBtnLabel: { fontSize: 11, color: Colors.dark.textSecondary, fontWeight: '600' },
  confRow: { flexDirection: 'row', gap: 8 },
  detailGlyph: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5 },
  secLabel: { fontSize: 11, fontWeight: '800', color: Colors.dark.textMuted, textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 16, marginBottom: 8 },
  secRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  secAdd: { fontSize: 12, fontWeight: '700', color: Colors.dark.accent, marginTop: 16 },
  notesCard: { backgroundColor: Colors.dark.surfaceLight, borderRadius: 12, padding: 13, borderWidth: 1, borderColor: Colors.dark.cardBorder },
  notesCardText: { fontSize: 13.5, color: Colors.dark.text, lineHeight: 19 },
  condRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, paddingHorizontal: 10, backgroundColor: Colors.dark.surfaceLight, borderRadius: 10, marginBottom: 6 },
  condDot: { width: 8, height: 8, borderRadius: 4 },
  condFrom: { fontSize: 13, fontWeight: '600', color: Colors.dark.text, flexShrink: 1 },
  condTrig: { fontSize: 12, color: Colors.dark.textMuted, flexShrink: 1 },
  reactRow: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, backgroundColor: Colors.dark.surfaceLight, borderRadius: 12, marginBottom: 8 },
  reactTrig: { fontSize: 14, fontWeight: '700', color: Colors.dark.text },
  reactTo: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 5 },
  muted: { fontSize: 13, color: Colors.dark.textMuted, paddingVertical: 8 },

  overlay: { flex: 1, backgroundColor: 'rgba(15,17,22,0.45)', justifyContent: 'center', alignItems: 'center' },
  dialog: { width: SCREEN_W - 44, backgroundColor: Colors.dark.surface, borderRadius: 22, padding: 22, borderWidth: 1, borderColor: Colors.dark.cardBorder },
  bottomSheet: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: Colors.dark.surface, borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 20, paddingBottom: 32, borderWidth: 1, borderColor: Colors.dark.cardBorder },
  dialogHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  dialogTitle: { fontSize: 19, fontWeight: '700', color: Colors.dark.text, flex: 1 },
  input: { backgroundColor: Colors.dark.surfaceLight, borderRadius: 13, paddingHorizontal: 15, paddingVertical: 13, fontSize: 15, color: Colors.dark.text, borderWidth: 1, borderColor: Colors.dark.cardBorder, marginBottom: 14 },
  smallInput: { backgroundColor: Colors.dark.surfaceLight, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: Colors.dark.text, borderWidth: 1, borderColor: Colors.dark.cardBorder },
  primaryBtn: { backgroundColor: Colors.dark.accent, borderRadius: 13, paddingVertical: 15, alignItems: 'center', paddingHorizontal: 22 },
  primaryBtnText: { fontSize: 15, fontWeight: '700', color: Colors.dark.onAccent },
  linkInfo: { backgroundColor: `${Colors.dark.accent}12`, borderRadius: 12, padding: 12, gap: 10, marginBottom: 12 },
  linkInfoText: { fontSize: 13, color: Colors.dark.accent, fontWeight: '500' },
  segment: { flexDirection: 'row', backgroundColor: Colors.dark.background, borderRadius: 10, padding: 3 },
  kindSeg: { marginBottom: 14 },
  segBtn: { flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, paddingVertical: 9, borderRadius: 8 },
  posHint: { fontSize: 12.5, color: Colors.dark.textSecondary, marginBottom: 12, lineHeight: 18 },
  posPresetWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  posPreset: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 13, paddingVertical: 9, borderRadius: 18, backgroundColor: '#2A2110', borderWidth: 1.5, borderColor: `${POS_GOLD}88` },
  posPresetDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: POS_GOLD },
  posPresetText: { fontSize: 13.5, fontWeight: '700', color: POS_GOLD },
  posCustomRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  posAddBtn: { width: 44, height: 44, borderRadius: 12, backgroundColor: POS_GOLD, alignItems: 'center', justifyContent: 'center' },
  // outcome selector (link color = success / fail / neutral)
  outcomeRow: { flexDirection: 'row', gap: 8 },
  outcomeChip: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: Colors.dark.cardBorder, backgroundColor: Colors.dark.surfaceLight },
  outcomeDot: { width: 8, height: 8, borderRadius: 4 },
  outcomeText: { fontSize: 12.5, fontWeight: '700', color: Colors.dark.textSecondary },
  outcomeMini: { width: 26, height: 26, borderRadius: 13, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', marginRight: 4 },
  outcomeMiniDot: { width: 10, height: 10, borderRadius: 5 },
  segBtnOn: { backgroundColor: Colors.dark.surfaceLight },
  segText: { fontSize: 12.5, fontWeight: '600', color: Colors.dark.textMuted },
  segTextOn: { color: Colors.dark.text },
  techRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8, borderRadius: 13, overflow: 'hidden', backgroundColor: Colors.dark.surfaceLight, paddingRight: 12 },
  techBar: { width: 4, alignSelf: 'stretch' },
  techName: { fontSize: 14, fontWeight: '600', color: Colors.dark.text, paddingVertical: 13, flexShrink: 1 },
  techCat: { fontSize: 11, color: Colors.dark.textMuted, marginTop: -9, paddingBottom: 13 },
  noTech: { alignItems: 'center', gap: 12, paddingVertical: 28 },
  noTechT: { fontSize: 15, fontWeight: '600', color: Colors.dark.text },
  notesInput: { backgroundColor: Colors.dark.surfaceLight, borderRadius: 14, padding: 14, fontSize: 15, color: Colors.dark.text, borderWidth: 1, borderColor: Colors.dark.cardBorder, minHeight: 150, marginBottom: 16 },
});
