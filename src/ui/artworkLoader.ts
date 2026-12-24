/**
 * Offline HD Artwork Loader & Cropped Canvas Drawer ("Esmalte Vivo" Engine).
 * Safely degrades to quantized palette mosaic in jsdom tests or while decoding.
 */

interface CacheRecord {
  img: HTMLImageElement;
  loaded: boolean;
  failed: boolean;
  waiters: Array<() => void>;
}

const imageRegistry = new Map<string, CacheRecord>();

export function getArtworkImage(url?: string, onReady?: () => void): HTMLImageElement | null {
  if (!url || typeof Image === 'undefined') return null;

  let rec = imageRegistry.get(url);
  if (!rec) {
    const img = new Image();
    rec = { img, loaded: false, failed: false, waiters: [] };
    imageRegistry.set(url, rec);

    img.onload = () => {
      if (!rec) return;
      rec.loaded = img.naturalWidth > 0 && img.naturalHeight > 0;
      const cbs = rec.waiters.splice(0, rec.waiters.length);
      for (let i = 0; i < cbs.length; i++) {
        try {
          cbs[i]();
        } catch {
          // Ignore callback error on detached canvas
        }
      }
    };
    img.onerror = () => {
      if (!rec) return;
      rec.failed = true;
      rec.waiters.length = 0;
    };
    img.src = url;
  }

  if (rec.loaded && rec.img.naturalWidth > 0) {
    return rec.img;
  }

  if (!rec.failed && onReady) {
    rec.waiters.push(onReady);
  }
  return null;
}

export function drawCroppedArtwork(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  crop: readonly [number, number, number, number] | undefined,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  fitMode: 'fill' | 'cover' = 'fill'
): void {
  const nw = img.naturalWidth || 1;
  const nh = img.naturalHeight || 1;
  const [u0, v0, uw, vh] = crop || [0, 0, 1, 1];
  let sx = u0 * nw;
  let sy = v0 * nh;
  let sw = uw * nw;
  let sh = vh * nh;

  if (fitMode === 'cover' && dw > 0 && dh > 0 && sw > 0 && sh > 0) {
    const srcRatio = sw / sh;
    const dstRatio = dw / dh;
    if (srcRatio > dstRatio) {
      const newW = sh * dstRatio;
      sx += (sw - newW) * 0.5;
      sw = newW;
    } else if (srcRatio < dstRatio) {
      const newH = sw / dstRatio;
      sy += (sh - newH) * 0.5;
      sh = newH;
    }
  }

  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

/**
 * Draws a subtle artisanal vitreous mosaic glaze grid over a rendered HD artwork
 * so it retains physical ceramic craft identity without obscuring fine detail.
 */
export function drawMosaicVitreousGlaze(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  w: number,
  h: number,
  cols: number,
  rows: number,
  strength = 1
): void {
  const cellW = w / cols;
  const cellH = h / rows;
  const minCell = Math.min(cellW, cellH);
  if (minCell < 3.2) return;

  const jointAlpha = Math.min(0.24, Math.max(0.06, (minCell / 28) * 0.2)) * strength;
  const glintAlpha = Math.min(0.22, Math.max(0.05, (minCell / 28) * 0.18)) * strength;

  ctx.save();
  // Soft dark grout hairlines
  ctx.beginPath();
  ctx.strokeStyle = `rgba(18, 17, 22, ${jointAlpha.toFixed(3)})`;
  ctx.lineWidth = minCell >= 16 ? 1.0 : 0.65;
  for (let c = 1; c < cols; c++) {
    const x = ox + c * cellW;
    ctx.moveTo(x, oy);
    ctx.lineTo(x, oy + h);
  }
  for (let r = 1; r < rows; r++) {
    const y = oy + r * cellH;
    ctx.moveTo(ox, y);
    ctx.lineTo(ox + w, y);
  }
  ctx.stroke();

  // Top/left satin bevel reflection on each ceramic tessera
  ctx.beginPath();
  ctx.strokeStyle = `rgba(255, 255, 255, ${glintAlpha.toFixed(3)})`;
  ctx.lineWidth = minCell >= 16 ? 0.95 : 0.55;
  const off = minCell >= 16 ? 1.0 : 0.6;
  for (let c = 0; c < cols; c++) {
    const x = ox + c * cellW + off;
    ctx.moveTo(x, oy);
    ctx.lineTo(x, oy + h);
  }
  for (let r = 0; r < rows; r++) {
    const y = oy + r * cellH + off;
    ctx.moveTo(ox, y);
    ctx.lineTo(ox + w, y);
  }
  ctx.stroke();
  ctx.restore();
}
