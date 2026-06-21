export type BeltRank = 'white' | 'blue' | 'purple' | 'brown' | 'black';

export type SessionType = 'gi' | 'no-gi';

export type TechniqueCategory = 'guard' | 'passing' | 'submission' | 'takedown' | 'escape' | 'sweep';

export type TechniqueLevel = 'beginner' | 'intermediate' | 'pro';

export interface TrainingSession {
  id: string;
  date: string;
  type: SessionType;
  intensity: number;
  duration: number;
  notes?: string;
  partners: string[];
  subsGiven: number;
  subsCaught: number;
}

export interface Technique {
  id: string;
  name: string;
  category: TechniqueCategory;
  level: TechniqueLevel;
  dateAdded: string;
  resourceUrl?: string;
  notes?: string;
  isFavorite: boolean;
}

export interface UserProfile {
  id: string;
  name: string;
  beltRank: BeltRank;
  stripes: number;
  academy?: string;
  startDate: string;
  avatarUrl?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctAnswer: number;
  explanation?: string;
}

export interface GameStats {
  guard: number;
  passing: number;
  submission: number;
  takedown: number;
  escape: number;
  sweep: number;
}

export type ConnectionStyle = 'solid' | 'dashed' | 'glowing' | 'danger';

// A node is either a TECHNIQUE (an action you do — sub, sweep, pass, escape) or a
// POSITION/consequence (a state you arrive in — mount, side control, back). The
// two are drawn very differently on the map. `kind` is optional for backward
// compat: legacy nodes with no kind are treated as techniques.
export type NodeKind = 'technique' | 'position';

export interface MindmapNode {
  id: string;
  techniqueId: string;
  x: number;
  y: number;
  label: string;
  category: TechniqueCategory;
  kind?: NodeKind;
  confidence?: number;
  isAGame?: boolean;
  notes?: string;
}

// The OUTCOME of an attempt lives on the connection (the line between moves), not
// on a node — e.g. takedown → success (green) or fail (red). Undefined = neutral.
export type ConnectionOutcome = 'success' | 'fail';

export interface MindmapConnection {
  id: string;
  fromNodeId: string;
  toNodeId: string;
  label?: string;
  outcome?: ConnectionOutcome;
  style?: ConnectionStyle;
}

export interface Strategy {
  id: string;
  name: string;
  description?: string;
  nodes: MindmapNode[];
  connections: MindmapConnection[];
  createdAt: string;
  updatedAt: string;
  focusNodeId?: string;
}
