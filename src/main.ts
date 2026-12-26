import './styles/main.css';
import { AudioFX } from './audio/audioFx';
import { Bridge } from './bridge/platformBridge';
import {
  createDefaultSaveState,
  decodeUint8B64,
  encodeUint8B64
} from './bridge/saveMigration';
import {
  createDerangement,
  getAdjacentCluster,
  getTargetZone8,
  sortClusterByOrigin
} from './core/algorithms';
import { getDailyChallengeInfo } from './core/daily';
import {
  COLOR_HEX,
  easeInOutCubic,
  easeOutBack,
  easeOutCubic,
  EMPTY,
  getLevelPalette,
  inferLevelTier,
  isLightHex,
  resolveCellColorId
} from './core/palette';
import type {
  CelebrationWave,
  DifficultyTier,
  FinaleSequenceState,
  FloatingPopup,
  FlyingBead,
  HubMode,
  HubTab,
  LayoutMetrics,
  LevelDef,
  PlayMode,
  SaveStateV8,
  SelectionState,
  ShockwaveRing,
  SparkParticle,
  TornadoIntroState
} from './core/types';
import {
  DIFFICULTY_TIERS,
  getCatalogForMode,
  LEVELS,
  QUICK_MICRO_LEVELS,
  QUICK_SPRINT_LEVELS,
  ZEN_LEVELS
} from './levels/catalogs';
import { drawArtThumb, makeTileSprite, rrPath } from './ui/sprites';
import { LiveMesaBoard } from './ui/liveMesaBoard';
import {
  addFeedbackItem,
  buildGitHubIssueUrl,
  clearFeedbackPack,
  downloadPackJson,
  FEEDBACK_CATEGORIES,
  formatContextSummary,
  formatPackMarkdown,
  loadFeedbackPack,
  removeFeedbackItem,
  updateFeedbackAuthor,
  type FeedbackCategory,
  type FeedbackContextSnapshot
} from './feedback/feedbackPack';

interface GameRuntimeState {
  mode: PlayMode;
  hubMode: HubMode;
  activeCatalog: readonly LevelDef[];
  levelIdx: number;
  rows: number;
  cols: number;
  total: number;
  target: Uint8Array;
  bead: Uint8Array;
  locked: Uint8Array;
  selMask: Uint8Array;
  reservedMask: Uint8Array;
  trayCols: number;
  trayRows: number;
  trayCap: number;
  tray: number[];
  trayOpen: boolean;

  zoom: number;
  panX: number;
  panY: number;

  selection: SelectionState | null;
  settling: Map<number, { t: number; dur: number }>;
  bounces: Map<number, { t: number; dur: number }>;
  wrongFlash: { cellIdx: number; t: number; dur: number } | null;
  hoverCluster: number[];
  hoverCell: number;
  hoverTray: boolean;

  moves: number;
  peakTray: number;
  snapStreak: number;
  flying: FlyingBead[];
  particles: SparkParticle[];
  popups: FloatingPopup[];
  celebrations: CelebrationWave[];
  completedZones: Set<number>;
  completedColors: Set<number>;
  rings: ShockwaveRing[];
  combo: number;
  comboTimer: number;
  boardPulse: number;
  intro: TornadoIntroState | null;
  finale: FinaleSequenceState | null;
  zenColors: number[];
  zenNumByColor: Int16Array;
  activeZenColor: number;
  zenPainting: boolean;
  waveOrder: number[];
  waveStep: number;
  elapsedSec: number;
  timeLeft: number;
  rushCount: number;
  rushScore: number;
  trayShake: number;
  clock: number;
  status: 'intro' | 'playing' | 'finale' | 'win';
  isDailySession: boolean;
}

