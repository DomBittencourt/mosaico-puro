export type PlayMode = 'classico' | 'zen' | 'rapida-sprint' | 'rapida-60s' | 'rapida-cor';
export type HubMode = 'classico' | 'zen' | 'rapida';
export type HubTab = 'biblioteca' | 'colecoes' | 'diario' | 'trabalhos';
export type LevelCategory = 'Campo' | 'Água' | 'Jardim';
export type DifficultyTier =
  | 'iniciante'
  | 'aprendiz'
  | 'intermediario'
  | 'avancado'
  | 'profissional'
  | 'lendario';

export interface LevelDef {
  id: string;
  name: string;
  tier?: DifficultyTier;
  category?: LevelCategory;
  badge?: string;
  imageUrl?: string;
  imageCrop?: readonly [number, number, number, number];
  palette?: readonly string[];
  trayCols: number;
  trayRows: number;
  art: readonly string[];
}

export interface InProgressEntry {
  beadB64: string;
  lockedB64: string;
  tray: number[];
  moves: number;
  peakTray: number;
  elapsedSec: number;
  activeZenColor?: number;
  updatedAt: number;
}

export interface SaveStateV8 {
  version: 8;
  currentLevel: number;
  /** Legacy v7 index lists kept synced for backward compatibility */
  completed: number[];
  revealed: number[];
  /** Canonical mode-scoped completion keys (e.g., classico:0, zen:2, rapida-sprint:1, rapida-cor:1) */
  completedKeys: string[];
  /** Canonical mode-scoped reveal keys (e.g., classico:0, zen:0, rapida:0) */
  revealedKeys: string[];
  bestSprint: Record<string, number>;
  best60s: number;
  /** ISO YYYY-MM-DD dates completed in Daily Challenge */
  dailyHistory: string[];
  /** Continuous auto-save of in-progress boards keyed by `${mode}:${levelId}` */
  inProgress?: Record<string, InProgressEntry>;
  audioMuted?: boolean;
  hapticsEnabled?: boolean;
}

export interface SelectionState {
  source: 'grid' | 'tray';
  color: number;
  originIdx?: number;
  items: number[];
  delays: Float32Array;
  liftedAt: number;
}

export interface FlyingBead {
  color: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  delay: number;
  t: number;
  dur: number;
  /** 0 = grid target, 1 = tray slot */
  dstType: 0 | 1;
  dstIdx: number;
  snapNoteIdx: number;
}

export interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  life: number;
  maxLife: number;
  diamond: boolean;
}

export interface FloatingPopup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface ShockwaveRing {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  t: number;
  dur: number;
  lw: number;
}

export interface CelebrationWave {
  cells: number[];
  delays: Float32Array;
  color: number;
  t: number;
  dur: number;
  isFullColor: boolean;
  isGrandFinale?: boolean;
}

export interface TornadoIntroState {
  t: number;
  dur: number;
  soundPlayed: boolean;
  flingHint: boolean;
  liftAt: Float32Array;
  flingAng: Float32Array;
  flingDist: Float32Array;
  orbitR: Float32Array;
  spin: Float32Array;
  landDelay: Float32Array;
}

export interface FinaleSequenceState {
  t: number;
  dur: number;
  chordStage: number;
  modalShown: boolean;
}

export interface LayoutMetrics {
  w: number;
  h: number;
  dpr: number;
  gridX: number;
  gridY: number;
  gridW: number;
  gridH: number;
  gridSize: number;
  cellSize: number;
  trayX: number;
  trayY: number;
  trayW: number;
  trayH: number;
  slotSize: number;
  slotGap: number;
  slotOriginX: number;
  slotOriginY: number;
}
