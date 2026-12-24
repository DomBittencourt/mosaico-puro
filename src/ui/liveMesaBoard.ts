import { AudioFX } from '../audio/audioFx';
import { Bridge } from '../bridge/platformBridge';
import { getLevelPalette, resolveCellColorId, shadeHex } from '../core/palette';
import type { LevelDef } from '../core/types';
import { rrPath } from './sprites';

/**
 * Full-Bleed Living Mosaic Stage for the Option B Hub ("Mesa Viva Full-Bleed").
 * Renders 100% pure pixelated cabochon tiles at native screen resolution — supporting both
 * standard grids (6x6..24x24) and high-density Legendary pixelated maps (up to 70x110+) at 60 FPS!
 */
export class LiveMesaBoard {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null;
  private level: LevelDef | null = null;
  private baseCache: HTMLCanvasElement | null = null;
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

  private getGridMetrics(rows: number, cols: number): { cell: number; ox: number; oy: number } {
    const coverCell = Math.max(this.width / cols, this.height / rows);
    const cell = Math.min(coverCell, 42);
    const finalCell = Math.max(cell, Math.min(this.width / cols, this.height / rows));
    const ox = (this.width - cols * finalCell) * 0.5;
    const oy = (this.height - rows * finalCell) * 0.5;
    return { cell: finalCell, ox, oy };
  }

