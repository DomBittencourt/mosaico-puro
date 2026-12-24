import type { InProgressEntry, SaveStateV8 } from '../core/types';

export const SAVE_KEY_V7 = 'mosaico_puro_save_v7';
export const SAVE_KEY_V8 = 'mosaico_puro_save_v8';

export function createDefaultSaveState(): SaveStateV8 {
  return {
    version: 8,
    currentLevel: 0,
    completed: [],
    revealed: [],
    completedKeys: [],
    revealedKeys: [],
    bestSprint: {},
    best60s: 0,
    dailyHistory: [],
    inProgress: {},
    audioMuted: false,
    hapticsEnabled: true
  };
}

export function encodeUint8B64(arr: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < arr.length; i++) {
    bin += String.fromCharCode(arr[i]);
  }
  if (typeof btoa === 'function') return btoa(bin);
  return Buffer.from(arr).toString('base64');
}

export function decodeUint8B64(b64: string, expectedLen: number): Uint8Array | null {
  try {
    let bin = '';
    if (typeof atob === 'function') {
      bin = atob(b64);
    } else {
      bin = Buffer.from(b64, 'base64').toString('binary');
    }
    if (bin.length !== expectedLen) return null;
    const out = new Uint8Array(expectedLen);
    for (let i = 0; i < expectedLen; i++) {
      out[i] = bin.charCodeAt(i) & 255;
    }
    return out;
  } catch {
    return null;
  }
}

/**
 * Pure, deterministic migration from legacy v7 (or partial saves) to v8.
 * Preserves 100% of player progress and repairs mode-scoped completion keys.
 */
export function migrateSaveData(raw: unknown, maxClassicLevels = 64): SaveStateV8 {
  const base = createDefaultSaveState();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;

  if (typeof obj.currentLevel === 'number' && Number.isFinite(obj.currentLevel) && obj.currentLevel >= 0) {
    base.currentLevel = Math.min(Math.floor(obj.currentLevel), Math.max(0, maxClassicLevels - 1));
  }

  if (Array.isArray(obj.completed)) {
    base.completed = obj.completed.filter(
      (n): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < maxClassicLevels
    );
  }

  if (Array.isArray(obj.revealed)) {
    base.revealed = obj.revealed.filter(
      (n): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < maxClassicLevels
    );
  }

  const completedSet = new Set<string>();
  const revealedSet = new Set<string>();

  for (const idx of base.completed) {
    completedSet.add(`classico:${idx}`);
    revealedSet.add(`classico:${idx}`);
  }
  for (const idx of base.revealed) {
    revealedSet.add(`classico:${idx}`);
  }

  if (obj.bestSprint && typeof obj.bestSprint === 'object') {
    for (const [k, v] of Object.entries(obj.bestSprint as Record<string, unknown>)) {
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
        base.bestSprint[k] = Math.round(v);
        if (k.startsWith('rapida-sprint:') || k.startsWith('rapida-cor:')) {
          completedSet.add(k);
          const idxPart = k.split(':')[1];
          if (idxPart !== undefined) revealedSet.add(`rapida:${idxPart}`);
        }
      }
    }
  }

  if (Array.isArray(obj.completedKeys)) {
    for (const k of obj.completedKeys) {
      if (typeof k !== 'string') continue;
      if (k.startsWith('rapida:')) {
        const idxPart = k.slice('rapida:'.length);
        const hasSprint = Boolean(base.bestSprint[`rapida-sprint:${idxPart}`]);
        const hasCor = Boolean(base.bestSprint[`rapida-cor:${idxPart}`]);
        if (!hasSprint && !hasCor) {
          completedSet.add(`rapida-sprint:${idxPart}`);
        }
        revealedSet.add(`rapida:${idxPart}`);
      } else {
        completedSet.add(k);
      }
    }
  }

  if (Array.isArray(obj.revealedKeys)) {
    for (const k of obj.revealedKeys) {
      if (typeof k === 'string') revealedSet.add(k);
    }
  }

  base.completedKeys = Array.from(completedSet);
  base.revealedKeys = Array.from(revealedSet);

  if (typeof obj.best60s === 'number' && Number.isFinite(obj.best60s) && obj.best60s >= 0) {
    base.best60s = Math.floor(obj.best60s);
  }

  if (Array.isArray(obj.dailyHistory)) {
    base.dailyHistory = obj.dailyHistory.filter(
      (d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)
    );
  }

  if (obj.inProgress && typeof obj.inProgress === 'object') {
    const cleanProg: Record<string, InProgressEntry> = {};
    for (const [k, v] of Object.entries(obj.inProgress as Record<string, unknown>)) {
      if (!v || typeof v !== 'object') continue;
      const e = v as Record<string, unknown>;
      if (typeof e.beadB64 === 'string' && typeof e.lockedB64 === 'string') {
        cleanProg[k] = {
          beadB64: e.beadB64,
          lockedB64: e.lockedB64,
          tray: Array.isArray(e.tray)
            ? e.tray.filter((n): n is number => typeof n === 'number' && Number.isInteger(n))
            : [],
          moves: typeof e.moves === 'number' ? Math.max(0, Math.floor(e.moves)) : 0,
          peakTray: typeof e.peakTray === 'number' ? Math.max(0, Math.floor(e.peakTray)) : 0,
          elapsedSec: typeof e.elapsedSec === 'number' ? Math.max(0, e.elapsedSec) : 0,
          activeZenColor: typeof e.activeZenColor === 'number' ? e.activeZenColor : 0,
          updatedAt: typeof e.updatedAt === 'number' ? e.updatedAt : 0
        };
      }
    }
    base.inProgress = cleanProg;
  }

  if (typeof obj.audioMuted === 'boolean') base.audioMuted = obj.audioMuted;
  if (typeof obj.hapticsEnabled === 'boolean') base.hapticsEnabled = obj.hapticsEnabled;

  return base;
}
