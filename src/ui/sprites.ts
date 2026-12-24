import { getLevelPalette, resolveCellColorId, shadeHex } from '../core/palette';
import type { LevelDef } from '../core/types';
import { drawCroppedArtwork, drawMosaicVitreousGlaze, getArtworkImage } from './artworkLoader';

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
  const r = Math.max(2.2, Math.min(s * 0.28, s * 0.25));
  const pad = style === 'wrong' ? Math.max(0.8, Math.round(s * 0.05)) : 0;
  const w = s - pad * 2;
  const h = s - pad * 2;
  const th = h - (style === 'wrong' ? Math.min(1.1, s * 0.05) : 0);

  if (style === 'wrong' || style === 'tray') {
    g.fillStyle = 'rgba(24, 22, 34, 0.22)';
    rrPath(g, pad, pad + Math.min(1.5, s * 0.06), w, th, r);
    g.fill();
  }

  const grad = g.createLinearGradient(pad, pad, pad, pad + th);
  grad.addColorStop(0, shadeHex(hex, 20));
  grad.addColorStop(0.52, hex);
  grad.addColorStop(1, shadeHex(hex, -18));
  g.fillStyle = grad;
  rrPath(g, pad, pad, w, th, r);
  g.fill();

  g.strokeStyle = 'rgba(255, 255, 255, 0.34)';
  g.lineWidth = Math.max(0.7, s * 0.038);
  rrPath(g, pad + 0.8, pad + 0.8, Math.max(2, w - 1.6), Math.max(2, th - 1.6), Math.max(1.5, r - 0.7));
  g.stroke();

  g.fillStyle = 'rgba(255, 255, 255, 0.42)';
  const gx = pad + w * 0.16;
  const gy = pad + th * 0.13;
  const gw = Math.max(2.2, w * 0.36);
  const gh = Math.max(1.3, th * 0.14);
  rrPath(g, gx, gy, gw, gh, gh * 0.5);
  g.fill();

  if (s >= 18) {
    g.fillStyle = 'rgba(255, 255, 255, 0.38)';
    g.beginPath();
    g.arc(gx + gw + Math.max(1.5, w * 0.09), gy + gh * 0.55, Math.max(0.85, s * 0.042), 0, Math.PI * 2);
    g.fill();
  }
  return c;
}

/**
 * Renders crisp "Esmalte Vivo" artwork onto a card thumbnail or showcase/victory canvas.
 * Uses the real HD artwork with subtle vitreous ceramic glaze lines when loaded,
 * seamlessly falling back to the artwork's custom OKLab quantized palette while decoding or in tests.
 */
export function drawArtThumb(
  cv: HTMLCanvasElement,
  lvl: LevelDef,
  widthPx = 220,
  gemFinish = false,
  mode: 'card' | 'contain' = 'card'
): void {
  const rows = lvl.art.length;
  const cols = lvl.art[0].length;
  const isSquareQuick = rows <= 8 && cols <= 8;

  let targetW = widthPx;
  let targetH = widthPx;
  if (mode === 'contain') {
    const ratio = cols / rows;
    if (ratio >= 1) {
      targetW = widthPx;
      targetH = Math.max(120, Math.round(widthPx / ratio));
    } else {
      targetH = Math.round(widthPx * 1.28);
      targetW = Math.max(120, Math.round(targetH * ratio));
    }
  } else {
    targetW = widthPx;
    targetH = isSquareQuick ? widthPx : Math.round(widthPx * (4 / 3));
  }

  cv.width = targetW;
  cv.height = targetH;
  const g = cv.getContext('2d');
  if (!g) return;

  const hdImg = getArtworkImage(lvl.imageUrl, () => {
    drawArtThumb(cv, lvl, widthPx, gemFinish, mode);
  });

  if (hdImg) {
    g.fillStyle = '#18171a';
    g.fillRect(0, 0, targetW, targetH);
    drawCroppedArtwork(
      g,
      hdImg,
      lvl.imageCrop,
      0,
      0,
      targetW,
      targetH,
      mode === 'card' ? 'cover' : 'fill'
    );
    drawMosaicVitreousGlaze(
      g,
      0,
      0,
      targetW,
      targetH,
      cols,
      rows,
      gemFinish ? 0.82 : 0.95
    );
    return;
  }

  // Fallback: Per-artwork custom OKLab quantized palette
  const pal = getLevelPalette(lvl);
  const cell = Math.max(targetW / cols, targetH / rows);
  const ox = (targetW - cols * cell) * 0.5;
  const oy = (targetH - rows * cell) * 0.5;

  g.fillStyle = pal[0] || '#1e1d1b';
  g.fillRect(0, 0, targetW, targetH);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const id = resolveCellColorId(lvl, lvl.art[r][c]);
      const hex = pal[id] || pal[0];
      const x = ox + c * cell;
      const y = oy + r * cell;

      if (gemFinish && cell >= 8) {
        const pad = cell * 0.04;
        const rad = Math.max(1.6, cell * 0.22);
        const grad = g.createLinearGradient(x, y, x, y + cell);
        grad.addColorStop(0, shadeHex(hex, 18));
        grad.addColorStop(0.55, hex);
        grad.addColorStop(1, shadeHex(hex, -14));
        g.fillStyle = grad;
        rrPath(g, x + pad, y + pad, cell - pad * 2, cell - pad * 2, rad);
        g.fill();
      } else {
        g.fillStyle = hex;
        g.fillRect(x, y, cell + 0.45, cell + 0.45);
      }
    }
  }
}
