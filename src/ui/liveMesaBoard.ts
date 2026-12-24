import { AudioFX } from '../audio/audioFx';
import { Bridge } from '../bridge/platformBridge';
import { getLevelPalette, resolveCellColorId, shadeHex } from '../core/palette';
import type { LevelDef } from '../core/types';
import { drawCroppedArtwork, drawMosaicVitreousGlaze, getArtworkImage } from './artworkLoader';
import { rrPath } from './sprites';

/**
 * Full-Bleed Living Mosaic Stage for the Option B Hub ("Mesa Viva Full-Bleed").
 * Renders "Esmalte Vivo" HD artwork overlaid with interactive ceramic tesserae:
 * tapping or sweeping across the Hub ripples 3x3 glazed tiles with golden specular light and marimba notes.
 */
export class LiveMesaBoard {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null;
  private level: LevelDef | null = null;
  private width = 390;
  private height = 460;
  private dpr = 1;
  private pulses = new Map<number, number>();
  private rafId: number | null = null;
  private clock = 0;
  private lastTs = 0;
  private active = false;
  private reducedMotion = false;
  private noteStep = 0;
  private dragging = false;
  private lastTouchedCell = -1;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.bindInput();
    this.resize();
  }

  private getStageCellGrid(rows: number, cols: number): {
    visCols: number;
    visRows: number;
    cellW: number;
    cellH: number;
  } {
    // Cap interactive stage overlay grid density so pulses stay tactile and sculptural even on 42x63 Legendary levels
    const scale = Math.max(cols, rows) > 28 ? 0.5 : 1;
    const visCols = Math.max(6, Math.round(cols * scale));
    const visRows = Math.max(6, Math.round(rows * scale));
    return {
      visCols,
      visRows,
      cellW: this.width / visCols,
      cellH: this.height / visRows
    };
  }

  private bindInput(): void {
    const touchAt = (clientX: number, clientY: number, isDrag: boolean) => {
      if (!this.level) return;
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const art = this.level.art;
      const { visCols, visRows, cellW, cellH } = this.getStageCellGrid(art.length, art[0].length);
      const x = ((clientX - rect.left) / rect.width) * this.width;
      const y = ((clientY - rect.top) / rect.height) * this.height;
      const c = Math.floor(x / cellW);
      const r = Math.floor(y / cellH);
      if (r < 0 || r >= visRows || c < 0 || c >= visCols) return;

      const centerIdx = r * visCols + c;
      if (isDrag && centerIdx === this.lastTouchedCell) return;
      this.lastTouchedCell = centerIdx;

      AudioFX.unlock();
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < visRows && nc >= 0 && nc < visCols) {
            const k = nr * visCols + nc;
            const strength = Math.max(0.26, 1 - Math.hypot(dr, dc) * 0.28);
            const cur = this.pulses.get(k) || 0;
            if (strength > cur) this.pulses.set(k, strength);
          }
        }
      }
      AudioFX.playSnapNote(this.noteStep++, 1);
      Bridge.hapticTap('light');
      if (!this.rafId && this.active) this.start();
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      this.dragging = true;
      this.lastTouchedCell = -1;
      touchAt(e.clientX, e.clientY, false);
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      touchAt(e.clientX, e.clientY, true);
    });

    const endDrag = () => {
      this.dragging = false;
      this.lastTouchedCell = -1;
    };
    this.canvas.addEventListener('pointerup', endDrag);
    this.canvas.addEventListener('pointercancel', endDrag);
    this.canvas.addEventListener('pointerleave', endDrag);
  }

  resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(260, Math.round(rect.width || 390));
    const h = Math.max(260, Math.round(rect.height || 460));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = w;
    this.height = h;
    this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
  }

  setArtwork(level: LevelDef): void {
    const changed = !this.level || this.level.id !== level.id;
    this.level = level;
    if (changed) {
      this.pulses.clear();
      const { visCols, visRows } = this.getStageCellGrid(level.art.length, level.art[0].length);
      const mr = (visRows / 2) | 0;
      const mc = (visCols / 2) | 0;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const nr = mr + dr;
          const nc = mc + dc;
          if (nr >= 0 && nr < visRows && nc >= 0 && nc < visCols) {
            const d = Math.hypot(dr, dc);
            if (d <= 2.4) this.pulses.set(nr * visCols + nc, Math.max(0.25, 1 - d * 0.28));
          }
        }
      }
      this.draw();
    }
  }

  start(): void {
    this.active = true;
    this.resize();
    if (this.reducedMotion) {
      this.draw();
      return;
    }
    if (this.rafId !== null) return;
    this.lastTs = 0;
    this.rafId = requestAnimationFrame(this.loop);
  }

  stop(): void {
    this.active = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private loop = (ts: number): void => {
    this.rafId = null;
    if (!this.active) return;

    if (!this.lastTs) this.lastTs = ts;
    const dt = Math.min(0.05, (ts - this.lastTs) / 1000);
    this.lastTs = ts;
    this.clock += dt;

    for (const [k, v] of this.pulses.entries()) {
      const nv = v - dt * 1.65;
      if (nv <= 0.01) this.pulses.delete(k);
      else this.pulses.set(k, nv);
    }

    this.draw();
    if (this.active && !this.reducedMotion) {
      this.rafId = requestAnimationFrame(this.loop);
    }
  };

  draw(): void {
    const g = this.ctx;
    const lvl = this.level;
    if (!g || !lvl) return;

    const { width: w, height: h, dpr } = this;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);

    const art = lvl.art;
    const rows = art.length;
    const cols = art[0].length;
    const hdImg = getArtworkImage(lvl.imageUrl, () => {
      if (this.level && this.level.id === lvl.id) this.draw();
    });

    if (hdImg) {
      g.fillStyle = '#18171a';
      g.fillRect(0, 0, w, h);
      drawCroppedArtwork(g, hdImg, lvl.imageCrop, 0, 0, w, h, 'cover');

      const { visCols, visRows, cellW, cellH } = this.getStageCellGrid(rows, cols);
      drawMosaicVitreousGlaze(g, 0, 0, w, h, visCols, visRows, 1.05);

      // Interactive ceramic glass shimmer & touch ripples
      for (let r = 0; r < visRows; r++) {
        for (let c = 0; c < visCols; c++) {
          const idx = r * visCols + c;
          const pulse = this.pulses.get(idx) || 0;
          const wave = this.reducedMotion
            ? 0
            : Math.max(0, Math.sin(this.clock * 1.7 - (c * 0.28 + r * 0.22)) - 0.82) * 0.55;
          const glow = Math.min(1, pulse * 0.85 + wave);
          if (glow <= 0.015) continue;

          const x = c * cellW;
          const y = r * cellH;
          const pad = pulse > 0.05 ? -pulse * 1.4 : 0.6;
          const tw = cellW - pad * 2;
          const th = cellH - pad * 2;
          const rad = Math.max(2, Math.min(cellW, cellH) * 0.2);

          g.fillStyle = `rgba(255, 248, 225, ${(glow * 0.34).toFixed(3)})`;
          rrPath(g, x + pad, y + pad, tw, th, rad);
          g.fill();

          if (pulse > 0.04) {
            g.strokeStyle = `rgba(255, 255, 255, ${(pulse * 0.86).toFixed(3)})`;
            g.lineWidth = 1.4;
            rrPath(g, x + pad + 0.5, y + pad + 0.5, tw - 1, th - 1, rad);
            g.stroke();
          }
        }
      }
      return;
    }

    // Fallback while HD image decodes (or in unit tests)
    const pal = getLevelPalette(lvl);
    const cell = Math.max(w / cols, h / rows);
    const ox = (w - cols * cell) * 0.5;
    const oy = (h - rows * cell) * 0.5;

    g.fillStyle = pal[0] || '#1e1d1b';
    g.fillRect(0, 0, w, h);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const id = resolveCellColorId(lvl, art[r][c]);
        const hex = pal[id] || pal[0];
        const x = ox + c * cell;
        const y = oy + r * cell;
        g.fillStyle = shadeHex(hex, 0);
        g.fillRect(x, y, cell + 0.5, cell + 0.5);
      }
    }
  }
}
