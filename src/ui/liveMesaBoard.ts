import { AudioFX } from '../audio/audioFx';
import { Bridge } from '../bridge/platformBridge';
import { COLOR_HEX, KEY_TO_ID, shadeHex } from '../core/palette';
import type { LevelDef } from '../core/types';
import { rrPath } from './sprites';

/**
 * Full-Bleed Living Mosaic Stage for the Option B Hub ("Mesa Viva Full-Bleed").
 * Renders crisp, vibrant vector cabochon tiles at native screen resolution (zero blurry upscaling!)
 * so the artwork stays crystal-clear whether 6x6, 8x8, 16x16 or 20x20, on mobile or desktop.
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

  private getGridMetrics(rows: number, cols: number): { cell: number; ox: number; oy: number } {
    // Fit nicely without absurd giant upscaled squares on 8x8 or wide screens
    const coverCell = Math.max(this.width / cols, this.height / rows);
    const cell = Math.min(coverCell, 42);
    // If capped on very small grids (e.g. 8x8), tile-fit centered nicely inside the stage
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
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
            const k = nr * cols + nc;
            const strength = Math.max(0.25, 1 - Math.hypot(dr, dc) * 0.28);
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

    for (const [k, p] of this.pulses.entries()) {
      const next = p - dt * 2.4;
      if (next <= 0) this.pulses.delete(k);
      else this.pulses.set(k, next);
    }

    this.draw();
    if (this.active && !this.reducedMotion) {
      this.rafId = requestAnimationFrame(this.loop);
    }
  };

  private draw(): void {
    const ctx = this.ctx;
    const lvl = this.level;
    if (!ctx || !lvl) return;

    const { width: w, height: h, dpr } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Sunlit background fill behind tiles
    const skyBg = ctx.createLinearGradient(0, 0, 0, h);
    skyBg.addColorStop(0, '#c8e7ff');
    skyBg.addColorStop(1, '#e8f4ff');
    ctx.fillStyle = skyBg;
    ctx.fillRect(0, 0, w, h);

    const art = lvl.art;
    const rows = art.length;
    const cols = art[0].length;
    const { cell, ox, oy } = this.getGridMetrics(rows, cols);
    const t = this.clock;

    for (let r = 0; r < rows; r++) {
      const rowStr = art[r];
      for (let c = 0; c < cols; c++) {
        const key = r * cols + c;
        const p = this.pulses.get(key) || 0;
        const cid = KEY_TO_ID[rowStr[c]] ?? 0;
        const hex = COLOR_HEX[cid];
        const scale = 1 + Math.sin(p * Math.PI) * 0.2;
        const s = cell * 0.9 * scale;
        const cx = ox + (c + 0.5) * cell;
        const cy = oy + (r + 0.5) * cell;
        const x = cx - s * 0.5;
        const y = cy - s * 0.5;
        const rad = Math.max(3, s * 0.24);

        // Crisp native vector cabochon tile (never blurry at any screen size!)
        const grad = ctx.createLinearGradient(x, y, x, y + s);
        grad.addColorStop(0, shadeHex(hex, 18));
        grad.addColorStop(0.55, hex);
        grad.addColorStop(1, shadeHex(hex, -14));
        ctx.fillStyle = grad;
        rrPath(ctx, x, y, s, s, rad);
        ctx.fill();

        // Delicate specular top glint + sunlit breathing shimmer wave
        const wave = Math.sin(t * 1.8 - (r + c) * 0.38);
        const glintAlpha = Math.min(0.75, 0.28 + (wave > 0.65 ? 0.22 : 0) + p * 0.42);
        ctx.fillStyle = `rgba(255, 255, 255, ${glintAlpha})`;
        rrPath(ctx, x + s * 0.16, y + s * 0.14, s * 0.38, s * 0.14, Math.max(2, s * 0.07));
        ctx.fill();
      }
    }
  }
}
