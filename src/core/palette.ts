import type { DifficultyTier, LevelDef } from './types';

export const EMPTY = 255;

export const PALETTE_CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
export const CHAR_TO_INDEX: Record<string, number> = Object.create(null);
for (let i = 0; i < PALETTE_CHARS.length; i++) {
  CHAR_TO_INDEX[PALETTE_CHARS[i]] = i;
}

export const COLOR_KEYS = ['S', 'W', 'Y', 'T', 'C', 'B', 'K', 'A', 'L', 'G', 'F'] as const;
export type ColorKey = (typeof COLOR_KEYS)[number];

export const COLOR_HEX: readonly string[] = [
  '#6ec3ff', // 0: S - Céu Claro
  '#ffffff', // 1: W - Pérola Branca
  '#ffd046', // 2: Y - Sol Dourado
  '#f26d5b', // 3: T - Terracota Coral
  '#fff1dd', // 4: C - Creme Areia
  '#b56b49', // 5: B - Madeira Mel
  '#8f5b3c', // 6: K - Cacau Tronco
  '#4895ef', // 7: A - Água Profunda
  '#8cd959', // 8: L - Grama Lima
  '#56b868', // 9: G - Verde Folha
  '#2f9e6f'  // 10: F - Pinheiro
];

export const KEY_TO_ID: Record<string, number> = Object.create(null);
for (let i = 0; i < COLOR_KEYS.length; i++) {
  KEY_TO_ID[COLOR_KEYS[i]] = i;
}

export function getLevelPalette(lvl: Pick<LevelDef, 'palette'>): readonly string[] {
  return lvl.palette && lvl.palette.length > 0 ? lvl.palette : COLOR_HEX;
}

export function resolveCellColorId(lvl: Pick<LevelDef, 'palette'>, ch: string): number {
  if (lvl.palette && lvl.palette.length > 0) {
    const idx = CHAR_TO_INDEX[ch];
    return idx !== undefined && idx < lvl.palette.length ? idx : 0;
  }
  const id = KEY_TO_ID[ch];
  return id !== undefined ? id : 0;
}

export function inferLevelTier(lvl: Pick<LevelDef, 'tier' | 'art'>): DifficultyTier {
  if (lvl.tier) return lvl.tier;
  const rows = lvl.art.length;
  const cols = rows > 0 ? lvl.art[0].length : 0;
  const total = rows * cols;
  if (total <= 180) return 'iniciante';
  if (total <= 360) return 'aprendiz';
  if (total <= 680) return 'intermediario';
  if (total <= 1200) return 'avancado';
  if (total <= 2000) return 'profissional';
  return 'lendario';
}

export function shadeHex(hex: string, amount: number): string {
  const clean = hex && hex.startsWith('#') ? hex.slice(1) : '6ec3ff';
  const n = parseInt(clean, 16) || 0;
  const r = Math.max(0, Math.min(255, ((n >> 16) & 255) + amount));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amount));
  const b = Math.max(0, Math.min(255, (n & 255) + amount));
  return `rgb(${r},${g},${b})`;
}

export function isLightHex(hex: string): boolean {
  const clean = hex && hex.startsWith('#') ? hex.slice(1) : '6ec3ff';
  const n = parseInt(clean, 16) || 0;
  const lum = 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  return lum > 175;
}

export function easeOutCubic(t: number): number {
  return 1 - (1 - t) * (1 - t) * (1 - t);
}

export function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) * 0.5;
}

export function easeOutBack(t: number): number {
  const x = t - 1;
  return 1 + 2.70158 * x * x * x + 1.70158 * x * x;
}