export function startMosaicoPuroApp(): void {
  const canvas = document.getElementById('board') as HTMLCanvasElement;
  const ctx = canvas.getContext('2d', { alpha: false })!;

  const uiLevel = document.getElementById('ui-level')!;
  const uiName = document.getElementById('ui-name')!;
  const uiPct = document.getElementById('ui-pct')!;
  const uiBar = document.getElementById('ui-bar') as HTMLElement;
  const uiTimer = document.getElementById('ui-timer')!;
  const zenBar = document.getElementById('zen-bar')!;
  const wavePill = document.getElementById('wave-pill')!;
  const waveSwatch = document.getElementById('wave-swatch') as HTMLElement;
  const waveLabel = document.getElementById('wave-label')!;
  const uiTray = document.getElementById('ui-tray')!;
  const uiTrayArrow = document.getElementById('ui-tray-arrow')!;
  const btnTrayToggle = document.getElementById('btn-tray-toggle') as HTMLButtonElement;
  const trayAnchor = document.getElementById('tray-anchor') as HTMLElement;
  const uiHint = document.getElementById('ui-hint')!;
  const uiHeld = document.getElementById('ui-held') as HTMLButtonElement;
  const uiHeldSwatch = document.getElementById('ui-held-swatch') as HTMLElement;
  const uiHeldCount = document.getElementById('ui-held-count')!;
  const btnZoomReset = document.getElementById('btn-zoom-reset') as HTMLButtonElement;
  const ovWin = document.getElementById('ov-win')!;
  const winPreviewCanvas = document.getElementById('win-preview-canvas') as HTMLCanvasElement;
  const winKicker = document.getElementById('win-kicker')!;
  const winHeading = document.getElementById('win-heading')!;
  const winStat1Label = document.getElementById('win-stat1-label')!;
  const winStat2Label = document.getElementById('win-stat2-label')!;

  const hubScreen = document.getElementById('hub-screen')!;
  const hubShellEl = hubScreen.querySelector('.hub-shell') as HTMLElement | null;
  const mesaDrawerEl = document.getElementById('mesa-drawer') as HTMLElement | null;
  const drawerHeadEl = mesaDrawerEl?.querySelector('.drawer-head') as HTMLElement | null;
  const appSplashEl = document.getElementById('app-splash');
  const splashBarEl = document.getElementById('splash-bar') as HTMLElement | null;
  const hubLiveCanvas = document.getElementById('hub-live-mosaic') as HTMLCanvasElement | null;
  const liveMesa = hubLiveCanvas ? new LiveMesaBoard(hubLiveCanvas) : null;
  const hubTitleEl = document.getElementById('hub-title')!;
  const hubKickerEl = document.getElementById('hub-kicker');
  const btnMesaPlay = document.getElementById('btn-mesa-play') as HTMLButtonElement | null;
  const btnDrawerToggle = document.getElementById('btn-drawer-toggle') as HTMLButtonElement | null;
  const hubScrollEl = document.getElementById('hub-scroll')!;
  const hubProgressText = document.getElementById('hub-progress-text')!;
  const dotDiario = document.getElementById('dot-diario') as HTMLElement;
  const navTabBtns = document.querySelectorAll<HTMLButtonElement>('.nav-tab');
  const modePillBtns = document.querySelectorAll<HTMLButtonElement>('.mode-pill');

  const ovReveal = document.getElementById('ov-reveal')!;
  const revealCanvas = document.getElementById('reveal-canvas') as HTMLCanvasElement;
  const revealKicker = document.getElementById('reveal-kicker')!;
  const revealTitle = document.getElementById('reveal-title')!;
  const revealMeta = document.getElementById('reveal-meta')!;
  const revealProgWrap = document.getElementById('reveal-prog-wrap') as HTMLElement | null;
  const revealProgBar = document.getElementById('reveal-prog-bar') as HTMLElement | null;
  const btnStartRevealed = document.getElementById('btn-start-revealed') as HTMLButtonElement;
  const btnRestartRevealed = document.getElementById('btn-restart-revealed') as HTMLButtonElement | null;

  let saveState: SaveStateV8 = createDefaultSaveState();
  let activePalette: readonly string[] = COLOR_HEX;

  function colorHex(cid: number): string {
    return activePalette[cid] || activePalette[0] || '#6ec3ff';
  }

  const game: GameRuntimeState = {
    mode: 'classico',
    hubMode: 'classico',
    activeCatalog: LEVELS,
    levelIdx: 0,
    rows: 20,
    cols: 20,
    total: 400,
    target: new Uint8Array(400),
    bead: new Uint8Array(400),
    locked: new Uint8Array(400),
    selMask: new Uint8Array(400),
    reservedMask: new Uint8Array(400),
    trayCols: 12,
    trayRows: 4,
    trayCap: 48,
    tray: [],
    trayOpen: true,

    zoom: 1,
    panX: 0,
    panY: 0,

    selection: null,
    settling: new Map(),
    bounces: new Map(),
    wrongFlash: null,
    hoverCluster: [],
    hoverCell: -1,
    hoverTray: false,

    moves: 0,
    peakTray: 0,
    snapStreak: 0,
    flying: [],
    particles: [],
    popups: [],
    celebrations: [],
    completedZones: new Set(),
    completedColors: new Set(),
    rings: [],
    combo: 0,
    comboTimer: 0,
    boardPulse: 0,
    intro: null,
    finale: null,
    zenColors: [],
    zenNumByColor: new Int16Array(64),
    activeZenColor: 0,
    zenPainting: false,
    waveOrder: [],
    waveStep: 0,
    elapsedSec: 0,
    timeLeft: 60,
    rushCount: 0,
    rushScore: 0,
    trayShake: 0,
    clock: 0,
    status: 'playing',
    isDailySession: false
  };

  const layout: LayoutMetrics = {
    w: 360,
    h: 640,
    dpr: 1,
    gridX: 0,
    gridY: 0,
    gridW: 360,
    gridH: 360,
    gridSize: 360,
    cellSize: 18,
    trayX: 12,
    trayY: 490,
    trayW: 336,
    trayH: 132,
    slotSize: 22,
    slotGap: 4,
    slotOriginX: 20,
    slotOriginY: 500
  };

  let backdropCache: HTMLCanvasElement | null = null;
  let bgCache: HTMLCanvasElement | null = null;
  let grayBgCache: HTMLCanvasElement | null = null;
  let boardLayerCache: HTMLCanvasElement | null = null;
  let boardDirty = true;
  let trayLayerCache: HTMLCanvasElement | null = null;
  let trayDirty = true;
  let wrongSprites: HTMLCanvasElement[] = [];
  let lockedSprites: HTMLCanvasElement[] = [];
  let traySprites: HTMLCanvasElement[] = [];

  let hubOpen = true;
  let activeHubMode: HubMode = 'classico';
  let activeQuickSub: PlayMode = 'rapida-sprint';
  let activeQuickArtMode: 'rapida-sprint' | 'rapida-cor' = 'rapida-sprint';
  let activeHubTab: HubTab = 'biblioteca';
  let activeHubCat = 'Todas';
  let activeHubTier: 'todos' | DifficultyTier = 'todos';
  let pendingRevealIdx = 0;
  let pendingRevealMode: HubMode = 'classico';
  let pendingRevealDaily = false;
  let revealAnimating = false;

  let toastTimer: ReturnType<typeof setTimeout> | null = null;
  function showToast(msg: string, durationMs = 1700): void {
    if (!uiHint) return;
    if (toastTimer !== null) clearTimeout(toastTimer);
    if (!msg) {
      uiHint.classList.remove('visible');
      return;
    }
    uiHint.textContent = msg;
    uiHint.classList.add('visible');
    toastTimer = setTimeout(() => {
      uiHint.classList.remove('visible');
      toastTimer = null;
    }, durationMs);
  }

  function getMaxZoom(): number {
    return Math.max(3.5, Math.min(7.5, 48 / Math.max(4, layout.cellSize)));
  }

  function persistInProgress(immediate = false): void {
    if (game.mode !== 'classico' && game.mode !== 'zen') return;
    if (game.status !== 'playing') return;
    const lvl = game.activeCatalog[game.levelIdx];
    if (!lvl) return;

    // Build a lossless snapshot even if beads are currently mid-flight or lifted!
    const cleanBead = new Uint8Array(game.bead);
    const cleanLocked = new Uint8Array(game.locked);
    const cleanTray = game.tray.slice();

    if (game.selection && game.selection.source === 'grid') {
      for (let i = 0; i < game.selection.items.length; i++) {
        cleanBead[game.selection.items[i]] = game.selection.color;
      }
    }
    for (let i = 0; i < game.flying.length; i++) {
      const fl = game.flying[i];
      if (fl.dstType === 0) {
        cleanBead[fl.dstIdx] = fl.color;
        cleanLocked[fl.dstIdx] = 1;
      } else {
        cleanTray.push(fl.color);
      }
    }
    cleanTray.sort((a, b) => a - b);

    let lockedCnt = 0;
    for (let i = 0; i < game.total; i++) if (cleanLocked[i]) lockedCnt++;
    if ((lockedCnt === 0 && game.moves === 0 && cleanTray.length === 0) || lockedCnt >= game.total) return;

    if (!saveState.inProgress) saveState.inProgress = {};
    saveState.inProgress[`${game.mode}:${lvl.id}`] = {
      beadB64: encodeUint8B64(cleanBead),
      lockedB64: encodeUint8B64(cleanLocked),
      tray: cleanTray.slice(0, game.trayCap),
      moves: game.moves,
      peakTray: Math.max(game.peakTray, cleanTray.length),
      elapsedSec: game.elapsedSec,
      activeZenColor: game.activeZenColor,
      updatedAt: Date.now()
    };
    Bridge.saveData(saveState, immediate);
  }

  function clearInProgress(mode: PlayMode, lvl?: LevelDef): void {
    if (!lvl || !saveState.inProgress) return;
    const key = `${mode}:${lvl.id}`;
    if (saveState.inProgress[key]) {
      delete saveState.inProgress[key];
      Bridge.saveData(saveState);
    }
  }

  function getSavedProgressPct(hubMode: HubMode, lvl: LevelDef): number {
    if (hubMode === 'rapida' || !saveState.inProgress) return 0;
    const entry = saveState.inProgress[`${hubMode}:${lvl.id}`];
    if (!entry) return 0;
    const total = lvl.art.length * lvl.art[0].length;
    const locked = decodeUint8B64(entry.lockedB64, total);
    if (!locked) return 0;
    let cnt = 0;
    for (let i = 0; i < total; i++) if (locked[i]) cnt++;
    if (cnt <= 0 || cnt >= total) return 0;
    return Math.max(1, Math.min(99, Math.round((cnt / total) * 100)));
  }

  // =========================================================================
  // STATIC CACHES & HIGH-CONTRAST ZEN RENDERING
  // =========================================================================
  function buildBackdropCache(): void {
    const { dpr, w, h } = layout;
    backdropCache = document.createElement('canvas');
    backdropCache.width = Math.round(w * dpr);
    backdropCache.height = Math.round(h * dpr);
    const bc = backdropCache.getContext('2d', { alpha: false })!;
    bc.scale(dpr, dpr);

    const sky = bc.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#cce9ff');
    sky.addColorStop(0.48, '#fff7ed');
    sky.addColorStop(1, '#ffe9de');
    bc.fillStyle = sky;
    bc.fillRect(0, 0, w, h);

    const sun = bc.createRadialGradient(
      w * 0.86,
      h * 0.12,
      10,
      w * 0.86,
      h * 0.12,
      Math.max(w, h) * 0.52
    );
    sun.addColorStop(0, 'rgba(255, 232, 163, 0.55)');
    sun.addColorStop(0.55, 'rgba(255, 239, 204, 0.18)');
    sun.addColorStop(1, 'rgba(255, 245, 230, 0)');
    bc.fillStyle = sun;
    bc.fillRect(0, 0, w, h);

    bc.fillStyle = 'rgba(255, 255, 255, 0.52)';
    const clouds: Array<[number, number, number]> = [
      [w * 0.08, h * 0.22, 46],
      [w * 0.14, h * 0.23, 30],
      [w * 0.9, h * 0.62, 50],
      [w * 0.84, h * 0.64, 34],
      [w * 0.1, h * 0.78, 38]
    ];
    for (let i = 0; i < clouds.length; i++) {
      const [cx, cy, cr] = clouds[i];
      bc.beginPath();
      bc.arc(cx, cy, cr, 0, Math.PI * 2);
      bc.fill();
    }
  }

  function rebuildStaticCaches(): void {
    const dpr = layout.dpr;
    const cs = layout.cellSize;
    const gw = layout.gridW;
    const gh = layout.gridH;
    const pxW = Math.max(1, Math.round(gw * dpr));
    const pxH = Math.max(1, Math.round(gh * dpr));
    const spriteScale = Math.min(3.2, dpr * 1.6);
    buildBackdropCache();

    bgCache = document.createElement('canvas');
    bgCache.width = pxW;
    bgCache.height = pxH;
    const bc = bgCache.getContext('2d', { alpha: false })!;
    bc.scale(dpr, dpr);

    for (let r = 0; r < game.rows; r++) {
      for (let c = 0; c < game.cols; c++) {
        bc.fillStyle = colorHex(game.target[r * game.cols + c]);
        bc.fillRect(c * cs, r * cs, cs + 0.35, cs + 0.35);
      }
    }
    bc.beginPath();
    bc.strokeStyle = 'rgba(255, 255, 255, 0.42)';
    bc.lineWidth = cs >= 12 ? 0.7 : 0.4;
    for (let i = 1; i < game.cols; i++) {
      bc.moveTo(i * cs, 0);
      bc.lineTo(i * cs, gh);
    }
    for (let i = 1; i < game.rows; i++) {
      bc.moveTo(0, i * cs);
      bc.lineTo(gw, i * cs);
    }
    bc.stroke();

    // Zen P&B cache with elevated contrast for 360px mobile screens!
    grayBgCache = document.createElement('canvas');
    grayBgCache.width = pxW;
    grayBgCache.height = pxH;
    const gc = grayBgCache.getContext('2d', { alpha: false })!;
    gc.scale(dpr, dpr);
    for (let r = 0; r < game.rows; r++) {
      for (let c = 0; c < game.cols; c++) {
        const cid = game.target[r * game.cols + c];
        const hex = colorHex(cid);
        const n = parseInt(hex.slice(1), 16) || 0;
        const lum = 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
        const gVal = Math.round(212 + (lum / 255) * 34);
        gc.fillStyle = `rgb(${gVal},${gVal + 1},${gVal + 4})`;
        gc.fillRect(c * cs, r * cs, cs + 0.35, cs + 0.35);
      }
    }
    gc.beginPath();
    gc.strokeStyle = 'rgba(92, 100, 128, 0.28)';
    gc.lineWidth = cs >= 12 ? 0.75 : 0.45;
    for (let i = 1; i < game.cols; i++) {
      gc.moveTo(i * cs, 0);
      gc.lineTo(i * cs, gh);
    }
    for (let i = 1; i < game.rows; i++) {
      gc.moveTo(0, i * cs);
      gc.lineTo(gw, i * cs);
    }
    gc.stroke();

    // Bake crisp numbers when cs >= 12.5px; dense Legendary maps draw razor-sharp dynamic vector numbers on zoom!
    if (cs >= 12.5) {
      const fSz = Math.max(9.5, Math.min(16, cs * 0.54));
      gc.font = `800 ${fSz.toFixed(1)}px system-ui, -apple-system, sans-serif`;
      gc.textAlign = 'center';
      gc.textBaseline = 'middle';
      gc.lineWidth = 1.8;
      gc.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      gc.fillStyle = 'rgba(38, 45, 74, 0.88)';
      for (let r = 0; r < game.rows; r++) {
        for (let c = 0; c < game.cols; c++) {
          const cid = game.target[r * game.cols + c];
          const num = game.zenNumByColor[cid];
          if (num > 0) {
            const tx = (c + 0.5) * cs;
            const ty = (r + 0.53) * cs;
            gc.strokeText(String(num), tx, ty);
            gc.fillText(String(num), tx, ty);
          }
        }
      }
    }

    boardLayerCache = document.createElement('canvas');
    boardLayerCache.width = pxW;
    boardLayerCache.height = pxH;

    trayLayerCache = document.createElement('canvas');
    trayLayerCache.width = Math.max(1, Math.round(layout.trayW * dpr));
    trayLayerCache.height = Math.max(1, Math.round(layout.trayH * dpr));

    const palLen = activePalette.length;
    wrongSprites = new Array(palLen);
    lockedSprites = new Array(palLen);
    traySprites = new Array(palLen);
    const wPx = Math.max(12, Math.round(cs * 0.86 * spriteScale));
    const lPx = Math.max(12, Math.round(cs * 0.96 * spriteScale));
    const tPx = Math.max(12, Math.round(layout.slotSize * 0.88 * dpr));

    for (let i = 0; i < palLen; i++) {
      const hex = colorHex(i);
      wrongSprites[i] = makeTileSprite(hex, wPx, 'wrong');
      lockedSprites[i] = makeTileSprite(hex, lPx, 'locked');
      traySprites[i] = makeTileSprite(hex, tPx, 'tray');
    }
    boardDirty = true;
    trayDirty = true;
  }

  function refreshBoardLayer(): void {
    if (!boardLayerCache || !bgCache || !grayBgCache) return;
    boardDirty = false;
    const dpr = layout.dpr;
    const cs = layout.cellSize;
    const g = boardLayerCache.getContext('2d', { alpha: false })!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);

    const wSz = cs * 0.86;
    const wOff = cs * 0.07;
    const lSz = cs * 0.96;
    const lOff = cs * 0.02;
    const ins = cs * 0.2;

    if (game.mode === 'zen') {
      g.drawImage(grayBgCache, 0, 0, layout.gridW, layout.gridH);
      const act = game.activeZenColor;
      const actNum = game.zenNumByColor[act];
      const fSz = Math.max(9.5, Math.min(16, cs * 0.56));
      if (cs >= 12.5) {
        g.font = `900 ${fSz.toFixed(1)}px system-ui, -apple-system, sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
      }

      for (let i = 0; i < game.total; i++) {
        const r = (i / game.cols) | 0;
        const c = i - r * game.cols;
        const x = c * cs;
        const y = r * cs;
        if (game.locked[i]) {
          g.drawImage(lockedSprites[game.bead[i]] || lockedSprites[0], x + lOff, y + lOff, lSz, lSz);
        } else if (game.target[i] === act) {
          g.fillStyle = 'rgba(72, 149, 239, 0.24)';
          g.fillRect(x + 0.6, y + 0.6, Math.max(1, cs - 1.2), Math.max(1, cs - 1.2));
          g.strokeStyle = 'rgba(56, 132, 232, 0.74)';
          g.lineWidth = cs >= 12 ? 1.25 : 0.8;
          g.strokeRect(x + 1, y + 1, Math.max(1, cs - 2), Math.max(1, cs - 2));
          if (cs >= 12.5 && actNum > 0) {
            g.fillStyle = '#1e3a8a';
            g.fillText(String(actNum), (c + 0.5) * cs, (r + 0.53) * cs);
          }
        }
      }
      return;
    }

    g.drawImage(bgCache, 0, 0, layout.gridW, layout.gridH);

    for (let i = 0; i < game.total; i++) {
      if (game.selMask[i]) continue;
      const bCode = game.bead[i];
      const r = (i / game.cols) | 0;
      const c = i - r * game.cols;
      const x = c * cs;
      const y = r * cs;

      if (bCode === EMPTY) {
        g.fillStyle = 'rgba(66, 62, 108, 0.12)';
        if (cs >= 12) {
          rrPath(g, x + ins, y + ins, cs - ins * 2, cs - ins * 2, Math.max(2.5, cs * 0.16));
          g.fill();
        } else {
          g.fillRect(x + ins, y + ins, cs - ins * 2, cs - ins * 2);
        }
      } else if (game.locked[i]) {
        g.drawImage(lockedSprites[bCode] || lockedSprites[0], x + lOff, y + lOff, lSz, lSz);
      } else {
        g.drawImage(wrongSprites[bCode] || wrongSprites[0], x + wOff, y + wOff, wSz, wSz);
        if (
          game.mode === 'rapida-cor' &&
          game.waveOrder.length > 0 &&
          bCode === game.waveOrder[game.waveStep]
        ) {
          g.strokeStyle = 'rgba(255, 255, 255, 0.94)';
          g.lineWidth = 1.65;
          rrPath(g, x + wOff, y + wOff, wSz, wSz, Math.max(2.5, wSz * 0.24));
          g.stroke();
        }
      }
    }
  }

  function refreshTrayLayer(): void {
    if (!trayLayerCache) return;
    trayDirty = false;
    const dpr = layout.dpr;
    const g = trayLayerCache.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, layout.trayW, layout.trayH);

    const tbg = g.createLinearGradient(0, 0, 0, layout.trayH);
    tbg.addColorStop(0, 'rgba(255, 254, 251, 0.92)');
    tbg.addColorStop(1, 'rgba(255, 246, 239, 0.90)');
    g.fillStyle = tbg;
    rrPath(g, 0, 0, layout.trayW, layout.trayH, 20);
    g.fill();

    const ss = layout.slotSize;
    const sg = layout.slotGap;
    const sr = Math.max(3.5, Math.min(8, ss * 0.28));
    const ox = layout.slotOriginX - layout.trayX;
    const oy = layout.slotOriginY - layout.trayY;
    const tSz = ss * 0.88;
    const tOff = ss * 0.06;
    const selTray = game.selection && game.selection.source === 'tray' ? game.selection : null;

    for (let i = 0; i < game.trayCap; i++) {
      const r = (i / game.trayCols) | 0;
      const c = i - r * game.trayCols;
      const sx = ox + c * (ss + sg);
      const sy = oy + r * (ss + sg);

      g.fillStyle = 'rgba(227, 221, 240, 0.72)';
      rrPath(g, sx, sy, ss, ss, sr);
      g.fill();
      g.strokeStyle = 'rgba(255, 255, 255, 0.52)';
      g.lineWidth = 0.8;
      rrPath(g, sx + 0.4, sy + 0.4, ss - 0.8, ss - 0.8, sr);
      g.stroke();

      if (i < game.tray.length) {
        if (selTray && game.tray[i] === selTray.color) continue;
        g.drawImage(traySprites[game.tray[i]], sx + tOff, sy + tOff, tSz, tSz);
      }
    }
  }

  // =========================================================================
  // CAMERA & COORDINATES
  // =========================================================================
  function clampCamera(): void {
    game.zoom = Math.max(0.95, Math.min(getMaxZoom(), game.zoom));
    if (Math.abs(game.zoom - 1) < 0.02) {
      game.zoom = 1;
      game.panX = 0;
      game.panY = 0;
    } else {
      const padX = Math.min(180, layout.gridW * 0.45);
      const padY = Math.min(220, layout.gridH * 0.45);
      const scaledW = layout.gridW * game.zoom;
      const scaledH = layout.gridH * game.zoom;
      game.panX = Math.max(-scaledW + padX, Math.min(layout.w - layout.gridX - padX, game.panX));
      game.panY = Math.max(-scaledH + padY, Math.min(layout.h - layout.gridY - padY, game.panY));
    }
    if (Math.abs(game.zoom - 1) > 0.02) {
      btnZoomReset.classList.add('active');
      btnZoomReset.textContent = game.zoom.toFixed(1) + '×';
    } else {
      btnZoomReset.classList.remove('active');
    }
  }

  function zoomAtScreenPoint(newZoom: number, sx: number, sy: number): void {
    const oldZoom = game.zoom;
    const clamped = Math.max(0.95, Math.min(getMaxZoom(), newZoom));
    if (Math.abs(clamped - oldZoom) < 0.001) return;

    const worldX = (sx - layout.gridX - game.panX) / oldZoom;
    const worldY = (sy - layout.gridY - game.panY) / oldZoom;
    game.zoom = clamped;
    game.panX = sx - layout.gridX - worldX * clamped;
    game.panY = sy - layout.gridY - worldY * clamped;
    clampCamera();
    render();
  }

  function cellCenterScreen(idx: number): { x: number; y: number } {
    const r = (idx / game.cols) | 0;
    const c = idx - r * game.cols;
    return {
      x: layout.gridX + game.panX + (c + 0.5) * layout.cellSize * game.zoom,
      y: layout.gridY + game.panY + (r + 0.5) * layout.cellSize * game.zoom
    };
  }

  function traySlotCenter(slotIdx: number): { x: number; y: number } {
    const r = (slotIdx / game.trayCols) | 0;
    const c = slotIdx - r * game.trayCols;
    return {
      x: layout.slotOriginX + c * (layout.slotSize + layout.slotGap) + layout.slotSize * 0.5,
      y: layout.slotOriginY + r * (layout.slotSize + layout.slotGap) + layout.slotSize * 0.5
    };
  }

  // =========================================================================
  // ON-DEMAND ANIMATION LOOP & DOPAMINE EFFECTS
  // =========================================================================
  let rafId: number | null = null;
  let lastTs = 0;

  function isTimedMode(): boolean {
    return (
      !hubOpen &&
      game.status === 'playing' &&
      (game.mode === 'rapida-sprint' || game.mode === 'rapida-60s' || game.mode === 'rapida-cor')
    );
  }

  function needsAnimation(): boolean {
    return (
      isTimedMode() ||
      game.intro !== null ||
      game.finale !== null ||
      game.selection !== null ||
      game.flying.length > 0 ||
      game.particles.length > 0 ||
      game.popups.length > 0 ||
      game.bounces.size > 0 ||
      game.settling.size > 0 ||
      game.celebrations.length > 0 ||
      game.rings.length > 0 ||
      game.boardPulse > 0.001 ||
      game.wrongFlash !== null ||
      game.trayShake > 0
    );
  }

  function requestRender(): void {
    if (rafId !== null) return;
    lastTs = 0;
    rafId = requestAnimationFrame(step);
  }

  function spawnSparks(x: number, y: number, hex: string, count: number, festive: boolean): void {
    const cap = festive ? 220 : 85;
    if (game.particles.length > cap) return;
    const festiveColors = ['#ffffff', '#ffd046', hex, '#ff9ebb', '#6ec3ff', '#47cf95'];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = festive ? 60 + Math.random() * 145 : 36 + Math.random() * 78;
      const life = festive ? 0.55 + Math.random() * 0.42 : 0.32 + Math.random() * 0.18;
      game.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - (festive ? 58 : 22),
        r: festive ? 3.0 + Math.random() * 3.4 : 2 + Math.random() * 2.2,
        color: festive ? festiveColors[i % festiveColors.length] : (i & 1) === 0 ? '#ffffff' : hex,
        life,
        maxLife: life,
        diamond: festive && i % 2 === 0
      });
    }
  }

  function checkZoneAndColorCompletion(dstIdx: number, color: number): void {
    const r0 = (dstIdx / game.cols) | 0;
    const c0 = dstIdx - r0 * game.cols;

    const zone = getTargetZone8(game, dstIdx, color);
    if (zone.allLocked && zone.cells.length >= 2 && !game.completedZones.has(zone.zoneKey)) {
      game.completedZones.add(zone.zoneKey);
      const delays = new Float32Array(zone.cells.length);
      let sumX = 0;
      let sumY = 0;
      for (let i = 0; i < zone.cells.length; i++) {
        const idx = zone.cells[i];
        const r = (idx / game.cols) | 0;
        const c = idx - r * game.cols;
        delays[i] = Math.min(0.28, Math.hypot(r - r0, c - c0) * 0.032);
        const pt = cellCenterScreen(idx);
        sumX += pt.x;
        sumY += pt.y;
      }
      const cx = sumX / zone.cells.length;
      const cy = sumY / zone.cells.length;
      game.celebrations.push({
        cells: zone.cells,
        delays,
        color,
        t: 0,
        dur: 0.72,
        isFullColor: false
      });
      game.rings.push({
        x: cx,
        y: cy,
        r: layout.cellSize * 0.6,
        maxR: Math.min(110, layout.cellSize * 3.8),
        color: '#ffd046',
        t: 0,
        dur: 0.56,
        lw: 3.2
      });
      game.boardPulse = Math.max(game.boardPulse, 0.24);
      spawnSparks(cx, cy, colorHex(color), Math.min(20, 7 + zone.cells.length), true);
      game.popups.push({
        x: cx,
        y: cy - 8,
        text: '✦ Zona completa!',
        color: '#c47b0c',
        life: 1.08,
        maxLife: 1.08
      });
      AudioFX.playZoneComplete();
      Bridge.hapticTap('medium');
    }

    if (!game.completedColors.has(color)) {
      const allOfColor: number[] = [];
      let fullDone = true;
      for (let i = 0; i < game.total; i++) {
        if (game.target[i] === color) {
          if (!game.locked[i]) {
            fullDone = false;
            break;
          }
          allOfColor.push(i);
        }
      }
      if (fullDone && allOfColor.length > 0) {
        game.completedColors.add(color);
        const delays = new Float32Array(allOfColor.length);
        for (let i = 0; i < allOfColor.length; i++) {
          const idx = allOfColor[i];
          const r = (idx / game.cols) | 0;
          const c = idx - r * game.cols;
          delays[i] = Math.min(0.42, Math.hypot(r - r0, c - c0) * 0.025);
        }
        game.celebrations.push({
          cells: allOfColor,
          delays,
          color,
          t: 0,
          dur: 0.96,
          isFullColor: true
        });
        const pt = cellCenterScreen(dstIdx);
        game.rings.push({
          x: pt.x,
          y: pt.y,
          r: layout.cellSize * 0.8,
          maxR: Math.min(210, layout.gridSize * 0.45),
          color: '#34d399',
          t: 0,
          dur: 0.72,
          lw: 4
        });
        game.rings.push({
          x: layout.gridX + layout.gridSize * 0.5,
          y: layout.gridY + layout.gridSize * 0.45,
          r: 16,
          maxR: layout.gridSize * 0.42,
          color: '#ffd046',
          t: 0,
          dur: 0.78,
          lw: 3
        });
        game.boardPulse = Math.max(game.boardPulse, 0.42);
        spawnSparks(pt.x, pt.y, colorHex(color), 24, true);
        spawnSparks(
          layout.gridX + layout.gridW * 0.5,
          layout.gridY + layout.gridH * 0.35,
          colorHex(color),
          18,
          true
        );
        game.popups.push({
          x: layout.gridX + layout.gridSize * 0.5,
          y: layout.gridY + layout.gridSize * 0.24,
          text: '★ Cor Completa!',
          color: '#1b8a5a',
          life: 1.4,
          maxLife: 1.4
        });
        AudioFX.playColorComplete();
        Bridge.hapticTap('success');
      }
    }
  }

  /**
   * Launches the signature "Boom de Dopamina" 100% Victory Sequence:
   * - Resets zoom smoothly to 1x so the entire finished mosaic shines fullscreen
   * - Hides floating tray to unveil the full canvas
   * - Sweeps a radial golden-pearl shimmer wave from center across all tiles
   * - Bursts layered festive diamond sparks + concentric halo rings + harmonic symphony
   * - Opens the Win Showcase Card with a high-DPI gem preview after 1.18s
   */
  function launchGrandFinaleSequence(): void {
    game.status = 'finale';
    game.selection = null;
    game.zoom = 1;
    game.panX = 0;
    game.panY = 0;
    game.trayOpen = false;
    trayAnchor.style.height = '0px';
    clampCamera();

    AudioFX.playGrandWin();
    Bridge.hapticTap('finale');
    showToast('✦ Mosaico 100% Restaurado! ✦', 2000);

    const midR = (game.rows - 1) * 0.5;
    const midC = (game.cols - 1) * 0.5;
    const maxDist = Math.hypot(midR, midC) || 1;
    const allCells: number[] = [];
    const delays = new Float32Array(game.total);
    for (let i = 0; i < game.total; i++) {
      allCells.push(i);
      const r = (i / game.cols) | 0;
      const c = i - r * game.cols;
      delays[i] = (Math.hypot(r - midR, c - midC) / maxDist) * 0.52;
    }

    game.celebrations.push({
      cells: allCells,
      delays,
      color: 0,
      t: 0,
      dur: 0.78,
      isFullColor: true,
      isGrandFinale: true
    });

    const cx = layout.gridX + layout.gridSize * 0.5;
    const cy = layout.gridY + layout.gridSize * 0.5;
    game.boardPulse = 0.68;

    game.rings.push({
      x: cx,
      y: cy,
      r: 14,
      maxR: layout.gridSize * 0.62,
      color: '#ffd046',
      t: 0,
      dur: 0.88,
      lw: 5
    });
    game.rings.push({
      x: cx,
      y: cy,
      r: 28,
      maxR: layout.gridSize * 0.52,
      color: '#47cf95',
      t: 0,
      dur: 0.96,
      lw: 3.6
    });

    spawnSparks(cx, cy, '#ffd046', 44, true);
    game.popups.push({
      x: cx,
      y: layout.gridY + layout.gridSize * 0.22,
      text: '✦ OBRA COMPLETA! ✦',
      color: '#b66b0c',
      life: 1.35,
      maxLife: 1.35
    });

    game.finale = {
      t: 0,
      dur: 1.18,
      chordStage: 0,
      modalShown: false
    };
    requestRender();
  }

  function presentWinModal(): void {
    game.status = 'win';
    const lvl = game.activeCatalog[game.levelIdx];
    drawArtThumb(winPreviewCanvas, lvl, 280, true);

    if (game.mode === 'rapida-sprint' || game.mode === 'rapida-cor') {
      const secs = Math.max(1, Math.round(game.elapsedSec));
      const medal = secs <= 35 ? '🥇 Ouro' : secs <= 55 ? '🥈 Prata' : '🥉 Bronze';
      const rKey = `${game.mode}:${game.levelIdx}`;
      winKicker.textContent = game.mode === 'rapida-cor' ? '🌊 Relâmpago Concluído' : '⚡ Sprint Concluído';
      winHeading.textContent = lvl.name;
      winStat1Label.textContent = 'Tempo';
      winStat2Label.textContent = 'Medalha';
      document.getElementById('win-moves')!.textContent = formatSec(secs);
      document.getElementById('win-peak')!.textContent = medal;
      document.getElementById('win-subtitle')!.textContent = `Recorde pessoal: ${formatSec(
        saveState.bestSprint[rKey] || secs
      )}`;
      document.getElementById('btn-next-level')!.textContent =
        game.mode === 'rapida-cor' ? 'Próximo Relâmpago' : 'Próximo Sprint';
    } else if (game.mode === 'zen') {
      winKicker.textContent = game.isDailySession ? '🌿 Pintura Zen do Dia' : '🌿 Harmonia Zen';
      winHeading.textContent = lvl.name;
      winStat1Label.textContent = 'Pedrinhas';
      winStat2Label.textContent = 'Estado';
      document.getElementById('win-moves')!.textContent = String(game.total);
      document.getElementById('win-peak')!.textContent = '100% Zen';
      document.getElementById('win-subtitle')!.textContent = 'Pintada com serenidade e perfeição.';
      document.getElementById('btn-next-level')!.textContent = 'Próxima Arte Zen';
    } else {
      winKicker.textContent = game.isDailySession ? '☀️ Destaque Diário Concluído' : '✦ Paisagem Restaurada';
      winHeading.textContent = lvl.name;
      winStat1Label.textContent = 'Jogadas';
      winStat2Label.textContent = 'Pico Bandeja';
      document.getElementById('win-moves')!.textContent = String(game.moves);
      document.getElementById('win-peak')!.textContent = `${game.peakTray}/${game.trayCap}`;
      document.getElementById('win-subtitle')!.textContent = 'Todas as pastilhas encaixadas com perfeição.';
      document.getElementById('btn-next-level')!.textContent =
        game.levelIdx < game.activeCatalog.length - 1 ? 'Próxima Paisagem' : 'Voltar ao Nível 1';
    }

    ovWin.classList.add('visible');
  }

  function step(ts: number): void {
    rafId = null;
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    game.clock += dt;

    if (game.intro) {
      const intro = game.intro;
      intro.t += dt;
      if (!intro.soundPlayed && intro.t >= 0.72) {
        intro.soundPlayed = true;
        AudioFX.playTornado();
      }
      if (!intro.flingHint && intro.t >= 1.48) {
        intro.flingHint = true;
        game.boardPulse = Math.max(game.boardPulse, 0.22);
      }
      if (intro.t >= 0.75 && intro.t <= 2.15 && Math.random() < 0.68) {
        const intensity = Math.min(1, (intro.t - 0.72) / 1.15);
        const ang = Math.random() * Math.PI * 2;
        const rad = layout.gridSize * (0.04 + intensity * 0.26) * Math.random();
        const sx = layout.gridX + game.panX + (layout.gridSize * 0.5 + Math.cos(ang) * rad) * game.zoom;
        const sy =
          layout.gridY + game.panY + (layout.gridSize * 0.5 + Math.sin(ang) * rad * 0.75) * game.zoom;
        spawnSparks(sx, sy, '#ffffff', 1, true);
      }
      if (intro.t >= intro.dur) {
        game.intro = null;
        game.status = 'playing';
        boardDirty = true;
        game.boardPulse = 0.3;
        AudioFX.playLift(5);
        updateHUD();
      }
    }

    if (game.finale) {
      game.finale.t += dt;
      if (game.finale.chordStage === 0 && game.finale.t >= 0.38) {
        game.finale.chordStage = 1;
        const gx = layout.gridX;
        const gy = layout.gridY;
        const gs = layout.gridSize;
        spawnSparks(gx + gs * 0.22, gy + gs * 0.28, '#6ec3ff', 22, true);
        spawnSparks(gx + gs * 0.78, gy + gs * 0.28, '#ff9ebb', 22, true);
        spawnSparks(gx + gs * 0.5, gy + gs * 0.72, '#47cf95', 22, true);
      }
      if (!game.finale.modalShown && game.finale.t >= game.finale.dur) {
        game.finale.modalShown = true;
        game.finale = null;
        presentWinModal();
      }
    }

    if (isTimedMode()) {
      if (game.mode === 'rapida-60s') {
        game.timeLeft = Math.max(0, game.timeLeft - dt);
        updateTimerUI();
        if (game.timeLeft <= 0) finishRush60s();
      } else {
        game.elapsedSec += dt;
        updateTimerUI();
      }
    }

    if (game.trayShake > 0) game.trayShake = Math.max(0, game.trayShake - dt);
    if (game.boardPulse > 0) game.boardPulse = Math.max(0, game.boardPulse - dt * 2.1);
    if (game.comboTimer > 0) {
      game.comboTimer -= dt;
      if (game.comboTimer <= 0) game.combo = 0;
    }
    if (game.wrongFlash) {
      game.wrongFlash.t += dt;
      if (game.wrongFlash.t >= game.wrongFlash.dur) game.wrongFlash = null;
    }
    for (const [k, s] of game.settling.entries()) {
      s.t += dt;
      if (s.t >= s.dur) {
        game.settling.delete(k);
        boardDirty = true;
      }
    }
    for (const [k, b] of game.bounces.entries()) {
      b.t += dt;
      if (b.t >= b.dur) {
        game.bounces.delete(k);
        if (k < 10000) boardDirty = true;
        else trayDirty = true;
      }
    }
    for (let i = game.flying.length - 1; i >= 0; i--) {
      const fl = game.flying[i];
      if (fl.delay > 0) {
        fl.delay -= dt;
        continue;
      }
      fl.t += dt;
      if (fl.t >= fl.dur) {
        if (fl.dstType === 0) {
          game.bead[fl.dstIdx] = fl.color;
          game.locked[fl.dstIdx] = 1;
          game.reservedMask[fl.dstIdx] = 0;
          game.bounces.set(fl.dstIdx, { t: 0, dur: 0.24 });
          boardDirty = true;
          game.combo = Math.min(20, game.combo + 1);
          game.comboTimer = 2.4;
          AudioFX.playSnapNote(fl.snapNoteIdx, game.combo);
          Bridge.hapticTap('light');
          const pt = cellCenterScreen(fl.dstIdx);
          if (game.rings.length < 18) {
            game.rings.push({
              x: pt.x,
              y: pt.y,
              r: layout.cellSize * 0.28,
              maxR: layout.cellSize * (game.combo >= 6 ? 1.9 : 1.45),
              color: game.combo >= 6 ? '#ffd046' : colorHex(fl.color),
              t: 0,
              dur: 0.34,
              lw: game.combo >= 6 ? 2.4 : 1.8
            });
          }
          spawnSparks(pt.x, pt.y, colorHex(fl.color), game.combo >= 5 ? 7 : 5, game.combo >= 8);
          checkZoneAndColorCompletion(fl.dstIdx, fl.color);
          if (game.mode === 'rapida-cor') checkWaveAdvance();
        } else {
          game.tray.push(fl.color);
          game.tray.sort((a, b) => a - b);
          if (game.tray.length > game.peakTray) game.peakTray = game.tray.length;
          game.bounces.set(10000 + Math.min(game.tray.length - 1, game.trayCap - 1), {
            t: 0,
            dur: 0.2
          });
          trayDirty = true;
          AudioFX.playPark();
        }
        game.flying.splice(i, 1);
        updateHUD();
        checkWin();
      }
    }
    if (game.flying.length === 0 && game.status === 'playing' && game.moves > 0) {
      persistInProgress();
    }
    for (let i = game.particles.length - 1; i >= 0; i--) {
      const p = game.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        game.particles.splice(i, 1);
        continue;
      }
      p.vy += 220 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    for (let i = game.celebrations.length - 1; i >= 0; i--) {
      const cel = game.celebrations[i];
      cel.t += dt;
      let maxD = 0;
      for (let j = 0; j < cel.delays.length; j++) if (cel.delays[j] > maxD) maxD = cel.delays[j];
      if (cel.t >= cel.dur + maxD) game.celebrations.splice(i, 1);
    }
    for (let i = game.rings.length - 1; i >= 0; i--) {
      const rg = game.rings[i];
      rg.t += dt;
      if (rg.t >= rg.dur) game.rings.splice(i, 1);
    }
    for (let i = game.popups.length - 1; i >= 0; i--) {
      const pop = game.popups[i];
      pop.life -= dt;
      if (pop.life <= 0) {
        game.popups.splice(i, 1);
        continue;
      }
      pop.y -= 26 * dt;
    }

    render();
    if (needsAnimation()) rafId = requestAnimationFrame(step);
  }

  // =========================================================================
  // CORE GAMEPLAY ACTIONS
  // =========================================================================
  function createTornadoIntro(): TornadoIntroState {
    const n = game.total;
    const liftAt = new Float32Array(n);
    const flingAng = new Float32Array(n);
    const flingDist = new Float32Array(n);
    const orbitR = new Float32Array(n);
    const spin = new Float32Array(n);
    const landDelay = new Float32Array(n);
    const { cols, rows } = game;
    const midR = (rows - 1) * 0.5;
    const midC = (cols - 1) * 0.5;
    const maxDist = Math.hypot(midR, midC) || 1;

    for (let i = 0; i < n; i++) {
      const r = (i / cols) | 0;
      const c = i - r * cols;
      const dr = r - midR;
      const dc = c - midC;
      const normDist = Math.hypot(dr, dc) / maxDist;
      liftAt[i] = 0.74 + normDist * 0.62 + Math.random() * 0.08;
      flingAng[i] = Math.atan2(dr, dc) + (Math.random() - 0.5) * 1.15;
      flingDist[i] = 0.42 + Math.random() * 0.36;
      orbitR[i] = 0.06 + normDist * 0.24;
      spin[i] = 8.5 + (1 - normDist) * 7.5 + Math.random() * 2.5;
      landDelay[i] = normDist * 0.18 + Math.random() * 0.1;
    }
    return {
      t: 0,
      dur: 2.95,
      soundPlayed: false,
      flingHint: false,
      liftAt,
      flingAng,
      flingDist,
      orbitR,
      spin,
      landDelay
    };
  }

  function formatSec(sec: number): string {
    const s = Math.max(0, Math.ceil(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
  }

  function updateTimerUI(): void {
    if (game.mode === 'rapida-60s') {
      uiTimer.textContent = formatSec(game.timeLeft);
      uiTimer.classList.add('active');
      uiTimer.classList.toggle('urgent', game.timeLeft <= 10);
    } else if (game.mode === 'rapida-sprint' || game.mode === 'rapida-cor') {
      uiTimer.textContent = formatSec(game.elapsedSec);
      uiTimer.classList.add('active');
      uiTimer.classList.remove('urgent');
    } else {
      uiTimer.classList.remove('active', 'urgent');
    }
  }

  function renderZenBar(): void {
    if (game.mode !== 'zen') {
      zenBar.classList.remove('active');
      return;
    }
    zenBar.classList.add('active');
    zenBar.innerHTML = '';

    game.zenColors.forEach((cid, i) => {
      let tot = 0;
      let done = 0;
      for (let k = 0; k < game.total; k++) {
        if (game.target[k] === cid) {
          tot++;
          if (game.locked[k]) done++;
        }
      }
      const isDone = tot > 0 && done >= tot;
      const pct = tot > 0 ? Math.round((done / tot) * 100) : 100;
      const hex = colorHex(cid);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className =
        'zen-chip' + (cid === game.activeZenColor ? ' active' : '') + (isDone ? ' done' : '');
      btn.style.setProperty('--ring-color', hex);
      btn.style.setProperty('--prog', pct + '%');
      btn.setAttribute('aria-label', `Cor ${i + 1}${isDone ? ' completa' : ''}`);

      const inner = document.createElement('span');
      inner.className = 'zen-chip-inner';
      inner.style.background = hex;
      inner.style.color = isLightHex(hex) ? '#2c2f48' : '#ffffff';
      inner.textContent = isDone ? '✓' : String(i + 1);
      btn.appendChild(inner);

      btn.addEventListener('click', () => {
        AudioFX.unlock();
        if (isDone || game.status !== 'playing') return;
        game.activeZenColor = cid;
        boardDirty = true;
        renderZenBar();
        render();
        AudioFX.playLift(1);
        Bridge.hapticTap('light');
      });
      zenBar.appendChild(btn);
    });
  }

  function paintZenCell(cellIdx: number): boolean {
    if (game.mode !== 'zen' || game.status !== 'playing') return false;
    if (cellIdx < 0 || cellIdx >= game.total) return false;
    if (game.locked[cellIdx]) return false;
    const act = game.activeZenColor;
    if (game.target[cellIdx] !== act) return false;

    game.bead[cellIdx] = act;
    game.locked[cellIdx] = 1;
    game.bounces.set(cellIdx, { t: 0, dur: 0.22 });
    game.moves++;
    game.combo = Math.min(20, game.combo + 1);
    game.comboTimer = 2.0;
    boardDirty = true;

    AudioFX.playSnapNote(game.snapStreak++, game.combo);
    Bridge.hapticTap('light');
    const pt = cellCenterScreen(cellIdx);
    if (game.rings.length < 16) {
      game.rings.push({
        x: pt.x,
        y: pt.y,
        r: layout.cellSize * 0.26,
        maxR: layout.cellSize * 1.4,
        color: colorHex(act),
        t: 0,
        dur: 0.3,
        lw: 1.9
      });
    }
    spawnSparks(pt.x, pt.y, colorHex(act), 4, false);
    checkZoneAndColorCompletion(cellIdx, act);

    let rem = 0;
    for (let i = 0; i < game.total; i++) if (game.target[i] === act && !game.locked[i]) rem++;
    if (rem === 0) {
      const next = game.zenColors.find((cid) => {
        for (let i = 0; i < game.total; i++) if (game.target[i] === cid && !game.locked[i]) return true;
        return false;
      });
      if (next !== undefined) {
        game.activeZenColor = next;
        boardDirty = true;
      }
    }
    renderZenBar();
    updateHUD();
    persistInProgress();
    checkWin();
    requestRender();
    return true;
  }

  function updateWaveUI(): void {
    if (game.mode !== 'rapida-cor' || !game.waveOrder.length) {
      wavePill.classList.remove('active');
      return;
    }
    wavePill.classList.add('active');
    const cid = game.waveOrder[game.waveStep];
    let rem = 0;
    for (let i = 0; i < game.total; i++) if (game.target[i] === cid && !game.locked[i]) rem++;
    waveSwatch.style.background = colorHex(cid);
    waveLabel.textContent = `Onda ${game.waveStep + 1}/${game.waveOrder.length} • Faltam ${rem}`;
  }

  function triggerWaveCluster(cellIdx: number): void {
    if (game.mode !== 'rapida-cor' || game.status !== 'playing') return;
    const waveCol = game.waveOrder[game.waveStep];
    if (game.locked[cellIdx] || game.bead[cellIdx] !== waveCol) {
      game.wrongFlash = { cellIdx, t: 0, dur: 0.24 };
      AudioFX.playBlocked();
      Bridge.hapticTap('warning');
      requestRender();
      return;
    }
    const cluster = getAdjacentCluster(game, cellIdx, 0);
    if (!cluster.length) return;
    const targets: number[] = [];
    for (let i = 0; i < game.total; i++) {
      if (game.target[i] === waveCol && !game.locked[i] && !game.reservedMask[i]) targets.push(i);
    }
    const count = Math.min(cluster.length, targets.length);
    for (let i = 0; i < count; i++) {
      const srcIdx = cluster[i];
      const dstIdx = targets[i];
      const from = cellCenterScreen(srcIdx);
      const to = cellCenterScreen(dstIdx);
      if (srcIdx !== dstIdx && game.bead[dstIdx] !== EMPTY && !game.locked[dstIdx]) {
        const displaced = game.bead[dstIdx];
        game.bead[srcIdx] = displaced;
        game.bead[dstIdx] = EMPTY;
        if (displaced === game.target[srcIdx]) {
          game.locked[srcIdx] = 1;
          game.bounces.set(srcIdx, { t: 0, dur: 0.22 });
        }
      } else {
        game.bead[srcIdx] = EMPTY;
        if (srcIdx !== dstIdx) game.bead[dstIdx] = EMPTY;
      }
      game.reservedMask[dstIdx] = 1;
      game.flying.push({
        color: waveCol,
        x0: from.x,
        y0: from.y - 4,
        x1: to.x,
        y1: to.y,
        delay: Math.min(0.2, i * 0.022),
        t: 0,
        dur: 0.2,
        dstType: 0,
        dstIdx,
        snapNoteIdx: game.snapStreak + i
      });
    }
    game.moves++;
    game.snapStreak += count;
    boardDirty = true;
    AudioFX.playLift(count);
    updateHUD();
    requestRender();
  }

  function checkWaveAdvance(): void {
    if (game.mode !== 'rapida-cor' || !game.waveOrder.length) return;
    let advanced = false;
    while (game.waveStep < game.waveOrder.length) {
      const cid = game.waveOrder[game.waveStep];
      let hasRem = false;
      for (let i = 0; i < game.total; i++) {
        if (game.target[i] === cid && !game.locked[i]) {
          hasRem = true;
          break;
        }
      }
      if (hasRem) break;
      if (game.waveStep < game.waveOrder.length - 1) {
        game.waveStep++;
        advanced = true;
      } else {
        break;
      }
    }
    if (advanced) {
      boardDirty = true;
      const cx = layout.gridX + layout.gridSize * 0.5;
      const cy = layout.gridY + layout.gridSize * 0.28;
      game.popups.push({
        x: cx,
        y: cy,
        text: `⚡ Onda ${game.waveStep + 1}!`,
        color: '#d97706',
        life: 0.95,
        maxLife: 0.95
      });
    }
    updateWaveUI();
  }

  function finishRush60s(): void {
    if (game.status !== 'playing') return;
    game.status = 'win';
    game.selection = null;
    AudioFX.playGrandWin();
    Bridge.hapticTap('finale');
    if (game.rushScore > (saveState.best60s || 0)) {
      saveState.best60s = game.rushScore;
      Bridge.saveData(saveState);
    }
    Bridge.sendScore(game.rushScore);

    const lvl = game.activeCatalog[game.levelIdx];
    drawArtThumb(winPreviewCanvas, lvl, 280, true);
    winKicker.textContent = '⏱️ Corrida 60s Encerrada';
    winHeading.textContent = `${game.rushCount} Mosaico${game.rushCount === 1 ? '' : 's'}!`;
    winStat1Label.textContent = 'Concluídos';
    winStat2Label.textContent = 'Pontuação';
    document.getElementById('win-moves')!.textContent = String(game.rushCount);
    document.getElementById('win-peak')!.textContent = String(game.rushScore);
    document.getElementById('win-subtitle')!.textContent = `Recorde pessoal: ${saveState.best60s} pts`;
    document.getElementById('btn-next-level')!.textContent = 'Nova Corrida 60s';
    ovWin.classList.add('visible');
  }

  function loadLevel(
    idx: number,
    withTornado?: boolean,
    modeOverride?: PlayMode,
    isDaily = false,
    allowResume = true
  ): void {
    const mode: PlayMode = modeOverride || game.mode || 'classico';
    game.mode = mode;
    game.isDailySession = isDaily;
    const catalog =
      mode === 'zen'
        ? ZEN_LEVELS
        : mode === 'rapida-60s'
          ? QUICK_MICRO_LEVELS
          : mode === 'rapida-sprint' || mode === 'rapida-cor'
            ? QUICK_SPRINT_LEVELS
            : LEVELS;
    game.activeCatalog = catalog;
    const safeIdx = ((idx % catalog.length) + catalog.length) % catalog.length;
    const lvl = catalog[safeIdx];
    activePalette = getLevelPalette(lvl);
    game.levelIdx = safeIdx;
    game.rows = lvl.art.length;
    game.cols = lvl.art[0].length;
    game.total = game.rows * game.cols;
    game.trayCols = lvl.trayCols;
    game.trayRows = lvl.trayRows;
    game.trayCap = lvl.trayCols * lvl.trayRows;

    game.target = new Uint8Array(game.total);
    for (let r = 0; r < game.rows; r++) {
      for (let c = 0; c < game.cols; c++) {
        game.target[r * game.cols + c] = resolveCellColorId(lvl, lvl.art[r][c]);
      }
    }

    const seen = new Set<number>();
    const uColors: number[] = [];
    for (let i = 0; i < game.total; i++) {
      const cid = game.target[i];
      if (!seen.has(cid)) {
        seen.add(cid);
        uColors.push(cid);
      }
    }
    game.zenColors = uColors;
    game.zenNumByColor.fill(0);
    for (let i = 0; i < uColors.length; i++) {
      if (uColors[i] < game.zenNumByColor.length) game.zenNumByColor[uColors[i]] = i + 1;
    }
    // Always start Zen bar at color #1!
    game.activeZenColor = uColors[0] ?? 0;
    game.zenPainting = false;
    game.waveOrder = uColors.slice();
    game.waveStep = 0;

    game.locked = new Uint8Array(game.total);
    game.selMask = new Uint8Array(game.total);
    game.reservedMask = new Uint8Array(game.total);
    game.tray = [];
    game.moves = 0;
    game.peakTray = 0;

    let resumed = false;
    const savedEntry =
      allowResume && (mode === 'classico' || mode === 'zen') && saveState.inProgress
        ? saveState.inProgress[`${mode}:${lvl.id}`]
        : undefined;
    if (savedEntry) {
      const decBead = decodeUint8B64(savedEntry.beadB64, game.total);
      const decLocked = decodeUint8B64(savedEntry.lockedB64, game.total);
      if (decBead && decLocked) {
        game.bead = decBead;
        game.locked = decLocked;
        game.tray = savedEntry.tray.slice(0, game.trayCap);
        game.moves = savedEntry.moves;
        game.peakTray = savedEntry.peakTray;
        game.elapsedSec = savedEntry.elapsedSec;
        if (mode === 'zen' && typeof savedEntry.activeZenColor === 'number') {
          game.activeZenColor = savedEntry.activeZenColor;
        }
        resumed = true;
      }
    }

    if (!resumed) {
      if (mode === 'zen') {
        game.bead = new Uint8Array(game.total);
        game.bead.fill(EMPTY);
      } else {
        game.bead = createDerangement(game.target, game.rows, game.cols);
        for (let i = 0; i < game.total; i++) {
          game.locked[i] = game.bead[i] === game.target[i] ? 1 : 0;
        }
      }
      if (mode !== 'rapida-60s') game.elapsedSec = 0;
    }

    game.zoom = 1;
    game.panX = 0;
    game.panY = 0;
    game.selection = null;
    game.settling.clear();
    game.bounces.clear();
    game.wrongFlash = null;
    game.hoverCluster = [];
    game.hoverCell = -1;
    game.hoverTray = false;
    game.snapStreak = 0;
    game.flying = [];
    game.particles = [];
    game.popups = [];
    game.celebrations = [];
    game.completedZones.clear();
    game.completedColors.clear();
    game.rings = [];
    game.combo = 0;
    game.comboTimer = 0;
    game.boardPulse = 0;
    game.trayShake = 0;
    game.finale = null;

    const allowTornado = !resumed && Boolean(withTornado) && mode !== 'zen' && mode !== 'rapida-60s';
    if (allowTornado) {
      game.intro = createTornadoIntro();
      if (mode === 'rapida-sprint' || mode === 'rapida-cor') game.intro.dur = 1.95;
      game.status = 'intro';
    } else {
      game.intro = null;
      game.status = 'playing';
    }

    if (mode !== 'rapida-60s') game.elapsedSec = 0;
    const usesTray = mode === 'classico' || mode === 'rapida-sprint' || mode === 'rapida-60s';
    game.trayOpen = usesTray;
    btnTrayToggle.style.display = usesTray ? 'inline-flex' : 'none';

    ovWin.classList.remove('visible');
    const modeTag =
      mode === 'zen'
        ? 'Modo Zen'
        : mode === 'rapida-sprint'
          ? 'Sprint 8×8'
          : mode === 'rapida-60s'
            ? `Corrida 60s • #${game.rushCount + 1}`
            : mode === 'rapida-cor'
              ? 'Relâmpago por Cor'
              : `Nível ${safeIdx + 1}`;
    uiLevel.textContent = modeTag;
    uiName.textContent = `${lvl.name} (${game.cols}×${game.rows})`;
    if (resumed) {
      let ok = 0;
      for (let i = 0; i < game.total; i++) if (game.locked[i]) ok++;
      const pct = Math.max(1, Math.round((ok / Math.max(1, game.total)) * 100));
      showToast(`Continuando • ${pct}%`, 1600);
      game.boardPulse = 0.25;
    } else {
      showToast('');
    }

    if (mode === 'classico') {
      saveState.currentLevel = safeIdx;
      Bridge.saveData(saveState);
    }

    computeLayout();
    clampCamera();
    rebuildStaticCaches();
    renderZenBar();
    // Reset Zen scroll container to leftmost chip (#1)
    if (mode === 'zen') zenBar.scrollLeft = 0;
    updateWaveUI();
    updateTimerUI();
    updateHUD();
    render();
    if (game.intro || isTimedMode()) requestRender();
  }

  function clearSelection(silent = false): void {
    if (!game.selection) return;
    const sel = game.selection;
    if (sel.source === 'grid') {
      for (let i = 0; i < sel.items.length; i++) {
        game.selMask[sel.items[i]] = 0;
        game.settling.set(sel.items[i], { t: 0, dur: 0.16 });
      }
      boardDirty = true;
    } else {
      trayDirty = true;
    }
    game.selection = null;
    if (!silent) {
      AudioFX.playLower();
    }
    updateHUD();
    requestRender();
  }

  function selectGridCluster(cellIdx: number): void {
    const cluster = getAdjacentCluster(game, cellIdx, 0);
    if (!cluster.length) return;
    if (game.selection) clearSelection(true);

    const r0 = (cellIdx / game.cols) | 0;
    const c0 = cellIdx - r0 * game.cols;
    const delays = new Float32Array(cluster.length);
    for (let i = 0; i < cluster.length; i++) {
      const idx = cluster[i];
      game.selMask[idx] = 1;
      const r = (idx / game.cols) | 0;
      const c = idx - r * game.cols;
      delays[i] = Math.min(0.15, Math.hypot(r - r0, c - c0) * 0.022);
    }

    game.selection = {
      source: 'grid',
      color: game.bead[cellIdx],
      originIdx: cellIdx,
      items: cluster,
      delays,
      liftedAt: game.clock
    };
    game.hoverCluster = [];
    boardDirty = true;
    const liftPt = cellCenterScreen(cellIdx);
    spawnSparks(liftPt.x, liftPt.y, colorHex(game.bead[cellIdx]), 4, false);
    AudioFX.playLift(cluster.length);
    Bridge.hapticTap('light');
    updateHUD();
    requestRender();
  }

  function selectTrayColor(slotIdx: number): void {
    if (slotIdx < 0 || slotIdx >= game.tray.length) return;
    const color = game.tray[slotIdx];
    if (game.selection) clearSelection(true);
    const items: number[] = [];
    const delaysArr: number[] = [];
    for (let i = 0; i < game.tray.length; i++) {
      if (game.tray[i] === color) {
        items.push(i);
        delaysArr.push(Math.min(0.12, Math.abs(i - slotIdx) * 0.018));
      }
    }
    game.selection = {
      source: 'tray',
      color,
      items,
      delays: new Float32Array(delaysArr),
      liftedAt: game.clock
    };
    trayDirty = true;
    AudioFX.playLift(items.length);
    Bridge.hapticTap('light');
    updateHUD();
    requestRender();
  }

  function dispatchSelectionToEmptyCell(cellIdx: number): void {
    if (!game.selection || game.bead[cellIdx] !== EMPTY || game.reservedMask[cellIdx]) return;
    const sel = game.selection;
    if (game.target[cellIdx] !== sel.color) {
      game.wrongFlash = { cellIdx, t: 0, dur: 0.28 };
      AudioFX.playBlocked();
      Bridge.hapticTap('warning');
      showToast('Só encaixa na cor certa', 1300);
      requestRender();
      return;
    }

    const emptyCluster = sortClusterByOrigin(getAdjacentCluster(game, cellIdx, 1), cellIdx, game.cols);
    if (!emptyCluster.length) return;

    const sources =
      sel.source === 'grid'
        ? sortClusterByOrigin(sel.items, sel.originIdx ?? sel.items[0], game.cols)
        : sel.items.slice();

    const moveCount = Math.min(sources.length, emptyCluster.length);
    const movedMask = new Set<number>();
    const trayRemovals: number[] = [];

    for (let i = 0; i < moveCount; i++) {
      const srcId = sources[i];
      const dstIdx = emptyCluster[i];
      movedMask.add(srcId);
      game.reservedMask[dstIdx] = 1;
      const from = sel.source === 'grid' ? cellCenterScreen(srcId) : traySlotCenter(srcId);
      const to = cellCenterScreen(dstIdx);
      if (sel.source === 'grid') {
        game.bead[srcId] = EMPTY;
        game.selMask[srcId] = 0;
      } else {
        trayRemovals.push(srcId);
      }

      game.flying.push({
        color: sel.color,
        x0: from.x,
        y0: from.y - 5,
        x1: to.x,
        y1: to.y,
        delay: Math.min(0.24, i * 0.024),
        t: 0,
        dur: 0.22,
        dstType: 0,
        dstIdx,
        snapNoteIdx: game.snapStreak + i
      });
    }

    if (sel.source === 'tray') {
      trayRemovals.sort((a, b) => b - a);
      for (let i = 0; i < trayRemovals.length; i++) game.tray.splice(trayRemovals[i], 1);
      const remaining: number[] = [];
      for (let i = 0; i < game.tray.length; i++) if (game.tray[i] === sel.color) remaining.push(i);
      sel.items = remaining;
      sel.delays = new Float32Array(remaining.length);
      trayDirty = true;
    } else {
      const nextItems: number[] = [];
      for (let i = 0; i < sel.items.length; i++) {
        if (!movedMask.has(sel.items[i])) nextItems.push(sel.items[i]);
      }
      sel.items = nextItems;
      sel.delays = new Float32Array(nextItems.length);
      boardDirty = true;
    }

    if (
      sel.source === 'grid' &&
      sel.items.length > 0 &&
      (sel.originIdx === undefined || !sel.items.includes(sel.originIdx))
    ) {
      sel.originIdx = sel.items[0];
    }
    game.moves++;
    game.snapStreak += moveCount;
    if (moveCount >= 4) game.boardPulse = Math.max(game.boardPulse, 0.16);
    const popPt = cellCenterScreen(cellIdx);
    if (moveCount >= 2) {
      const label =
        moveCount >= 8 ? `+${moveCount} Incrível!` : moveCount >= 5 ? `+${moveCount} Ótimo!` : `+${moveCount}!`;
      game.popups.push({
        x: popPt.x,
        y: popPt.y - 10,
        text: label,
        color: moveCount >= 5 ? '#c47b0c' : '#059669',
        life: 0.85,
        maxLife: 0.85
      });
    } else if (game.combo >= 4 && game.combo % 2 === 0) {
      game.popups.push({
        x: popPt.x,
        y: popPt.y - 10,
        text: `×${game.combo} Fluxo!`,
        color: '#2563eb',
        life: 0.78,
        maxLife: 0.78
      });
    }
    if (sel.items.length === 0) {
      game.selection = null;
    }
    persistInProgress(true);
    updateHUD();
    requestRender();
  }

  function dispatchSelectionToTray(): void {
    if (!game.selection || game.selection.source !== 'grid') return;
    const sel = game.selection;
    let inFlight = 0;
    for (let i = 0; i < game.flying.length; i++) if (game.flying[i].dstType === 1) inFlight++;
    const free = game.trayCap - (game.tray.length + inFlight);
    if (free <= 0) {
      game.trayShake = 0.26;
      AudioFX.playBlocked();
      Bridge.hapticTap('warning');
      showToast('Bandeja cheia!', 1400);
      requestRender();
      return;
    }

    const ordered = sortClusterByOrigin(sel.items, sel.originIdx ?? sel.items[0], game.cols);
    const moveCount = Math.min(ordered.length, free);
    const movedMask = new Set<number>();
    for (let i = 0; i < moveCount; i++) {
      const srcIdx = ordered[i];
      movedMask.add(srcIdx);
      const from = cellCenterScreen(srcIdx);
      const dstSlot = Math.min(game.trayCap - 1, game.tray.length + inFlight + i);
      const to = traySlotCenter(dstSlot);
      game.bead[srcIdx] = EMPTY;
      game.selMask[srcIdx] = 0;
      game.flying.push({
        color: sel.color,
        x0: from.x,
        y0: from.y - 5,
        x1: to.x,
        y1: to.y,
        delay: Math.min(0.22, i * 0.02),
        t: 0,
        dur: 0.22,
        dstType: 1,
        dstIdx: dstSlot,
        snapNoteIdx: 0
      });
    }

    const nextItems: number[] = [];
    for (let i = 0; i < sel.items.length; i++) {
      if (!movedMask.has(sel.items[i])) nextItems.push(sel.items[i]);
    }
    sel.items = nextItems;
    sel.delays = new Float32Array(nextItems.length);
    if (sel.items.length > 0 && (sel.originIdx === undefined || !sel.items.includes(sel.originIdx))) {
      sel.originIdx = sel.items[0];
    }
    boardDirty = true;

    game.moves++;
    game.snapStreak = 0;
    if (sel.items.length === 0) {
      game.selection = null;
      if (moveCount === free) showToast('Bandeja cheia!', 1400);
    } else {
      game.trayShake = 0.2;
      showToast('Bandeja cheia!', 1400);
    }
    persistInProgress(true);
    updateHUD();
    requestRender();
  }

  function updateHUD(): void {
    let ok = 0;
    for (let i = 0; i < game.total; i++) if (game.locked[i]) ok++;
    const pct = Math.round((ok / Math.max(1, game.total)) * 100);
    uiPct.textContent = pct + '%';
    uiBar.style.width = pct + '%';

    let inFlight = 0;
    for (let i = 0; i < game.flying.length; i++) if (game.flying[i].dstType === 1) inFlight++;
    const used = Math.min(game.trayCap, game.tray.length + inFlight);
    uiTray.textContent = `${used} / ${game.trayCap}`;
    uiTrayArrow.textContent = game.trayOpen ? '▾' : '▴';
    btnTrayToggle.classList.toggle('warn', game.trayCap - used <= 6);

    if (game.selection && game.selection.items.length > 0) {
      uiHeld.classList.add('active');
      uiHeldSwatch.style.background = colorHex(game.selection.color);
      uiHeldCount.textContent = `${game.selection.items.length} flutuando ✕`;
    } else {
      uiHeld.classList.remove('active');
    }
  }

  function completionKeyForMode(mode: PlayMode, idx: number): string {
    if (mode === 'zen') return `zen:${idx}`;
    if (mode === 'rapida-sprint') return `rapida-sprint:${idx}`;
    if (mode === 'rapida-cor') return `rapida-cor:${idx}`;
    return `classico:${idx}`;
  }

  function markModeCompleted(mode: PlayMode, idx: number): void {
    const key = completionKeyForMode(mode, idx);
    if (!saveState.completedKeys.includes(key)) saveState.completedKeys.push(key);
    if (mode === 'classico' && !saveState.completed.includes(idx)) saveState.completed.push(idx);
    clearInProgress(mode, game.activeCatalog[idx]);

    // Track real Daily Challenge completion if today's spotlight level was finished!
    const cat = mode === 'zen' ? ZEN_LEVELS : mode === 'classico' ? LEVELS : null;
    if (cat) {
      const daily = getDailyChallengeInfo(cat.length);
      if (game.isDailySession || idx === daily.levelIdx) {
        if (!saveState.dailyHistory.includes(daily.isoDate)) {
          saveState.dailyHistory.push(daily.isoDate);
        }
      }
    }
  }

  function checkWin(): void {
    if (game.status !== 'playing') return;
    if (game.flying.length > 0) return;
    for (let i = 0; i < game.total; i++) if (!game.locked[i]) return;

    if (game.mode === 'rapida-60s') {
      game.rushCount++;
      game.rushScore += 100 * game.rushCount;
      game.timeLeft = Math.min(99, game.timeLeft + 15);
      AudioFX.playColorComplete();
      Bridge.hapticTap('success');
      const cx = layout.gridX + layout.gridSize * 0.5;
      const cy = layout.gridY + layout.gridSize * 0.35;
      spawnSparks(cx, cy, '#ffd046', 26, true);
      game.popups.push({
        x: cx,
        y: cy,
        text: `+15s • ×${game.rushCount}!`,
        color: '#059669',
        life: 1.0,
        maxLife: 1.0
      });
      setTimeout(() => {
        if (!hubOpen && game.mode === 'rapida-60s' && game.timeLeft > 0) {
          loadLevel((game.levelIdx + 1) % QUICK_MICRO_LEVELS.length, false, 'rapida-60s');
        }
      }, 340);
      return;
    }

    markModeCompleted(game.mode, game.levelIdx);
    if (game.mode === 'rapida-sprint' || game.mode === 'rapida-cor') {
      const secs = Math.max(1, Math.round(game.elapsedSec));
      const rKey = `${game.mode}:${game.levelIdx}`;
      if (!saveState.bestSprint[rKey] || secs < saveState.bestSprint[rKey]) {
        saveState.bestSprint[rKey] = secs;
      }
    }

    Bridge.saveData(saveState);
    Bridge.sendScore(saveState.completedKeys.length * 1000);
    launchGrandFinaleSequence();
  }

  // =========================================================================
  // FULLSCREEN LAYOUT & CANVAS RENDER
  // =========================================================================
  function computeLayout(): void {
    const w = Math.max(260, window.innerWidth);
    const h = Math.max(380, window.innerHeight);
    // Cap DPR at 2.25 so 3x Retina/OLED devices stay razor-sharp without blowing GPU fill-rate during Tornado
    const dpr = Math.min(window.devicePixelRatio || 1, 2.25);

    layout.w = w;
    layout.h = h;
    layout.dpr = dpr;
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);

    const usesTray =
      game.mode === 'classico' || game.mode === 'rapida-sprint' || game.mode === 'rapida-60s';
    const trayW = Math.min(w - 20, 440);
    const trayH = Math.min(138, Math.max(96, Math.floor(h * 0.19)));
    layout.trayW = trayW;
    layout.trayH = trayH;
    layout.trayX = Math.floor((w - trayW) * 0.5);
    layout.trayY = h - trayH - 12;

    if (game.cols === game.rows) {
      const gridSize = Math.floor(Math.min(w, h) * 0.96);
      layout.gridSize = gridSize;
      layout.gridW = gridSize;
      layout.gridH = gridSize;
      layout.cellSize = gridSize / game.cols;
      layout.gridX = Math.floor((w - gridSize) * 0.5);
      layout.gridY = Math.floor((h - gridSize) * 0.5);
    } else {
      const topPad = 60;
      const bottomPad = usesTray && game.trayOpen ? trayH + 54 : game.mode === 'zen' ? 110 : 64;
      const availW = Math.max(180, w - 20);
      const availH = Math.max(180, h - topPad - bottomPad);
      const cellSize = Math.min(availW / game.cols, availH / game.rows);
      const gridW = cellSize * game.cols;
      const gridH = cellSize * game.rows;
      layout.cellSize = cellSize;
      layout.gridW = gridW;
      layout.gridH = gridH;
      layout.gridSize = Math.max(gridW, gridH);
      layout.gridX = Math.floor((w - gridW) * 0.5);
      layout.gridY = Math.floor(topPad + (availH - gridH) * 0.5);
    }

    const padX = 12;
    const padY = 10;
    const availW = trayW - padX * 2;
    const availH = trayH - padY * 2;
    const gap = Math.max(3, Math.min(5, Math.floor(availW * 0.011)));
    layout.slotSize = Math.floor(
      Math.min(
        (availW - gap * (game.trayCols - 1)) / game.trayCols,
        (availH - gap * (game.trayRows - 1)) / game.trayRows
      )
    );
    layout.slotGap = gap;
    const usedW = game.trayCols * layout.slotSize + (game.trayCols - 1) * gap;
    const usedH = game.trayRows * layout.slotSize + (game.trayRows - 1) * gap;
    layout.slotOriginX = layout.trayX + Math.floor((trayW - usedW) * 0.5);
    layout.slotOriginY = layout.trayY + Math.floor((trayH - usedH) * 0.5);

    trayAnchor.style.height = game.trayOpen ? trayH + 4 + 'px' : '0px';
    buildBackdropCache();
  }

  function render(): void {
    if (boardDirty) refreshBoardLayer();
    if (trayDirty) refreshTrayLayer();

    const dpr = layout.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (backdropCache) {
      ctx.drawImage(backdropCache, 0, 0, layout.w, layout.h);
    } else {
      ctx.fillStyle = '#fff6ec';
      ctx.fillRect(0, 0, layout.w, layout.h);
    }

    const gx = layout.gridX;
    const gy = layout.gridY;
    const gw = layout.gridW;
    const gh = layout.gridH;
    const gs = layout.gridSize;
    const cs = layout.cellSize;
    const sel = game.selection;

    ctx.save();
    const pulseScale = 1 + game.boardPulse * 0.018;
    const mcx = gx + game.panX + gw * game.zoom * 0.5;
    const mcy = gy + game.panY + gh * game.zoom * 0.5;
    ctx.translate(mcx, mcy);
    ctx.scale(pulseScale, pulseScale);
    ctx.translate(-gw * game.zoom * 0.5, -gh * game.zoom * 0.5);
    ctx.scale(game.zoom, game.zoom);

    ctx.fillStyle = 'rgba(116, 98, 148, 0.12)';
    rrPath(ctx, 2, 6, gw, gh, 14 / game.zoom);
    ctx.fill();

    const wSz = cs * 0.86;
    const lSz = cs * 0.96;

    ctx.save();
    rrPath(ctx, 0, 0, gw, gh, 12 / game.zoom);
    ctx.clip();
    if (game.intro && bgCache) {
      ctx.drawImage(bgCache, 0, 0, gw, gh);
    } else if (boardLayerCache) {
      ctx.drawImage(boardLayerCache, 0, 0, gw, gh);
    }
    if (game.mode === 'zen' && cs < 12.5 && cs * game.zoom >= 12.5) {
      const invZ = 1 / game.zoom;
      const cMin = Math.max(0, Math.floor(((-gx - game.panX) * invZ) / cs));
      const cMax = Math.min(game.cols - 1, Math.ceil(((layout.w - gx - game.panX) * invZ) / cs));
      const rMin = Math.max(0, Math.floor(((-gy - game.panY) * invZ) / cs));
      const rMax = Math.min(game.rows - 1, Math.ceil(((layout.h - gy - game.panY) * invZ) / cs));
      ctx.font = `800 ${(cs * 0.48).toFixed(2)}px system-ui, -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let r = rMin; r <= rMax; r++) {
        for (let c = cMin; c <= cMax; c++) {
          const idx = r * game.cols + c;
          if (game.locked[idx]) continue;
          const cid = game.target[idx];
          const num = game.zenNumByColor[cid];
          if (num > 0) {
            ctx.fillStyle = cid === game.activeZenColor ? '#1e3a8a' : 'rgba(38, 45, 74, 0.86)';
            ctx.fillText(String(num), (c + 0.5) * cs, (r + 0.53) * cs);
          }
        }
      }
    }
    ctx.restore();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.lineWidth = 2.6 / game.zoom;
    rrPath(ctx, 0, 0, gw, gh, 12 / game.zoom);
    ctx.stroke();

    // TORNADO INTRO ANIMATION
    if (game.intro) {
      const intro = game.intro;
      const t = intro.t;
      const center = gs * 0.5;
      const isQuickTornado = intro.dur < 2.2;
      const flingPeak = isQuickTornado ? 1.38 : 2.02;
      const intensity = t < 0.52 ? 0 : Math.min(1, (t - 0.52) / (isQuickTornado ? 0.78 : 1.18));
      const intensE = easeInOutCubic(intensity);
      const timeScale = isQuickTornado ? 0.68 : 1;

      for (let i = 0; i < game.total; i++) {
        const r = (i / game.cols) | 0;
        const c = i - r * game.cols;
        const homeX = (c + 0.5) * cs;
        const homeY = (r + 0.5) * cs;
        const lAt = intro.liftAt[i] * timeScale;

        if (t < lAt) {
          ctx.drawImage(lockedSprites[game.target[i]], homeX - lSz * 0.5, homeY - lSz * 0.5, lSz, lSz);
        } else if (t < flingPeak) {
          const el = t - lAt;
          const swirlP = Math.min(1, el / (0.36 * timeScale));
          const flingStart = 1.46 * timeScale;
          const flingP = Math.max(0, Math.min(1, (t - flingStart) / Math.max(0.12, flingPeak - flingStart)));
          const flingE = easeInOutCubic(flingP);

          const ang = intro.flingAng[i] + el * intro.spin[i] * (0.55 + 0.75 * intensE);
          const orbRad = (intro.orbitR[i] * (0.45 + 0.55 * intensE) + flingE * intro.flingDist[i]) * gs;
          const vx = center + Math.cos(ang) * orbRad;
          const vy =
            center + Math.sin(ang) * orbRad * (0.72 + 0.28 * flingE) - (0.06 + 0.14 * flingE) * gs;

          const x = homeX + (vx - homeX) * easeOutCubic(swirlP);
          const y = homeY + (vy - homeY) * easeOutCubic(swirlP);
          const spr = flingP > 0.35 ? wrongSprites[game.bead[i]] : lockedSprites[game.target[i]];
          const ds = wSz * (1 + 0.24 * flingE + 0.1 * swirlP);
          ctx.drawImage(spr, x - ds * 0.5, y - ds * 0.5, ds, ds);
        } else {
          const landSpan = isQuickTornado ? 0.42 : 0.58;
          const sp = Math.max(0, Math.min(1, (t - flingPeak - intro.landDelay[i] * timeScale) / landSpan));
          const se = easeOutBack(sp);
          const peakEl = flingPeak - lAt;
          const ang = intro.flingAng[i] + peakEl * intro.spin[i] * 1.3;
          const orbRad = (intro.orbitR[i] + intro.flingDist[i]) * gs;
          const startX = center + Math.cos(ang) * orbRad;
          const startY = center + Math.sin(ang) * orbRad - 0.2 * gs;

          const x = startX + (homeX - startX) * Math.min(1, se);
          const y = startY + (homeY - startY) * Math.min(1, se) - Math.sin(sp * Math.PI) * cs * 1.4;
          const ds = wSz * (1 + (1 - sp) * 0.28);
          ctx.drawImage(wrongSprites[game.bead[i]], x - ds * 0.5, y - ds * 0.5, ds, ds);
        }
      }

      const funnelStart = 0.7 * timeScale;
      const funnelEnd = 2.26 * timeScale;
      if (t >= funnelStart && t <= funnelEnd) {
        const fadeIn = Math.min(1, (t - funnelStart) / 0.22);
        const fadeOut = Math.min(1, (funnelEnd - t) / 0.28);
        const alpha = Math.max(0, Math.min(fadeIn, fadeOut));
        const scale = 0.28 + 0.88 * intensE;
        const hFunnel = gs * 0.46 * scale;
        const baseX = center + Math.sin(t * 11) * (3 + 8 * intensE);
        const baseY = center + gs * 0.08 * scale;

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = 'rgba(84, 96, 136, 0.16)';
        ctx.beginPath();
        ctx.ellipse(baseX, baseY + 6, gs * 0.09 * scale, gs * 0.032 * scale, 0, 0, Math.PI * 2);
        ctx.fill();

        for (let k = 0; k < 9; k++) {
          const frac = k / 8;
          const wobble = Math.sin(t * (12 + 10 * intensE) + k * 0.85) * (3 + frac * 14 * scale);
          const rx = (0.028 + frac * 0.185) * gs * scale;
          const ry = rx * 0.34;
          const cy = baseY - frac * hFunnel;
          const cx = baseX + wobble;

          ctx.fillStyle = k % 2 === 0 ? 'rgba(255, 255, 255, 0.34)' : 'rgba(176, 220, 255, 0.30)';
          ctx.beginPath();
          ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = 'rgba(255, 255, 255, 0.84)';
          ctx.lineWidth = (1.6 + 1.2 * intensE) / game.zoom;
          ctx.beginPath();
          const a0 = t * (10 + 12 * intensE) + k * 1.05;
          ctx.ellipse(cx, cy, rx * 0.96, ry * 0.96, 0, a0, a0 + Math.PI * 1.2);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    if (sel) {
      const pulse = 0.55 + 0.45 * Math.sin(game.clock * 6);
      ctx.strokeStyle = `rgba(255, 255, 255, ${pulse})`;
      ctx.lineWidth = 1.5 / game.zoom;
      for (let i = 0; i < game.total; i++) {
        if (game.bead[i] === EMPTY && !game.reservedMask[i] && game.target[i] === sel.color) {
          const r = (i / game.cols) | 0;
          const c = i - r * game.cols;
          ctx.strokeRect(c * cs + 1, r * cs + 1, cs - 2, cs - 2);
        }
      }
    }

    if (game.wrongFlash) {
      const wf = game.wrongFlash;
      const a = 1 - wf.t / wf.dur;
      const r = (wf.cellIdx / game.cols) | 0;
      const c = wf.cellIdx - r * game.cols;
      ctx.fillStyle = `rgba(239, 68, 68, ${a * 0.55})`;
      ctx.fillRect(c * cs, r * cs, cs, cs);
    }

    if (!sel && game.hoverCluster.length > 0) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.8 / game.zoom;
      for (let k = 0; k < game.hoverCluster.length; k++) {
        const idx = game.hoverCluster[k];
        const r = (idx / game.cols) | 0;
        const c = idx - r * game.cols;
        rrPath(ctx, c * cs + cs * 0.07, r * cs + cs * 0.07, wSz, wSz, 2.5);
        ctx.stroke();
      }
    }

    if (game.settling.size > 0) {
      for (const [idx, s] of game.settling.entries()) {
        const bCode = game.bead[idx];
        if (bCode === EMPTY) continue;
        const r = (idx / game.cols) | 0;
        const c = idx - r * game.cols;
        const p = Math.min(1, s.t / s.dur);
        const liftY = -5 * (1 - easeOutCubic(p));
        const ds = wSz * (1 + 0.06 * (1 - easeOutCubic(p)));
        ctx.drawImage(
          wrongSprites[bCode],
          (c + 0.5) * cs - ds * 0.5,
          (r + 0.5) * cs + liftY - ds * 0.5,
          ds,
          ds
        );
      }
    }

    if (game.bounces.size > 0) {
      for (const [key, b] of game.bounces.entries()) {
        if (key >= 10000) continue;
        const bCode = game.bead[key];
        if (bCode === EMPTY) continue;
        const r = (key / game.cols) | 0;
        const c = key - r * game.cols;
        const sc = 0.82 + 0.18 * easeOutBack(Math.min(1, b.t / b.dur));
        const ds = lSz * sc;
        ctx.drawImage(
          lockedSprites[bCode],
          (c + 0.5) * cs - ds * 0.5,
          (r + 0.5) * cs - ds * 0.5,
          ds,
          ds
        );
      }
    }

    // CELEBRATION WAVES (Zone, Full-Color & Grand Finale Shimmer!)
    if (game.celebrations.length > 0) {
      for (let ci = 0; ci < game.celebrations.length; ci++) {
        const cel = game.celebrations[ci];
        const cells = cel.cells;
        const delays = cel.delays;
        for (let k = 0; k < cells.length; k++) {
          const localT = cel.t - delays[k];
          if (localT <= 0 || localT >= cel.dur) continue;
          const p = localT / cel.dur;
          const pulse = Math.sin(p * Math.PI);
          const pop = cel.isGrandFinale
            ? 1 + 0.22 * pulse
            : cel.isFullColor
              ? 1 + 0.18 * pulse
              : 1 + 0.13 * pulse;
          const idx = cells[k];
          const spr = lockedSprites[cel.isGrandFinale ? game.target[idx] : cel.color];
          const r = (idx / game.cols) | 0;
          const c = idx - r * game.cols;
          const cx = (c + 0.5) * cs;
          const cy = (r + 0.5) * cs;
          const ds = lSz * pop;
          ctx.drawImage(spr, cx - ds * 0.5, cy - ds * 0.5, ds, ds);

          ctx.fillStyle = cel.isGrandFinale
            ? `rgba(255, 248, 200, ${0.68 * pulse})`
            : cel.isFullColor
              ? `rgba(255, 245, 190, ${0.58 * pulse})`
              : `rgba(255, 255, 255, ${0.46 * pulse})`;
          rrPath(ctx, cx - ds * 0.5, cy - ds * 0.5, ds, ds, Math.max(2, ds * 0.25));
          ctx.fill();
        }
      }
    }

    if (sel && sel.source === 'grid') {
      const spr = wrongSprites[sel.color];
      for (let k = 0; k < sel.items.length; k++) {
        const idx = sel.items[k];
        const r = (idx / game.cols) | 0;
        const c = idx - r * game.cols;
        const cx = (c + 0.5) * cs;
        const cy = (r + 0.5) * cs;
        const elapsed = Math.max(0, game.clock - sel.liftedAt - sel.delays[k]);
        const p = Math.min(1, elapsed / 0.22);
        const liftEase = easeOutBack(p);
        const bob = p >= 1 ? Math.sin(game.clock * 4.2 + (r + c) * 0.45) * 1.25 : 0;
        const liftY = -5.2 * liftEase + bob;
        const ds = wSz * (1 + 0.08 * liftEase);

        ctx.fillStyle = `rgba(22, 34, 62, ${0.25 * Math.min(1, p)})`;
        rrPath(ctx, cx - wSz * 0.44, cy - wSz * 0.4 + 3, wSz * 0.88, wSz * 0.88, 2.5);
        ctx.fill();
        ctx.drawImage(spr, cx - ds * 0.5, cy + liftY - ds * 0.5, ds, ds);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
        ctx.lineWidth = 1.3 / game.zoom;
        rrPath(ctx, cx - ds * 0.5, cy + liftY - ds * 0.5, ds, ds, 2.5);
        ctx.stroke();
      }
    }

    ctx.restore();

    // FLOATING STORAGE TRAY
    if (game.trayOpen && trayLayerCache) {
      const shakeX = game.trayShake > 0 ? Math.sin(game.trayShake * 55) * 4.5 : 0;
      const tx = layout.trayX + shakeX;
      const ty = layout.trayY;
      let inFlight = 0;
      for (let i = 0; i < game.flying.length; i++) if (game.flying[i].dstType === 1) inFlight++;
      const free = game.trayCap - (game.tray.length + inFlight);
      const canAcceptGrid = sel && sel.source === 'grid' && free > 0;

      ctx.fillStyle = 'rgba(110, 92, 138, 0.14)';
      rrPath(ctx, tx, ty + 6, layout.trayW, layout.trayH, 20);
      ctx.fill();

      ctx.drawImage(trayLayerCache, tx, ty, layout.trayW, layout.trayH);

      ctx.strokeStyle = canAcceptGrid ? '#4895ef' : free === 0 ? '#f26d5b' : 'rgba(255, 255, 255, 0.96)';
      ctx.lineWidth = canAcceptGrid ? 2.4 : 1.6;
      rrPath(ctx, tx, ty, layout.trayW, layout.trayH, 20);
      ctx.stroke();

      if (sel && sel.source === 'tray') {
        const ss = layout.slotSize;
        const sg = layout.slotGap;
        const tSz = ss * 0.88;
        const sr = Math.max(2.5, Math.min(4.5, ss * 0.18));
        const spr = traySprites[sel.color];
        for (let k = 0; k < sel.items.length; k++) {
          const slotIdx = sel.items[k];
          const r = (slotIdx / game.trayCols) | 0;
          const c = slotIdx - r * game.trayCols;
          const cx = layout.slotOriginX + shakeX + c * (ss + sg) + ss * 0.5;
          const cy = layout.slotOriginY + r * (ss + sg) + ss * 0.5;
          const elapsed = Math.max(0, game.clock - sel.liftedAt - sel.delays[k]);
          const p = Math.min(1, elapsed / 0.2);
          const bob = p >= 1 ? Math.sin(game.clock * 4.2 + slotIdx * 0.5) * 1.1 : 0;
          const liftY = -5 * easeOutBack(p) + bob;
          const ds = tSz * (1 + 0.08 * easeOutBack(p));
          ctx.drawImage(spr, cx - ds * 0.5, cy + liftY - ds * 0.5, ds, ds);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.6;
          rrPath(ctx, cx - ds * 0.5, cy + liftY - ds * 0.5, ds, ds, sr);
          ctx.stroke();
        }
      }
    }

    // FLYING BEADS, SHOCKWAVE RINGS, SPARKS & POPUPS
    const flyBase = Math.min(30, wSz * game.zoom);
    for (let i = 0; i < game.flying.length; i++) {
      const f = game.flying[i];
      if (f.delay > 0) continue;
      const p = Math.min(1, f.t / f.dur);
      const e = easeInOutCubic(p);
      const x = f.x0 + (f.x1 - f.x0) * e;
      const arc = Math.sin(p * Math.PI) * 20;
      const y = f.y0 + (f.y1 - f.y0) * e - arc;
      const ds = flyBase * (1 + Math.sin(p * Math.PI) * 0.2);
      ctx.drawImage(wrongSprites[f.color], x - ds * 0.5, y - ds * 0.5, ds, ds);
    }

    if (game.rings.length > 0) {
      for (let i = 0; i < game.rings.length; i++) {
        const rg = game.rings[i];
        const p = Math.min(1, rg.t / rg.dur);
        const e = easeOutCubic(p);
        const rad = rg.r + (rg.maxR - rg.r) * e;
        ctx.globalAlpha = (1 - p) * 0.76;
        ctx.strokeStyle = rg.color;
        ctx.lineWidth = rg.lw * (1 - p * 0.5);
        ctx.beginPath();
        ctx.arc(rg.x, rg.y, rad, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    for (let i = 0; i < game.particles.length; i++) {
      const p = game.particles[i];
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      if (p.diamond) {
        const hr = p.r * 0.72;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - hr);
        ctx.lineTo(p.x + hr, p.y);
        ctx.lineTo(p.x, p.y + hr);
        ctx.lineTo(p.x - hr, p.y);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillRect(p.x - p.r * 0.5, p.y - p.r * 0.5, p.r, p.r);
      }
    }
    ctx.globalAlpha = 1;

    for (let i = 0; i < game.popups.length; i++) {
      const pop = game.popups[i];
      ctx.globalAlpha = Math.max(0, Math.min(1, (pop.life / pop.maxLife) * 1.4));
      ctx.font = '800 13.5px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#ffffff';
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.globalAlpha = 1;

    Bridge.firstFrameReady();
  }

  // =========================================================================
  // UNIFIED POINTER, PINCH-TO-ZOOM & ZEN SWEEP PAINTING
  // =========================================================================
  function hitTestGrid(sx: number, sy: number): number {
    const wx = (sx - layout.gridX - game.panX) / game.zoom;
    const wy = (sy - layout.gridY - game.panY) / game.zoom;
    if (wx < 0 || wx >= layout.gridW || wy < 0 || wy >= layout.gridH) return -1;
    const c = Math.floor(wx / layout.cellSize);
    const r = Math.floor(wy / layout.cellSize);
    if (c < 0 || c >= game.cols || r < 0 || r >= game.rows) return -1;
    return r * game.cols + c;
  }

  function hitTestTray(sx: number, sy: number): number {
    if (!game.trayOpen) return -1;
    if (
      sx < layout.trayX ||
      sx > layout.trayX + layout.trayW ||
      sy < layout.trayY ||
      sy > layout.trayY + layout.trayH
    ) {
      return -1;
    }
    const stepSize = layout.slotSize + layout.slotGap;
    const c = Math.floor((sx - layout.slotOriginX) / stepSize);
    const r = Math.floor((sy - layout.slotOriginY) / stepSize);
    if (c < 0 || c >= game.trayCols || r < 0 || r >= game.trayRows) return -1;
    return r * game.trayCols + c;
  }

  function isInsideTrayBox(sx: number, sy: number): boolean {
    return (
      game.trayOpen &&
      sx >= layout.trayX &&
      sx <= layout.trayX + layout.trayW &&
      sy >= layout.trayY &&
      sy <= layout.trayY + layout.trayH
    );
  }

  const activePointers = new Map<number, { x: number; y: number }>();
  let pinchStartDist = 0;
  let pinchStartZoom = 1;
  let pinchMidX = 0;
  let pinchMidY = 0;
  let dragState: {
    id: number;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    moved: boolean;
    canPan: boolean;
  } | null = null;

  function handleTapAt(sx: number, sy: number): void {
    if (game.status !== 'playing') return;
    if (game.mode === 'zen') {
      const idx = hitTestGrid(sx, sy);
      if (idx !== -1) paintZenCell(idx);
      return;
    }
    if (game.mode === 'rapida-cor') {
      const idx = hitTestGrid(sx, sy);
      if (idx !== -1) triggerWaveCluster(idx);
      return;
    }
    const insideTray = isInsideTrayBox(sx, sy);

    if (insideTray) {
      if (game.selection && game.selection.source === 'grid') {
        dispatchSelectionToTray();
        return;
      }
      const slotIdx = hitTestTray(sx, sy);
      if (slotIdx !== -1 && slotIdx < game.tray.length) {
        if (
          game.selection &&
          game.selection.source === 'tray' &&
          game.tray[slotIdx] === game.selection.color
        ) {
          clearSelection();
        } else {
          selectTrayColor(slotIdx);
        }
      } else if (game.selection) {
        clearSelection();
      }
      return;
    }

    const cellIdx = hitTestGrid(sx, sy);
    if (cellIdx !== -1) {
      if (game.bead[cellIdx] === EMPTY) {
        if (game.selection) dispatchSelectionToEmptyCell(cellIdx);
        return;
      }
      if (game.locked[cellIdx]) {
        AudioFX.playBlocked();
        return;
      }
      if (game.selection && game.selection.source === 'grid' && game.selMask[cellIdx]) {
        clearSelection();
        return;
      }
      selectGridCluster(cellIdx);
      return;
    }

    if (game.selection) clearSelection();
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (game.status !== 'playing') return;
    AudioFX.unlock();
    if (e.button === 2) {
      clearSelection();
      return;
    }

    const pt = { x: e.clientX, y: e.clientY };
    activePointers.set(e.pointerId, pt);
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events
    }

    if (activePointers.size === 2) {
      game.zenPainting = false;
      const pts = Array.from(activePointers.values());
      pinchStartDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
      pinchStartZoom = game.zoom;
      pinchMidX = (pts[0].x + pts[1].x) * 0.5;
      pinchMidY = (pts[0].y + pts[1].y) * 0.5;
      dragState = null;
      return;
    }

    if (activePointers.size === 1) {
      if (game.mode === 'zen') {
        const cell = hitTestGrid(pt.x, pt.y);
        if (cell !== -1 && !game.locked[cell] && game.target[cell] === game.activeZenColor) {
          game.zenPainting = true;
          paintZenCell(cell);
          dragState = {
            id: e.pointerId,
            startX: pt.x,
            startY: pt.y,
            lastX: pt.x,
            lastY: pt.y,
            moved: true,
            canPan: false
          };
          return;
        }
      }
      game.zenPainting = false;
      dragState = {
        id: e.pointerId,
        startX: pt.x,
        startY: pt.y,
        lastX: pt.x,
        lastY: pt.y,
        moved: false,
        canPan: game.zoom > 1.01 && !isInsideTrayBox(pt.x, pt.y)
      };
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    const pt = { x: e.clientX, y: e.clientY };
    if (activePointers.has(e.pointerId)) {
      activePointers.set(e.pointerId, pt);
      if (activePointers.size === 2) {
        const pts = Array.from(activePointers.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
        const midX = (pts[0].x + pts[1].x) * 0.5;
        const midY = (pts[0].y + pts[1].y) * 0.5;
        game.panX += midX - pinchMidX;
        game.panY += midY - pinchMidY;
        pinchMidX = midX;
        pinchMidY = midY;
        zoomAtScreenPoint(pinchStartZoom * (dist / pinchStartDist), midX, midY);
        return;
      }
      if (dragState && dragState.id === e.pointerId && game.mode === 'zen' && game.zenPainting) {
        const cell = hitTestGrid(pt.x, pt.y);
        if (cell !== -1) paintZenCell(cell);
        return;
      }
      if (dragState && dragState.id === e.pointerId && dragState.canPan) {
        const dx = pt.x - dragState.lastX;
        const dy = pt.y - dragState.lastY;
        if (Math.hypot(pt.x - dragState.startX, pt.y - dragState.startY) > 6) dragState.moved = true;
        if (dragState.moved) {
          game.panX += dx;
          game.panY += dy;
          clampCamera();
          render();
        }
        dragState.lastX = pt.x;
        dragState.lastY = pt.y;
      }
      return;
    }

    if (game.mode === 'zen') return;
    const idx = isInsideTrayBox(pt.x, pt.y) ? -1 : hitTestGrid(pt.x, pt.y);
    if (idx !== game.hoverCell) {
      game.hoverCell = idx;
      game.hoverCluster =
        !game.selection && idx !== -1 && game.bead[idx] !== EMPTY && !game.locked[idx]
          ? getAdjacentCluster(game, idx, 0)
          : [];
      if (rafId === null) render();
    }
  });

  function endPointer(e: PointerEvent): void {
    game.zenPainting = false;
    const wasTap =
      dragState && dragState.id === e.pointerId && !dragState.moved && activePointers.size === 1;
    activePointers.delete(e.pointerId);
    if (dragState && dragState.id === e.pointerId) dragState = null;
    try {
      canvas.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    if (wasTap) handleTapAt(e.clientX, e.clientY);
  }

  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (isInsideTrayBox(e.clientX, e.clientY)) return;
      e.preventDefault();
      zoomAtScreenPoint(game.zoom * (e.deltaY < 0 ? 1.18 : 1 / 1.18), e.clientX, e.clientY);
    },
    { passive: false }
  );
  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    clearSelection();
  });
  canvas.addEventListener('pointerleave', () => {
    game.hoverCluster = [];
    game.hoverCell = -1;
    if (rafId === null) render();
  });

  // Strict Playables Compliance: NEVER call preventDefault() on Escape!
  window.addEventListener('keydown', (e) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    const isTyping = tag === 'TEXTAREA' || tag === 'INPUT';
    if (e.key === 'Escape') {
      const ovFb = document.getElementById('ov-feedback');
      if (ovFb && ovFb.classList.contains('visible')) {
        ovFb.classList.remove('visible');
        return;
      }
      if (ovReveal.classList.contains('visible')) {
        ovReveal.classList.remove('visible');
        renderHub();
      } else if (!hubOpen) {
        clearSelection();
      }
      return;
    }
    if (hubOpen || isTyping) return;
    if (e.key === 'm' || e.key === 'M') {
      AudioFX.unlock();
      toggleMute();
    } else if (e.key === 'r' || e.key === 'R') {
      AudioFX.unlock();
      loadLevel(game.levelIdx, false, game.mode, game.isDailySession);
    }
  });

  function toggleMute(): void {
    const next = !AudioFX.enabled;
    AudioFX.setEnabled(next);
    saveState.audioMuted = !next;
    Bridge.saveData(saveState);
  }

  btnTrayToggle.addEventListener('click', () => {
    AudioFX.unlock();
    game.trayOpen = !game.trayOpen;
    trayAnchor.style.height = game.trayOpen ? layout.trayH + 4 + 'px' : '0px';
    updateHUD();
    render();
  });

  btnZoomReset.addEventListener('click', () => {
    game.zoom = 1;
    game.panX = 0;
    game.panY = 0;
    clampCamera();
    render();
  });
  uiHeld.addEventListener('click', () => {
    AudioFX.unlock();
    clearSelection();
  });
  document.getElementById('btn-mute')!.addEventListener('click', () => {
    AudioFX.unlock();
    toggleMute();
  });
  document.getElementById('btn-restart')!.addEventListener('click', () => {
    AudioFX.unlock();
    if (game.mode === 'rapida-60s') {
      game.timeLeft = 60;
      game.rushCount = 0;
      game.rushScore = 0;
    }
    clearInProgress(game.mode, game.activeCatalog[game.levelIdx]);
    loadLevel(game.levelIdx, false, game.mode, game.isDailySession, false);
  });
  document.getElementById('btn-levels')!.addEventListener('click', () => {
    AudioFX.unlock();
    persistInProgress(true);
    openHub();
  });
  document.getElementById('btn-next-level')!.addEventListener('click', () => {
    AudioFX.unlock();
    if (game.mode === 'rapida-60s') {
      game.timeLeft = 60;
      game.rushCount = 0;
      game.rushScore = 0;
      loadLevel(0, false, 'rapida-60s');
    } else {
      loadLevel(game.levelIdx + 1, false, game.mode, false);
    }
  });
  document.getElementById('btn-replay-win')!.addEventListener('click', () => {
    AudioFX.unlock();
    if (game.mode === 'rapida-60s') {
      game.timeLeft = 60;
      game.rushCount = 0;
      game.rushScore = 0;
    }
    loadLevel(game.levelIdx, false, game.mode, game.isDailySession);
  });

  // =========================================================================
  // HUB BIBLIOTECA, VEIL REVEAL & REAL DAILY CHALLENGE
  // =========================================================================
  function isLevelCompletedForHub(hubMode: HubMode, idx: number): boolean {
    if (hubMode === 'rapida') {
      return saveState.completedKeys.includes(`${activeQuickArtMode}:${idx}`);
    }
    const key = `${hubMode}:${idx}`;
    return (
      saveState.completedKeys.includes(key) ||
      (hubMode === 'classico' && saveState.completed.includes(idx))
    );
  }

  function isLevelRevealed(hubMode: HubMode, idx: number): boolean {
    const key = `${hubMode}:${idx}`;
    if (saveState.revealedKeys.includes(key)) return true;
    if (hubMode === 'classico' && saveState.revealed.includes(idx)) return true;
    if (hubMode === 'rapida') {
      return (
        saveState.completedKeys.includes(`rapida-sprint:${idx}`) ||
        saveState.completedKeys.includes(`rapida-cor:${idx}`)
      );
    }
    return isLevelCompletedForHub(hubMode, idx);
  }

  function buildMysteryVeil(seed: number): HTMLElement {
    const veil = document.createElement('div');
    veil.className = 'mystery-veil';
    for (let i = 0; i < 10; i++) {
      const m = document.createElement('span');
      m.className = 'mote' + (i % 3 === 0 ? ' cool' : '');
      const px = 10 + ((seed * 37 + i * 29) % 80);
      const py = 12 + ((seed * 53 + i * 41) % 76);
      const sz = 3.0 + ((seed + i) % 3) * 1.2;
      const dur = (3.4 + ((seed + i * 7) % 5) * 0.65).toFixed(2) + 's';
      const del = (-((i * 0.73 + seed * 0.31) % 4.5)).toFixed(2) + 's';
      const dx1 = ((i & 1 ? 1 : -1) * (6 + (i % 4) * 3)) + 'px';
      const dy1 = -(7 + (i % 3) * 4) + 'px';
      const dx2 = ((i & 1 ? -1 : 1) * (5 + (i % 3) * 4)) + 'px';
      const dy2 = -(14 + (i % 4) * 3) + 'px';
      const dx3 = ((i & 1 ? 1 : -1) * (4 + (i % 2) * 4)) + 'px';
      const dy3 = -(5 + (i % 3) * 3) + 'px';
      m.style.cssText = `left:${px}%;top:${py}%;width:${sz}px;height:${sz}px;--dur:${dur};--del:${del};--dx1:${dx1};--dy1:${dy1};--dx2:${dx2};--dy2:${dy2};--dx3:${dx3};--dy3:${dy3};`;
      veil.appendChild(m);
    }
    return veil;
  }

  function triggerCardRippleReveal(
    cardEl: HTMLElement,
    surfaceEl: HTMLElement,
    modeKey: HubMode,
    idx: number,
    clientX: number,
    clientY: number,
    isDaily = false
  ): void {
    if (revealAnimating) return;
    revealAnimating = true;
    AudioFX.unlock();
    AudioFX.playReveal();
    Bridge.hapticTap('medium');

    const catalog = getCatalogForMode(modeKey);
    const rect = surfaceEl.getBoundingClientRect();
    const hasCoords = clientX > 0 || clientY > 0;
    const rx = hasCoords
      ? Math.max(0, Math.min(100, ((clientX - rect.left) / Math.max(1, rect.width)) * 100))
      : 50;
    const ry = hasCoords
      ? Math.max(0, Math.min(100, ((clientY - rect.top) / Math.max(1, rect.height)) * 100))
      : 50;

    const revLayer = document.createElement('div');
    revLayer.className = 'reveal-layer';
    revLayer.style.setProperty('--rx', rx.toFixed(1) + '%');
    revLayer.style.setProperty('--ry', ry.toFixed(1) + '%');
    const crispCv = document.createElement('canvas');
    drawArtThumb(crispCv, catalog[idx], 192, false);
    revLayer.appendChild(crispCv);
    surfaceEl.appendChild(revLayer);

    const wave = document.createElement('span');
    wave.className = 'click-wave';
    wave.style.setProperty('--rx', rx.toFixed(1) + '%');
    wave.style.setProperty('--ry', ry.toFixed(1) + '%');
    surfaceEl.appendChild(wave);

    requestAnimationFrame(() => {
      cardEl.classList.add('revealing');
      revLayer.classList.add('open');
    });

    setTimeout(() => {
      showRevealShowcase(modeKey, idx, isDaily);
      revealAnimating = false;
    }, 520);
  }

  let pendingRevealState: 'new' | 'in-progress' | 'completed' = 'new';

  function showRevealShowcase(modeKey: HubMode, idx: number, isDaily = false): void {
    pendingRevealMode = modeKey;
    pendingRevealIdx = idx;
    pendingRevealDaily = isDaily;
    const catalog = getCatalogForMode(modeKey);
    const lvl = catalog[idx];
    const rows = lvl.art.length;
    const cols = lvl.art[0].length;
    const isDone = isLevelCompletedForHub(modeKey, idx);
    const progPct = getSavedProgressPct(modeKey, lvl);

    drawArtThumb(revealCanvas, lvl, 280, true);
    const mLabel =
      modeKey === 'zen'
        ? 'Modo Zen'
        : modeKey === 'rapida'
          ? activeQuickArtMode === 'rapida-cor'
            ? 'Relâmpago por Cor'
            : 'Sprint 8×8'
          : 'Modo Clássico';

    revealTitle.textContent = lvl.name;

    if (progPct > 0 && !isDone) {
      pendingRevealState = 'in-progress';
      revealKicker.textContent = `${mLabel} • Em andamento`;
      revealMeta.textContent = `${progPct}% restaurado • ${cols}×${rows} (${(rows * cols).toLocaleString('pt-BR')} pedrinhas)`;
      if (revealProgWrap && revealProgBar) {
        revealProgWrap.style.display = 'block';
        revealProgBar.style.width = `${progPct}%`;
      }
      btnStartRevealed.textContent = `Continuar (${progPct}%)`;
      if (btnRestartRevealed) btnRestartRevealed.style.display = 'block';
    } else if (isDone) {
      pendingRevealState = 'completed';
      revealKicker.textContent = `${mLabel} • Obra Concluída ✓`;
      revealMeta.textContent = `${cols}×${rows} • ${(rows * cols).toLocaleString('pt-BR')} pedrinhas restauradas`;
      if (revealProgWrap) revealProgWrap.style.display = 'none';
      btnStartRevealed.textContent = 'Jogar Novamente';
      if (btnRestartRevealed) btnRestartRevealed.style.display = 'none';
    } else {
      pendingRevealState = 'new';
      revealKicker.textContent = `${mLabel}${lvl.category ? ' • ' + lvl.category : ''}`;
      revealMeta.textContent = `${cols}×${rows} • ${(rows * cols).toLocaleString('pt-BR')} pedrinhas`;
      if (revealProgWrap) revealProgWrap.style.display = 'none';
      btnStartRevealed.textContent = 'Iniciar';
      if (btnRestartRevealed) btnRestartRevealed.style.display = 'none';
    }

    ovReveal.classList.add('visible');
  }

  let stageLevelIdx = 0;
  let drawerExpanded = false;
  let collapsedDrawerY = 340;

  function syncDrawerMetrics(): void {
    if (!mesaDrawerEl) return;
    const shellH = hubShellEl?.clientHeight || window.innerHeight || 844;
    collapsedDrawerY = Math.max(180, Math.round(shellH * 0.43));
    mesaDrawerEl.style.setProperty('--drawer-y', `${collapsedDrawerY}px`);
  }

  function syncMesaStage(modeKey: HubMode, idx: number): void {
    const catalog = getCatalogForMode(modeKey);
    const safeIdx = ((idx % catalog.length) + catalog.length) % catalog.length;
    stageLevelIdx = safeIdx;
    const lvl = catalog[safeIdx];
    const revealed = isLevelRevealed(modeKey, safeIdx);
    const dim = `${lvl.art[0].length}×${lvl.art.length}`;
    const modeLabel =
      modeKey === 'zen'
        ? 'Modo Zen'
        : modeKey === 'rapida'
          ? activeQuickArtMode === 'rapida-cor'
            ? 'Relâmpago'
            : 'Sprint 8×8'
          : 'Clássico';

    if (hubKickerEl) hubKickerEl.textContent = `${modeLabel} • ${dim}`;
    hubTitleEl.textContent = lvl.name;
    if (btnMesaPlay) {
      const progPct = getSavedProgressPct(modeKey, lvl);
      const isDone = isLevelCompletedForHub(modeKey, safeIdx);
      btnMesaPlay.textContent =
        progPct > 0
          ? `Continuar • ${progPct}%`
          : isDone
            ? 'Ver Obra'
            : revealed
              ? 'Jogar'
              : 'Revelar';
    }
    liveMesa?.setArtwork(lvl);
  }

  function createArtCardEl(
    lvl: LevelDef,
    idx: number,
    modeKey?: HubMode,
    isDaily = false
  ): HTMLButtonElement {
    const mk = modeKey || activeHubMode;
    const isDone = isLevelCompletedForHub(mk, idx);
    const revealed = isLevelRevealed(mk, idx);
    const progPct = getSavedProgressPct(mk, lvl);
    const isOnStage = mk === activeHubMode && idx === stageLevelIdx;
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'art-card' + (revealed ? '' : ' veiled') + (isOnStage ? ' on-stage' : '');

    const wrap = document.createElement('div');
    wrap.className = 'art-thumb-wrap';
    const cv = document.createElement('canvas');
    cv.className = 'art-base';
    drawArtThumb(cv, lvl, 192, false);
    wrap.appendChild(cv);

    if (!revealed) {
      wrap.appendChild(buildMysteryVeil(idx + (mk === 'zen' ? 21 : mk === 'rapida' ? 41 : 1)));
    }

    if (isDone) {
      const pill = document.createElement('span');
      pill.className = 'art-pill done';
      pill.textContent = 'Concluída ✓';
      wrap.appendChild(pill);
    } else if (progPct > 0) {
      const pill = document.createElement('span');
      pill.className = 'art-pill in-progress';
      pill.textContent = `Em curso • ${progPct}%`;
      wrap.appendChild(pill);
    } else if (!revealed) {
      const pill = document.createElement('span');
      pill.className = 'art-pill mystery';
      pill.textContent = 'Revelar';
      wrap.appendChild(pill);
    } else if (lvl.badge) {
      const pill = document.createElement('span');
      pill.className = 'art-pill' + (lvl.badge === 'Nova' ? ' nova' : '');
      pill.textContent = lvl.badge;
      wrap.appendChild(pill);
    }

    const meta = document.createElement('div');
    meta.className = 'art-meta';
    const nm = document.createElement('span');
    nm.className = 'art-name';
    nm.textContent = lvl.name;
    const sz = document.createElement('span');
    sz.className = 'art-size';
    sz.textContent = `${lvl.art[0].length}×${lvl.art.length}`;
    meta.appendChild(nm);
    meta.appendChild(sz);

    card.appendChild(wrap);
    card.appendChild(meta);

    card.addEventListener('click', (e) => {
      AudioFX.unlock();
      syncMesaStage(mk, idx);
      if (!isLevelRevealed(mk, idx)) {
        triggerCardRippleReveal(card, wrap, mk, idx, e.clientX, e.clientY, isDaily);
      } else {
        AudioFX.playUiTick(2);
        Bridge.hapticTap('light');
        showRevealShowcase(mk, idx, isDaily);
      }
    });
    return card;
  }

  function renderHub(): void {
    hubScreen.setAttribute('data-mode', activeHubMode);
    hubScreen.classList.toggle('drawer-expanded', drawerExpanded || activeHubTab !== 'biblioteca');

    const catalog = getCatalogForMode(activeHubMode);
    if (stageLevelIdx >= catalog.length) stageLevelIdx = 0;

    let doneInMode = 0;
    for (let i = 0; i < catalog.length; i++) {
      if (isLevelCompletedForHub(activeHubMode, i)) doneInMode++;
    }
    hubProgressText.textContent = `${doneInMode} / ${catalog.length}`;

    const dailyMode: HubMode = activeHubMode === 'zen' ? 'zen' : 'classico';
    const dailyCatalog = getCatalogForMode(dailyMode);
    const dailyInfo = getDailyChallengeInfo(dailyCatalog.length);
    const todayDone =
      saveState.dailyHistory.includes(dailyInfo.isoDate) ||
      isLevelCompletedForHub(dailyMode, dailyInfo.levelIdx);
    dotDiario.style.display = todayDone ? 'none' : 'block';

    modePillBtns.forEach((b) => {
      const isAct = b.getAttribute('data-mode') === activeHubMode;
      b.classList.toggle('active', isAct);
      b.setAttribute('aria-selected', isAct ? 'true' : 'false');
    });
    navTabBtns.forEach((b) => b.classList.toggle('active', b.getAttribute('data-tab') === activeHubTab));

    syncMesaStage(activeHubMode, stageLevelIdx);
    hubScrollEl.innerHTML = '';

    if (activeHubTab === 'biblioteca') {
      if (activeHubMode === 'rapida') {
        const qWrap = document.createElement('div');
        qWrap.className = 'quick-cards';
        const quickDefs: Array<{ id: PlayMode; svg: string; title: string; desc: string }> = [
          {
            id: 'rapida-sprint',
            svg: '<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z"/>',
            title: 'Sprint 8×8',
            desc: 'Mini-mosaico 8×8 com cronômetro e medalha Ouro/Prata/Bronze.'
          },
          {
            id: 'rapida-60s',
            svg: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5"/><path d="M9 2h6"/>',
            title: 'Corrida 60s',
            desc: 'Micro-mosaicos 6×6 infinitos (+15s e multiplicador a cada arte).'
          },
          {
            id: 'rapida-cor',
            svg: '<path d="M2 12c2.5-3 5-3 7.5 0s5 3 7.5 0 3.5-2 5 0"/><path d="M2 17c2.5-3 5-3 7.5 0s5 3 7.5 0 3.5-2 5 0"/>',
            title: 'Relâmpago por Cor',
            desc: 'Limpe 1 cor de onda por vez em cascata super rápida.'
          }
        ];
        quickDefs.forEach((qd) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'quick-card' + (activeQuickSub === qd.id ? ' active' : '');
          btn.innerHTML = `
            <div class="quick-icon" aria-hidden="true"><svg viewBox="0 0 24 24">${qd.svg}</svg></div>
            <div class="quick-info">
              <div class="quick-title">${qd.title}</div>
              <p class="quick-desc">${qd.desc}</p>
            </div>
            <span class="quick-play-tag">Jogar</span>
          `;
          btn.addEventListener('click', () => {
            AudioFX.unlock();
            activeQuickSub = qd.id;
            if (qd.id === 'rapida-60s') {
              game.timeLeft = 60;
              game.rushCount = 0;
              game.rushScore = 0;
              openGameLevel(0, false, 'rapida-60s', 'rapida', false);
            } else {
              const sub = qd.id as 'rapida-sprint' | 'rapida-cor';
              activeQuickArtMode = sub;
              let nextIdx = 0;
              for (let i = 0; i < QUICK_SPRINT_LEVELS.length; i++) {
                if (!saveState.completedKeys.includes(`${sub}:${i}`)) {
                  nextIdx = i;
                  break;
                }
              }
              openGameLevel(nextIdx, true, sub, 'rapida', false);
            }
          });
          qWrap.appendChild(btn);
        });
        hubScrollEl.appendChild(qWrap);

        const qArtBar = document.createElement('div');
        qArtBar.className = 'quick-art-bar';
        qArtBar.innerHTML = `<span class="quick-art-label">Jogar artes 8×8 abaixo em:</span><div class="quick-art-pills"></div>`;
        const qArtPills = qArtBar.querySelector('.quick-art-pills')!;
        (
          [
            { id: 'rapida-sprint', label: 'Sprint 8×8' },
            { id: 'rapida-cor', label: 'Relâmpago' }
          ] as const
        ).forEach((opt) => {
          const p = document.createElement('button');
          p.type = 'button';
          p.className = 'quick-art-pill' + (activeQuickArtMode === opt.id ? ' active' : '');
          p.textContent = opt.label;
          p.addEventListener('click', () => {
            activeQuickArtMode = opt.id;
            activeQuickSub = opt.id;
            renderHub();
          });
          qArtPills.appendChild(p);
        });
        hubScrollEl.appendChild(qArtBar);
      }

      if (activeHubMode !== 'rapida') {
        const tierBar = document.createElement('div');
        tierBar.className = 'hub-cats';
        const tierItems: Array<{ id: 'todos' | DifficultyTier; label: string }> = [
          { id: 'todos', label: 'Todos' },
          ...DIFFICULTY_TIERS.map((t) => ({ id: t.id, label: t.label }))
        ];
        tierItems.forEach((item, ti) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'hub-cat-btn' + (activeHubTier === item.id ? ' active' : '');
          btn.setAttribute('data-tier', item.id);
          btn.textContent = item.label;
          btn.addEventListener('click', () => {
            AudioFX.unlock();
            AudioFX.playUiTick(ti);
            Bridge.hapticTap('light');
            activeHubTier = item.id;
            if (item.id !== 'todos') {
              const firstIdx = catalog.findIndex((l) => inferLevelTier(l) === item.id);
              if (firstIdx >= 0) stageLevelIdx = firstIdx;
            }
            renderHub();
          });
          tierBar.appendChild(btn);
        });
        hubScrollEl.appendChild(tierBar);
      } else {
        const cats = ['Todas', 'Campo', 'Água', 'Jardim'];
        const catBar = document.createElement('div');
        catBar.className = 'hub-cats';
        cats.forEach((cat, ci) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'hub-cat-btn' + (activeHubCat === cat ? ' active' : '');
          btn.textContent = cat;
          btn.addEventListener('click', () => {
            AudioFX.unlock();
            AudioFX.playUiTick(ci);
            Bridge.hapticTap('light');
            activeHubCat = cat;
            renderHub();
          });
          catBar.appendChild(btn);
        });
        hubScrollEl.appendChild(catBar);
      }

      const stripHeader = document.createElement('div');
      stripHeader.className = 'strip-label';
      const labelSpan = document.createElement('span');
      const activeTierInfo =
        activeHubMode !== 'rapida' && activeHubTier !== 'todos'
          ? DIFFICULTY_TIERS.find((t) => t.id === activeHubTier)
          : undefined;
      labelSpan.textContent = activeTierInfo
        ? `${activeTierInfo.label} (${activeTierInfo.rangeLabel})`
        : drawerExpanded
          ? 'Todas as paisagens'
          : 'Escolher paisagem';
      const toggleBtn = document.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.className = 'strip-expand-link';
      toggleBtn.textContent = drawerExpanded ? 'Ver mesa ↑' : 'Ver todas →';
      toggleBtn.addEventListener('click', () => {
        AudioFX.unlock();
        AudioFX.playUiTick(1);
        drawerExpanded = !drawerExpanded;
        renderHub();
      });
      stripHeader.appendChild(labelSpan);
      stripHeader.appendChild(toggleBtn);
      hubScrollEl.appendChild(stripHeader);

      const container = document.createElement('div');
      container.className = drawerExpanded || activeHubMode === 'rapida' ? 'hub-grid' : 'hub-strip';
      let shownCount = 0;
      catalog.forEach((lvl, i) => {
        const matches =
          activeHubMode === 'rapida'
            ? activeHubCat === 'Todas' || lvl.category === activeHubCat
            : activeHubTier === 'todos' || inferLevelTier(lvl) === activeHubTier;
        if (matches) {
          container.appendChild(createArtCardEl(lvl, i, activeHubMode, false));
          shownCount++;
        }
      });
      if (shownCount === 0) {
        const emptyTier = document.createElement('div');
        emptyTier.className = 'empty-state';
        emptyTier.innerHTML = `<h3>Nenhuma fase neste nível ainda</h3><p>Use o Estúdio Dev de Pixelamento para gerar e adicionar mapas deste nível ao catálogo.</p>`;
        hubScrollEl.appendChild(emptyTier);
      } else {
        hubScrollEl.appendChild(container);
      }
    } else if (activeHubTab === 'colecoes') {
      const themes = [
        { cat: 'Campo', title: 'Campo & Sol', sub: 'Paisagens luminosas de ar livre e montanhas.' },
        { cat: 'Água', title: 'Águas Serenas', sub: 'Lagos dourados, faróis e brisa do mar.' },
        { cat: 'Jardim', title: 'Jardim Florido', sub: 'Flores delicadas, pontes e cores suaves.' }
      ];
      themes.forEach((th) => {
        const indices: number[] = [];
        let done = 0;
        catalog.forEach((l, i) => {
          if (l.category === th.cat) {
            indices.push(i);
            if (isLevelCompletedForHub(activeHubMode, i)) done++;
          }
        });
        if (!indices.length) return;
        const sec = document.createElement('div');
        sec.className = 'hub-section-card';
        sec.innerHTML = `
          <h2 class="hub-section-title">${th.title}</h2>
          <p class="hub-section-sub">${th.sub} (${done}/${indices.length} concluídas)</p>
          <div class="col-bar"><div class="col-bar-fill" style="width:${Math.round(
            (done / Math.max(1, indices.length)) * 100
          )}%"></div></div>
        `;
        const miniGrid = document.createElement('div');
        miniGrid.className = 'hub-grid';
        indices.forEach((idx) =>
          miniGrid.appendChild(createArtCardEl(catalog[idx], idx, activeHubMode, false))
        );
        sec.appendChild(miniGrid);
        hubScrollEl.appendChild(sec);
      });
    } else if (activeHubTab === 'diario') {
      const sec = document.createElement('div');
      sec.className = 'hub-section-card';
      sec.innerHTML = `
        <h2 class="hub-section-title">${dailyInfo.fullTitle}</h2>
        <p class="hub-section-sub">${
          todayDone
            ? 'Mosaico de hoje concluído! Parabéns pela constância!'
            : 'O destaque luminoso de hoje está pronto para você.'
        }</p>
      `;
      const week = document.createElement('div');
      week.className = 'hub-week';
      dailyInfo.recentWeek.forEach((dayItem) => {
        const isDayDone =
          saveState.dailyHistory.includes(dayItem.iso) || (dayItem.isToday && todayDone);
        const el = document.createElement('div');
        el.className =
          'day-dot' + (isDayDone ? ' ok' : dayItem.isToday ? ' today' : '');
        el.textContent = isDayDone ? '✓' : String(dayItem.dayNum);
        week.appendChild(el);
      });
      sec.appendChild(week);
      hubScrollEl.appendChild(sec);

      const dailyWrap = document.createElement('div');
      dailyWrap.className = 'hub-grid';
      dailyWrap.appendChild(
        createArtCardEl(dailyCatalog[dailyInfo.levelIdx], dailyInfo.levelIdx, dailyMode, true)
      );
      hubScrollEl.appendChild(dailyWrap);
    } else {
      const doneList: number[] = [];
      catalog.forEach((_lvl, idx) => {
        if (isLevelCompletedForHub(activeHubMode, idx)) doneList.push(idx);
      });
      if (doneList.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'empty-state';
        empty.innerHTML = `
          <h3>Sua galeria ainda está vazia</h3>
          <p>Escolha um mosaico na Biblioteca e conclua sua primeira arte neste modo para guardá-la aqui.</p>
          <button class="btn-main" id="btn-go-bib" type="button">Explorar Biblioteca</button>
        `;
        hubScrollEl.appendChild(empty);
        empty.querySelector('#btn-go-bib')!.addEventListener('click', () => {
          activeHubTab = 'biblioteca';
          drawerExpanded = false;
          renderHub();
        });
      } else {
        const grid = document.createElement('div');
        grid.className = 'hub-grid';
        doneList.forEach((idx) =>
          grid.appendChild(createArtCardEl(catalog[idx], idx, activeHubMode, false))
        );
        hubScrollEl.appendChild(grid);
      }
    }
  }

  function openHub(): void {
    hubOpen = true;
    game.finale = null;
    clearSelection(true);
    ovWin.classList.remove('visible');
    ovReveal.classList.remove('visible');
    renderHub();
    hubScreen.classList.remove('hidden');
    liveMesa?.start();
  }

  function openGameLevel(
    idx: number,
    forceTornado?: boolean,
    playMode?: PlayMode,
    hubBucket?: HubMode,
    isDaily = false,
    allowResume = true
  ): void {
    const pm: PlayMode =
      playMode || (activeHubMode === 'rapida' ? activeQuickArtMode : activeHubMode);
    const hb: HubMode =
      hubBucket || (pm === 'zen' ? 'zen' : pm.startsWith('rapida') ? 'rapida' : 'classico');
    const rKey = `${hb}:${idx}`;
    const firstTime = !isLevelRevealed(hb, idx);
    if (firstTime) {
      if (!saveState.revealedKeys.includes(rKey)) saveState.revealedKeys.push(rKey);
      if (hb === 'classico' && !saveState.revealed.includes(idx)) saveState.revealed.push(idx);
      Bridge.saveData(saveState);
    }
    ovReveal.classList.remove('visible');
    hubOpen = false;
    liveMesa?.stop();
    canvas.classList.add('entering');
    hubScreen.classList.add('hidden');
    loadLevel(idx, forceTornado !== undefined ? forceTornado : firstTime, pm, isDaily, allowResume);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => canvas.classList.remove('entering'));
    });
  }

  btnMesaPlay?.addEventListener('click', () => {
    if (!hubOpen) return;
    AudioFX.unlock();
    AudioFX.playUiTick(2);
    Bridge.hapticTap('light');
    showRevealShowcase(activeHubMode, stageLevelIdx, false);
  });

  // 1:1 GPU Touch Drag-to-Expand & Drag-to-Collapse on the Bottom Drawer!
  let drawerDrag: {
    id: number;
    startY: number;
    startOffset: number;
    lastY: number;
    lastTime: number;
    velocity: number;
    moved: boolean;
  } | null = null;
  let suppressDrawerClick = false;

  function startDrawerDrag(e: PointerEvent): void {
    if (!mesaDrawerEl) return;
    syncDrawerMetrics();
    const isExpandedNow = hubScreen.classList.contains('drawer-expanded');
    drawerDrag = {
      id: e.pointerId,
      startY: e.clientY,
      startOffset: isExpandedNow ? 0 : collapsedDrawerY,
      lastY: e.clientY,
      lastTime: performance.now(),
      velocity: 0,
      moved: false
    };
  }

  function moveDrawerDrag(e: PointerEvent): void {
    if (!drawerDrag || drawerDrag.id !== e.pointerId || !mesaDrawerEl) return;
    const dy = e.clientY - drawerDrag.startY;
    if (!drawerDrag.moved && Math.abs(dy) < 7) return;
    if (!drawerDrag.moved) {
      drawerDrag.moved = true;
      mesaDrawerEl.classList.add('dragging');
      try {
        mesaDrawerEl.setPointerCapture(e.pointerId);
      } catch {}
    }
    const now = performance.now();
    const dt = Math.max(1, now - drawerDrag.lastTime);
    drawerDrag.velocity = (e.clientY - drawerDrag.lastY) / dt;
    drawerDrag.lastY = e.clientY;
    drawerDrag.lastTime = now;

    let nextY = drawerDrag.startOffset + dy;
    // Soft rubber-band resistance past limits
    if (nextY < 0) nextY *= 0.22;
    else if (nextY > collapsedDrawerY) nextY = collapsedDrawerY + (nextY - collapsedDrawerY) * 0.22;
    mesaDrawerEl.style.transform = `translate3d(0, ${nextY.toFixed(1)}px, 0)`;
  }

  function endDrawerDrag(e: PointerEvent): void {
    if (!drawerDrag || drawerDrag.id !== e.pointerId || !mesaDrawerEl) return;
    const drag = drawerDrag;
    drawerDrag = null;
    mesaDrawerEl.classList.remove('dragging');
    mesaDrawerEl.style.removeProperty('transform');
    try {
      mesaDrawerEl.releasePointerCapture(e.pointerId);
    } catch {}
    if (!drag.moved) return;

    suppressDrawerClick = true;
    setTimeout(() => {
      suppressDrawerClick = false;
    }, 60);

    const endY = drag.startOffset + (e.clientY - drag.startY);
    const shouldExpand =
      drag.velocity < -0.35
        ? true
        : drag.velocity > 0.35
          ? false
          : endY < collapsedDrawerY * 0.55;

    if (!shouldExpand && activeHubTab !== 'biblioteca') {
      activeHubTab = 'biblioteca';
      drawerExpanded = false;
    } else {
      drawerExpanded = shouldExpand;
    }
    Bridge.hapticTap('light');
    renderHub();
  }

  btnDrawerToggle?.addEventListener('pointerdown', startDrawerDrag);
  drawerHeadEl?.addEventListener('pointerdown', (e) => {
    const target = e.target as HTMLElement | null;
    if (target && target.closest('button')) return;
    startDrawerDrag(e);
  });
  window.addEventListener('pointermove', moveDrawerDrag);
  window.addEventListener('pointerup', endDrawerDrag);
  window.addEventListener('pointercancel', endDrawerDrag);

  btnDrawerToggle?.addEventListener('click', () => {
    if (suppressDrawerClick) return;
    AudioFX.unlock();
    AudioFX.playUiTick(1);
    Bridge.hapticTap('light');
    if (activeHubTab !== 'biblioteca') {
      activeHubTab = 'biblioteca';
      drawerExpanded = false;
    } else {
      drawerExpanded = !drawerExpanded;
    }
    renderHub();
  });

  modePillBtns.forEach((btn, idx) => {
    btn.addEventListener('click', () => {
      AudioFX.unlock();
      AudioFX.playModeChime(idx);
      Bridge.hapticTap('light');
      activeHubMode = (btn.getAttribute('data-mode') as HubMode) || 'classico';
      activeHubCat = 'Todas';
      activeHubTier = 'todos';
      stageLevelIdx = 0;
      if (typeof hubScrollEl.scrollTo === 'function') {
        hubScrollEl.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        hubScrollEl.scrollTop = 0;
      }
      renderHub();
    });
  });

  btnStartRevealed.addEventListener('click', () => {
    AudioFX.unlock();
    const pm: PlayMode =
      pendingRevealMode === 'rapida' ? activeQuickArtMode : pendingRevealMode;
    if (pendingRevealState === 'in-progress') {
      openGameLevel(pendingRevealIdx, false, pm, pendingRevealMode, pendingRevealDaily, true);
    } else {
      // Both New and Completed ("Jogar Novamente") launch cleanly with full Tornado intro!
      const cat = getCatalogForMode(pendingRevealMode);
      clearInProgress(pm, cat[pendingRevealIdx]);
      openGameLevel(pendingRevealIdx, true, pm, pendingRevealMode, pendingRevealDaily, false);
    }
  });

  btnRestartRevealed?.addEventListener('click', () => {
    AudioFX.unlock();
    const pm: PlayMode =
      pendingRevealMode === 'rapida' ? activeQuickArtMode : pendingRevealMode;
    const cat = getCatalogForMode(pendingRevealMode);
    clearInProgress(pm, cat[pendingRevealIdx]);
    openGameLevel(pendingRevealIdx, true, pm, pendingRevealMode, pendingRevealDaily, false);
  });

  document.getElementById('btn-close-revealed')!.addEventListener('click', () => {
    AudioFX.unlock();
    AudioFX.playUiTick(0);
    ovReveal.classList.remove('visible');
    renderHub();
  });

  navTabBtns.forEach((btn, idx) => {
    btn.addEventListener('click', () => {
      AudioFX.unlock();
      AudioFX.playUiTick(idx);
      Bridge.hapticTap('light');
      activeHubTab = (btn.getAttribute('data-tab') as HubTab) || 'biblioteca';
      if (activeHubTab === 'biblioteca') drawerExpanded = false;
      if (typeof hubScrollEl.scrollTo === 'function') {
        hubScrollEl.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        hubScrollEl.scrollTop = 0;
      }
      renderHub();
    });
  });

  document.getElementById('hub-progress-badge')!.addEventListener('click', () => {
    AudioFX.unlock();
    AudioFX.playUiTick(3);
    Bridge.hapticTap('light');
    activeHubTab = 'trabalhos';
    renderHub();
  });

  document.getElementById('btn-hub-win')!.addEventListener('click', () => {
    AudioFX.unlock();
    openHub();
  });

  // =========================================================================
  // PACOTE DE OBSERVAÇÕES (FEEDBACK ASSÍNCRONO DO USUÁRIO)
  // =========================================================================
  const ovFeedback = document.getElementById('ov-feedback');
  const btnHubFeedback = document.getElementById('btn-hub-feedback') as HTMLButtonElement | null;
  const btnGameFeedback = document.getElementById('btn-game-feedback') as HTMLButtonElement | null;
  const fbCountHub = document.getElementById('fb-count-hub') as HTMLElement | null;
  const fbCountGame = document.getElementById('fb-count-game') as HTMLElement | null;
  const fbTabPack = document.getElementById('fb-tab-pack') as HTMLButtonElement | null;
  const fbPaneAdd = document.getElementById('fb-pane-add') as HTMLElement | null;
  const fbPanePack = document.getElementById('fb-pane-pack') as HTMLElement | null;
  const fbCtxPill = document.getElementById('fb-ctx-pill') as HTMLElement | null;
  const fbCatsEl = document.getElementById('fb-cats') as HTMLElement | null;
  const fbNoteEl = document.getElementById('fb-note') as HTMLTextAreaElement | null;
  const fbAuthorEl = document.getElementById('fb-author') as HTMLInputElement | null;
  const fbListEl = document.getElementById('fb-list') as HTMLElement | null;
  const fbStatusEl = document.getElementById('fb-status') as HTMLElement | null;
  const fbPackStatusEl = document.getElementById('fb-pack-status') as HTMLElement | null;
  const btnFbAdd = document.getElementById('btn-fb-add') as HTMLButtonElement | null;
  const btnFbGithub = document.getElementById('btn-fb-github') as HTMLButtonElement | null;
  const btnFbShare = document.getElementById('btn-fb-share') as HTMLButtonElement | null;
  const btnFbDownload = document.getElementById('btn-fb-download') as HTMLButtonElement | null;
  const btnFbClear = document.getElementById('btn-fb-clear') as HTMLButtonElement | null;

  let activeFbCategory: FeedbackCategory = 'Jogabilidade';
  let activeFbTab: 'add' | 'pack' = 'add';

  function captureFeedbackContext(): FeedbackContextSnapshot {
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    const platform = /iPhone|iPad|iPod/i.test(ua)
      ? 'iOS'
      : /Android/i.test(ua)
        ? 'Android'
        : 'Desktop';
    const viewport = `${window.innerWidth}×${window.innerHeight}`;

    if (hubOpen) {
      const cat = getCatalogForMode(activeHubMode);
      const lvl = cat[stageLevelIdx];
      return {
        screen: 'hub',
        hubTab: activeHubTab,
        mode: activeHubMode,
        levelId: lvl?.id,
        levelName: lvl?.name,
        grid: lvl ? `${lvl.art[0].length}×${lvl.art.length}` : undefined,
        tier: lvl ? inferLevelTier(lvl) : undefined,
        viewport,
        platform
      };
    }

    const lvl = game.activeCatalog[game.levelIdx];
    let ok = 0;
    for (let i = 0; i < game.total; i++) if (game.locked[i]) ok++;
    return {
      screen: 'jogo',
      mode: game.mode,
      levelId: lvl?.id,
      levelName: lvl?.name,
      grid: `${game.cols}×${game.rows}`,
      tier: lvl ? inferLevelTier(lvl) : undefined,
      progressPct: Math.round((ok / Math.max(1, game.total)) * 100),
      zoom: game.zoom,
      viewport,
      platform
    };
  }

  function syncFeedbackBadges(): void {
    const pack = loadFeedbackPack();
    const n = pack.items.length;
    if (fbCountHub) {
      fbCountHub.textContent = String(n);
      fbCountHub.style.display = n > 0 ? 'inline-flex' : 'none';
    }
    if (fbCountGame) {
      fbCountGame.textContent = String(n);
      fbCountGame.style.display = n > 0 ? 'inline-flex' : 'none';
    }
    if (fbTabPack) fbTabPack.textContent = `Pacote (${n})`;
  }

  function renderFeedbackModal(): void {
    const pack = loadFeedbackPack();
    syncFeedbackBadges();

    if (fbCtxPill) {
      fbCtxPill.textContent = formatContextSummary(captureFeedbackContext());
    }

    if (fbCatsEl) {
      fbCatsEl.innerHTML = '';
      FEEDBACK_CATEGORIES.forEach((cat) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'fb-cat-chip' + (activeFbCategory === cat ? ' active' : '');
        b.textContent = cat;
        b.addEventListener('click', () => {
          activeFbCategory = cat;
          renderFeedbackModal();
        });
        fbCatsEl.appendChild(b);
      });
    }

    document.querySelectorAll<HTMLButtonElement>('.fb-tab').forEach((t) => {
      t.classList.toggle('active', t.getAttribute('data-fb-tab') === activeFbTab);
    });
    if (fbPaneAdd) fbPaneAdd.style.display = activeFbTab === 'add' ? 'flex' : 'none';
    if (fbPanePack) fbPanePack.style.display = activeFbTab === 'pack' ? 'flex' : 'none';

    if (fbAuthorEl && document.activeElement !== fbAuthorEl) {
      fbAuthorEl.value = pack.author;
    }

    const hasItems = pack.items.length > 0;
    if (btnFbGithub) btnFbGithub.disabled = !hasItems;
    if (btnFbShare) btnFbShare.disabled = !hasItems;
    if (btnFbDownload) btnFbDownload.disabled = !hasItems;
    if (btnFbClear) btnFbClear.disabled = !hasItems;

    if (fbListEl) {
      fbListEl.innerHTML = '';
      if (!hasItems) {
        const empty = document.createElement('div');
        empty.className = 'fb-item-ctx';
        empty.style.padding = '12px 4px';
        empty.textContent = 'Nenhuma observação no pacote ainda. Anote durante o jogo e envie tudo junto quando terminar.';
        fbListEl.appendChild(empty);
      } else {
        pack.items.forEach((it) => {
          const row = document.createElement('div');
          row.className = 'fb-item';
          row.innerHTML = `
            <div class="fb-item-top">
              <span class="fb-item-tag">${it.category}</span>
              <button class="fb-item-del" type="button" aria-label="Remover observação">✕</button>
            </div>
            <div class="fb-item-note"></div>
            <div class="fb-item-ctx"></div>
          `;
          row.querySelector('.fb-item-note')!.textContent = it.note;
          row.querySelector('.fb-item-ctx')!.textContent = formatContextSummary(it.context);
          row.querySelector('.fb-item-del')!.addEventListener('click', () => {
            removeFeedbackItem(it.id);
            renderFeedbackModal();
          });
          fbListEl.appendChild(row);
        });
      }
    }
  }

  function openFeedbackModal(): void {
    if (!ovFeedback) return;
    AudioFX.unlock();
    AudioFX.playUiTick(1);
    Bridge.hapticTap('light');
    if (fbStatusEl) fbStatusEl.textContent = '';
    if (fbPackStatusEl) fbPackStatusEl.textContent = '';
    activeFbTab = 'add';
    renderFeedbackModal();
    ovFeedback.classList.add('visible');
  }

  btnHubFeedback?.addEventListener('click', openFeedbackModal);
  btnGameFeedback?.addEventListener('click', openFeedbackModal);
  document.getElementById('btn-fb-close')?.addEventListener('click', () => {
    ovFeedback?.classList.remove('visible');
  });

  document.querySelectorAll<HTMLButtonElement>('.fb-tab').forEach((t) => {
    t.addEventListener('click', () => {
      activeFbTab = (t.getAttribute('data-fb-tab') as 'add' | 'pack') || 'add';
      renderFeedbackModal();
    });
  });

  fbAuthorEl?.addEventListener('input', () => {
    updateFeedbackAuthor(fbAuthorEl.value);
  });

  btnFbAdd?.addEventListener('click', () => {
    if (!fbNoteEl) return;
    const text = fbNoteEl.value.trim();
    if (!text) {
      if (fbStatusEl) fbStatusEl.textContent = 'Escreva uma observação antes de guardar.';
      return;
    }
    const updated = addFeedbackItem(activeFbCategory, text, captureFeedbackContext());
    fbNoteEl.value = '';
    Bridge.hapticTap('medium');
    if (fbStatusEl) fbStatusEl.textContent = `✓ Guardado no pacote (${updated.items.length} no total)`;
    renderFeedbackModal();
  });

  btnFbGithub?.addEventListener('click', () => {
    const pack = loadFeedbackPack();
    if (!pack.items.length) return;
    const url = buildGitHubIssueUrl(pack);
    window.open(url, '_blank', 'noopener');
    if (fbPackStatusEl) {
      fbPackStatusEl.textContent = '✓ Pacote aberto no GitHub! Clique em "Create" lá para enviar à caixa do dev.';
    }
  });

  btnFbShare?.addEventListener('click', async () => {
    const pack = loadFeedbackPack();
    if (!pack.items.length) return;
    const md = formatPackMarkdown(pack);
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: 'Pacote de Observações — Mosaico Puro', text: md });
        if (fbPackStatusEl) fbPackStatusEl.textContent = '✓ Pacote compartilhado!';
        return;
      } catch {
        // Fallback to clipboard if user cancels or share fails
      }
    }
    try {
      await navigator.clipboard.writeText(md);
      if (fbPackStatusEl) fbPackStatusEl.textContent = '✓ Pacote copiado! Cole no WhatsApp ou no chat.';
    } catch {
      if (fbPackStatusEl) fbPackStatusEl.textContent = 'Use "Baixar .json" para salvar o pacote.';
    }
  });

  btnFbDownload?.addEventListener('click', () => {
    const pack = loadFeedbackPack();
    if (!pack.items.length) return;
    downloadPackJson(pack);
    if (fbPackStatusEl) fbPackStatusEl.textContent = '✓ Arquivo .json baixado!';
  });

  btnFbClear?.addEventListener('click', () => {
    clearFeedbackPack();
    if (fbPackStatusEl) fbPackStatusEl.textContent = 'Pacote limpo.';
    renderFeedbackModal();
  });

  // =========================================================================
  // BOOTSTRAP & MOBILE LIFECYCLE
  // =========================================================================
  async function boot(): Promise<void> {
    const bootStartedAt = performance.now();
    if (splashBarEl) splashBarEl.style.width = '58%';

    saveState = await Bridge.loadData(LEVELS.length);
    Bridge.hapticsEnabled = saveState.hapticsEnabled !== false;

    const ytAudio = Bridge.isAudioEnabled();
    AudioFX.setEnabled(ytAudio && !saveState.audioMuted);
    Bridge.onAudioChange((v) => AudioFX.setEnabled(v && !saveState.audioMuted));

    Bridge.onLifecycle(
      () => {
        game.hoverCluster = [];
        AudioFX.suspend();
        liveMesa?.stop();
        persistInProgress(true);
        Bridge.saveData(saveState, true);
        if (rafId === null) render();
      },
      () => {
        AudioFX.resumeIfUnlocked();
        if (hubOpen) liveMesa?.start();
        if (needsAnimation()) requestRender();
      }
    );

    // Bulletproof iOS Safari PWA / mobile tab-close persistence
    window.addEventListener('pagehide', () => persistInProgress(true));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) persistInProgress(true);
    });

    await Bridge.initNativeShell(() => {
      if (ovFeedback && ovFeedback.classList.contains('visible')) {
        ovFeedback.classList.remove('visible');
        return true;
      }
      if (ovReveal.classList.contains('visible')) {
        ovReveal.classList.remove('visible');
        renderHub();
        return true;
      }
      if (ovWin.classList.contains('visible')) {
        openHub();
        return true;
      }
      if (!hubOpen) {
        if (game.selection) {
          clearSelection();
        } else {
          persistInProgress(true);
          openHub();
        }
        return true;
      }
      if (activeHubTab !== 'biblioteca') {
        activeHubTab = 'biblioteca';
        drawerExpanded = false;
        renderHub();
        return true;
      }
      if (drawerExpanded) {
        drawerExpanded = false;
        renderHub();
        return true;
      }
      return false;
    });

    window.addEventListener('resize', () => {
      computeLayout();
      clampCamera();
      rebuildStaticCaches();
      syncDrawerMetrics();
      liveMesa?.resize();
      render();
    });
    window.addEventListener('orientationchange', () => {
      setTimeout(() => {
        computeLayout();
        clampCamera();
        rebuildStaticCaches();
        syncDrawerMetrics();
        liveMesa?.resize();
        render();
      }, 80);
    });

    syncDrawerMetrics();
    if (Bridge.hasYT) {
      if (btnHubFeedback) btnHubFeedback.style.display = 'none';
      if (btnGameFeedback) btnGameFeedback.style.display = 'none';
    }
    syncFeedbackBadges();
    loadLevel(saveState.currentLevel, false, 'classico', false);
    openHub();
    Bridge.gameReady();

    if (splashBarEl) splashBarEl.style.width = '100%';
    if (appSplashEl) {
      const elapsed = performance.now() - bootStartedAt;
      const waitMs = Math.max(0, 560 - elapsed);
      setTimeout(() => {
        appSplashEl.classList.add('done');
        setTimeout(() => appSplashEl.remove(), 400);
      }, waitMs);
    }

    if (
      typeof navigator !== 'undefined' &&
      'serviceWorker' in navigator &&
      window.location.protocol === 'https:' &&
      !Bridge.hasYT &&
      !Bridge.isNativeMobile
    ) {
      navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
    }
  }

  if (document.readyState === 'complete') {
    boot();
  } else {
    window.addEventListener('load', () => {
      boot();
    });
  }
}

if (typeof document !== 'undefined' && document.getElementById('board')) {
  startMosaicoPuroApp();
}
