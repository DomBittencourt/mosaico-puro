export const EMPTY = 255;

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

export function shadeHex(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, ((n >> 16) & 255) + amount));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amount));
  const b = Math.max(0, Math.min(255, (n & 255) + amount));
  return `rgb(${r},${g},${b})`;
}

export function isLightHex(hex: string): boolean {
  const n = parseInt(hex.slice(1), 16);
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