  private bindInput(): void {
    const touchAt = (clientX: number, clientY: number, isDrag: boolean) => {
      if (!this.level) return;
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const art = this.level.art;
      const rows = art.length;
      const cols = art[0].length;
      const x = ((clientX - rect.left) / rect.width) * this.width;
      const y = ((clientY - rect.top) / rect.height) * this.height;
      const { cell, ox, oy } = this.getGridMetrics(rows, cols);
      const c = Math.floor((x - ox) / cell);
      const r = Math.floor((y - oy) / cell);
      if (r < 0 || r >= rows || c < 0 || c >= cols) return;

      const centerIdx = r * cols + c;
      if (isDrag && centerIdx === this.lastTouchedCell) return;
      this.lastTouchedCell = centerIdx;

      AudioFX.unlock();
      const radius = Math.max(1, Math.round(14 / Math.max(4, cell)));
      for (let dr = -radius; dr <= radius; dr++) {
        for (let dc = -radius; dc <= radius; dc++) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
            const d = Math.hypot(dr, dc) / radius;
            if (d <= 1.25) {
              const k = nr * cols + nc;
              const strength = Math.max(0.22, 1 - d * 0.65);
              const cur = this.pulses.get(k) || 0;
              if (strength > cur) this.pulses.set(k, strength);
            }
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
    this.rebuildBaseCache();
  }

  private rebuildBaseCache(): void {
    const lvl = this.level;
    if (!lvl) {
      this.baseCache = null;
      return;
    }
    const { width: w, height: h, dpr } = this;
    const rows = lvl.art.length;
    const cols = lvl.art[0].length;
    const total = rows * cols;
    // Use pre-baked static tile cache for dense pixelated maps (> 700 beads) so idle/touch loop stays < 0.5ms/frame!
    if (total <= 700) {
      this.baseCache = null;
      return;
    }
    const cv = document.createElement('canvas');
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    const g = cv.getContext('2d', { alpha: false });
    if (!g) {
      this.baseCache = null;
      return;
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const pal = getLevelPalette(lvl);
    g.fillStyle = pal[0] || '#cfe8ff';
    g.fillRect(0, 0, w, h);

    const { cell, ox, oy } = this.getGridMetrics(rows, cols);
    const pad = Math.max(0.35, cell * 0.05);
    const sz = Math.max(1.2, cell - pad * 2);
    for (let r = 0; r < rows; r++) {
      const y = oy + r * cell;
      if (y + cell < -2 || y > h + 2) continue;
      for (let c = 0; c < cols; c++) {
        const x = ox + c * cell;
        if (x + cell < -2 || x > w + 2) continue;
        const id = resolveCellColorId(lvl, lvl.art[r][c]);
        const hex = pal[id] || pal[0];
        g.fillStyle = hex;
        g.fillRect(x + pad, y + pad, sz, sz);
        if (cell >= 5.5) {
          g.fillStyle = 'rgba(255, 255, 255, 0.30)';
          g.fillRect(x + pad + sz * 0.14, y + pad + sz * 0.12, sz * 0.42, sz * 0.18);
        }
      }
    }
    this.baseCache = cv;
  }

  setArtwork(level: LevelDef): void {
    const changed = !this.level || this.level.id !== level.id;
    this.level = level;
    if (changed) {
      this.pulses.clear();
      this.rebuildBaseCache();
      const rows = level.art.length;
      const cols = level.art[0].length;
      const mr = (rows / 2) | 0;
      const mc = (cols / 2) | 0;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const nr = mr + dr;
          const nc = mc + dc;
          if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
            const d = Math.hypot(dr, dc);
            if (d <= 2.4) this.pulses.set(nr * cols + nc, Math.max(0.25, 1 - d * 0.28));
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
    const pal = getLevelPalette(lvl);
    const { cell, ox, oy } = this.getGridMetrics(rows, cols);

    if (this.baseCache) {
      g.drawImage(this.baseCache, 0, 0, w, h);
      for (const [idx, pulse] of this.pulses.entries()) {
        const r = (idx / cols) | 0;
        const c = idx - r * cols;
        const x = ox + c * cell;
        const y = oy + r * cell;
        const boost = pulse * Math.min(2.5, cell * 0.25);
        g.fillStyle = `rgba(255, 252, 232, ${(pulse * 0.55).toFixed(3)})`;
        g.fillRect(x - boost * 0.5, y - boost * 0.5, cell + boost, cell + boost);
      }
      return;
    }

    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#d8edff');
    bg.addColorStop(0.55, '#eef6ff');
    bg.addColorStop(1, '#fae8dc');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);

    const basePad = Math.max(0.8, cell * 0.045);

    for (let r = 0; r < rows; r++) {
      const rowY = oy + r * cell;
      if (rowY + cell < -4 || rowY > h + 4) continue;
      for (let c = 0; c < cols; c++) {
        const colX = ox + c * cell;
        if (colX + cell < -4 || colX > w + 4) continue;

        const idx = r * cols + c;
        const id = resolveCellColorId(lvl, art[r][c]);
        const hex = pal[id] || pal[0];
        const pulse = this.pulses.get(idx) || 0;
        const wave = this.reducedMotion
          ? 0
          : Math.sin(this.clock * 1.45 - (c * 0.22 + r * 0.18)) * 0.5 + 0.5;

        const lift = pulse * 2.2;
        const pad = Math.max(0.4, basePad - pulse * 0.8);
        const x = colX + pad;
        const y = rowY + pad - lift;
        const tw = cell - pad * 2;
        const th = cell - pad * 2;
        const rad = Math.max(2.2, Math.min(tw * 0.26, 9));

        g.fillStyle = 'rgba(42, 38, 56, 0.14)';
        rrPath(g, x, y + 1.4 + lift * 0.5, tw, th, rad);
        g.fill();

        const boost = Math.round(pulse * 18 + wave * 5);
        const grad = g.createLinearGradient(x, y, x, y + th);
        grad.addColorStop(0, shadeHex(hex, 22 + boost));
        grad.addColorStop(0.54, shadeHex(hex, boost));
        grad.addColorStop(1, shadeHex(hex, -15 + Math.round(pulse * 8)));
        g.fillStyle = grad;
        rrPath(g, x, y, tw, th, rad);
        g.fill();

        g.strokeStyle =
          pulse > 0.05
            ? `rgba(255, 255, 255, ${(0.45 + pulse * 0.5).toFixed(2)})`
            : 'rgba(255, 255, 255, 0.36)';
        g.lineWidth = Math.max(0.8, cell * 0.04);
        rrPath(g, x + 0.6, y + 0.6, Math.max(2, tw - 1.2), Math.max(2, th - 1.2), Math.max(1.5, rad - 0.5));
        g.stroke();

        g.fillStyle = `rgba(255, 255, 255, ${(0.38 + wave * 0.12 + pulse * 0.24).toFixed(2)})`;
        const gx = x + tw * 0.16;
        const gy = y + th * 0.13;
        const gw = Math.max(2.5, tw * 0.36);
        const gh = Math.max(1.5, th * 0.14);
        rrPath(g, gx, gy, gw, gh, gh * 0.5);
        g.fill();

        if (cell >= 18) {
          g.beginPath();
          g.arc(gx + gw + tw * 0.1, gy + gh * 0.55, Math.max(0.9, cell * 0.042), 0, Math.PI * 2);
          g.fill();
        }
      }
    }
  }
}
