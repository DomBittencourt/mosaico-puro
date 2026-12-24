import { getLevelPalette, resolveCellColorId, shadeHex } from '../core/palette';
import type { LevelDef } from '../core/types';

export function rrPath(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
  c.beginPath();
  c.moveTo(x + rad, y);
  c.arcTo(x + w, y, x + w, y + h, rad);
  c.arcTo(x + w, y + h, x, y + h, rad);
  c.arcTo(x, y + h, x, y, rad);
  c.arcTo(x, y, x + w, y, rad);
  c.closePath();
}

export function makeTileSprite(
  hex: string,
  sizePx: number,
  style: 'wrong' | 'locked' | 'tray'
): HTMLCanvasElement {
  const s = Math.max(10, Math.ceil(sizePx));
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const g = c.getContext('2d')!;
  const r = Math.max(2.6, Math.min(s * 0.31, s * 0.27));
  const pad = style === 'wrong' ? Math.max(1, Math.round(s * 0.055)) : 0;
  const w = s - pad * 2;
  const h = s - pad * 2;
  const th = h - (style === 'wrong' ? 1.1 : 0);

  if (style === 'wrong' || style === 'tray') {
    g.fillStyle = 'rgba(72, 62, 108, 0.18)';
    rrPath(g, pad, pad + 1.5, w, th, r);
    g.fill();
  }

  const grad = g.createLinearGradient(pad, pad, pad, pad + th);
  grad.addColorStop(0, shadeHex(hex, 22));
  grad.addColorStop(0.52, hex);
  grad.addColorStop(1, shadeHex(hex, -16));
  g.fillStyle = grad;
  rrPath(g, pad, pad, w, th, r);
  g.fill();

  g.strokeStyle = 'rgba(255, 255, 255, 0.38)';
  g.lineWidth = Math.max(0.8, s * 0.04);
  rrPath(g, pad + 0.9, pad + 0.9, Math.max(2, w - 1.8), Math.max(2, th - 1.8), Math.max(2, r - 0.8));
  g.stroke();

  g.fillStyle = 'rgba(255, 255, 255, 0.46)';
  const gx = pad + w * 0.16;
  const gy = pad + th * 0.13;
  const gw = Math.max(2.5, w * 0.36);
  const gh = Math.max(1.5, th * 0.15);
  rrPath(g, gx, gy, gw, gh, gh * 0.5);
  g.fill();

  if (s >= 18) {
    g.fillStyle = 'rgba(255, 255, 255, 0.42)';
    g.beginPath();
    g.arc(gx + gw + Math.max(1.6, w * 0.09), gy + gh * 0.55, Math.max(0.9, s * 0.045), 0, Math.PI * 2);
    g.fill();
  }
  return c;
}

/**
 * Renders 100% pure pixelated cabochon mosaic artwork onto a thumbnail or showcase canvas.
 * Preserves rectangular proportions when rows !== cols and supports custom per-level palettes.
 */
export function drawArtThumb(cv: HTMLCanvasElement, lvl: LevelDef, size = 192, gemFinish = false): void {
  const rows = lvl.art.length;
  const cols = lvl.art[0].length;
  const pal = getLevelPalette(lvl);
  cv.width = size;
  cv.height = size;
  const g = cv.getContext('2d');
  if (!g) return;

  const cell = size / Math.max(rows, cols);
  const ox = (size - cols * cell) * 0.5;
  const oy = (size - rows * cell) * 0.5;

  g.fillStyle = lvl.palette ? pal[0] || '#1e1d1b' : '#eef6ff';
  g.fillRect(0, 0, size, size);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const id = resolveCellColorId(lvl, lvl.art[r][c]);
      const hex = pal[id] || pal[0];
      const x = ox + c * cell;
      const y = oy + r * cell;

      if (gemFinish && cell >= 8) {
        const pad = cell * 0.04;
        const rad = Math.max(1.8, cell * 0.24);
        const grad = g.createLinearGradient(x, y, x, y + cell);
        grad.addColorStop(0, shadeHex(hex, 20));
        grad.addColorStop(0.55, hex);
        grad.addColorStop(1, shadeHex(hex, -14));
        g.fillStyle = grad;
        rrPath(g, x + pad, y + pad, cell - pad * 2, cell - pad * 2, rad);
        g.fill();
        g.fillStyle = 'rgba(255,255,255,0.42)';
        rrPath(g, x + cell * 0.18, y + cell * 0.14, cell * 0.36, cell * 0.14, cell * 0.07);
        g.fill();
      } else {
        g.fillStyle = hex;
        g.fillRect(x, y, cell + 0.4, cell + 0.4);
        if (cell >= 4.5) {
          g.fillStyle = 'rgba(255,255,255,0.24)';
          g.fillRect(x + cell * 0.14, y + cell * 0.12, cell * 0.42, cell * 0.18);
        }
      }
    }
  }
}
