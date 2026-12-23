import type { SaveStateV8 } from '../core/types';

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
    audioMuted: false,
    hapticsEnabled: true
  };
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
        // If v7 recorded a sprint/cor record, promote that exact submode key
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
      // Legacy v7 stored quick wins as 'rapida:<idx>'. Map cleanly:
      if (k.startsWith('rapida:')) {
        const idxPart = k.slice('rapida:'.length);
        const hasSprint = Boolean(base.bestSprint[`rapida-sprint:${idxPart}`]);
        const hasCor = Boolean(base.bestSprint[`rapida-cor:${idxPart}`]);
        if (!hasSprint && !hasCor) {
          // Default legacy 'rapida:idx' to sprint so player never loses completion count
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
    base.dailyHistory = obj.dailyHistory.filter((d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d));
  }

  if (typeof obj.audioMuted === 'boolean') base.audioMuted = obj.audioMuted;
  if (typeof obj.hapticsEnabled === 'boolean') base.hapticsEnabled = obj.hapticsEnabled;

  return base;
}
