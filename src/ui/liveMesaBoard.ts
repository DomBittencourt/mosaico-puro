import { AudioFX } from '../audio/audioFx';
import { Bridge } from '../bridge/platformBridge';
import { getLevelPalette, resolveCellColorId, shadeHex } from '../core/palette';
import type { LevelDef } from '../core/types';
import { rrPath } from './sprites';

interface MesaSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  maxLife: number;
  color: string;
}

/**
 * Full-Bleed Living Mosaic Stage for the Option B Hub ("Mesa Viva Full-Bleed").
 * Tapping or sweeping a finger across the Hub model triggers a rich, unmistakable
 * physical ripple: lifted cabochon stones (+24% scale, specular flash, drop shadow)
 * and luminous sparks at 60 FPS on both standard and dense Legendary grids.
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
  private sparks: MesaSpark[] = [];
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

  private spawnTouchSparks(x: number, y: number, hex: string, count: number): void {
    if (this.reducedMotion || this.sparks.length > 60) return;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 28 + Math.random() * 68;
      const life = 0.32 + Math.random() * 0.24;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 24,
        r: 2.2 + Math.random() * 2.2,
        life,
        maxLife: life,
        color: i % 2 === 0 ? '#ffffff' : hex
      });
    }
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
      // Generous physical finger radius (~58px) so the ripple feels unmistakably vivid on every density
      const radius = Math.max(2, Math.min(5, Math.round(54 / Math.max(6, cell))));
      for (let dr = -radius; dr <= radius; dr++) {
        for (let dc = -radius; dc <= radius; dc++) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
            const d = Math.hypot(dr, dc) / radius;
            if (d <= 1.15) {
              const k = nr * cols + nc;
              const strength = Math.max(0.32, 1.18 - d * 0.72);
              const cur = this.pulses.get(k) || 0;
              if (strength > cur) this.pulses.set(k, strength);
            }
          }
        }
      }

      const pal = getLevelPalette(this.level);
      const centerColor = pal[resolveCellColorId(this.level, art[r][c])] || '#ffd046';
      this.spawnTouchSparks(x, y, centerColor, isDrag ? 3 : 6);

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
      this.sparks.length = 0;
      this.rebuildBaseCache();
      const rows = level.art.length;
      const cols = level.art[0].length;
      const mr = (rows / 2) | 0;
      const mc = (cols / 2) | 0;
      for (let dr = -3; dr <= 3; dr++) {
        for (let dc = -3; dc <= 3; dc++) {
          const nr = mr + dr;
          const nc = mc + dc;
          if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
            const d = Math.hypot(dr, dc);
            if (d <= 3.2) this.pulses.set(nr * cols + nc, Math.max(0.3, 1.1 - d * 0.25));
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
      const nv = v - dt * 1.45;
      if (nv <= 0.01) this.pulses.delete(k);
      else this.pulses.set(k, nv);
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.sparks.splice(i, 1);
        continue;
      }
      s.vy += 120 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
    }

    this.draw();
    if (this.active && !this.reducedMotion) {
      this.rafId = requestAnimationFrame(this.loop);
    }
  };

  private drawSparks(g: CanvasRenderingContext2D): void {
    if (!this.sparks.length) return;
    for (let i = 0; i < this.sparks.length; i++) {
      const s = this.sparks[i];
      const a = Math.max(0, s.life / s.maxLife);
      g.globalAlpha = a * 0.92;
      g.fillStyle = s.color;
      g.beginPath();
      g.moveTo(s.x, s.y - s.r);
      g.lineTo(s.x + s.r, s.y);
      g.lineTo(s.x, s.y + s.r);
      g.lineTo(s.x - s.r, s.y);
      g.closePath();
      g.fill();
    }
    g.globalAlpha = 1;
  }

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
      // Draw rippled tiles as genuinely lifted, popped glossy cabochons over the cached dense map!
      for (const [idx, rawPulse] of this.pulses.entries()) {
        const pulse = Math.min(1, rawPulse);
        const r = (idx / cols) | 0;
        const c = idx - r * cols;
        const id = resolveCellColorId(lvl, art[r][c]);
        const hex = pal[id] || pal[0];
        const lift = pulse * 6.5;
        const scale = 1 + pulse * 0.34;
        const tw = Math.max(4, cell * scale);
        const cx = ox + (c + 0.5) * cell;
        const cy = oy + (r + 0.5) * cell;
        const x = cx - tw * 0.5;
        const y = cy - tw * 0.5 - lift;
        const rad = Math.max(1.5, tw * 0.25);

        g.fillStyle = `rgba(20, 18, 28, ${(pulse * 0.32).toFixed(3)})`;
        rrPath(g, x, cy - tw * 0.5 + 2.5, tw, tw, rad);
        g.fill();

        g.fillStyle = shadeHex(hex, Math.round(pulse * 28));
        rrPath(g, x, y, tw, tw, rad);
        g.fill();

        g.strokeStyle = `rgba(255, 255, 255, ${(pulse * 0.92).toFixed(3)})`;
        g.lineWidth = 1.25;
        rrPath(g, x + 0.5, y + 0.5, tw - 1, tw - 1, rad);
        g.stroke();
      }
      this.drawSparks(g);
      return;
    }

    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#d8edff');
    bg.addColorStop(0.55, '#eef6ff');
    bg.addColorStop(1, '#fae8dc');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);

    const basePad = Math.max(0.8, cell * 0.045);
    const poppedTiles: Array<{ r: number; c: number; pulse: number; hex: string }> = [];

    for (let r = 0; r < rows; r++) {
      const rowY = oy + r * cell;
      if (rowY + cell < -4 || rowY > h + 4) continue;
      for (let c = 0; c < cols; c++) {
        const colX = ox + c * cell;
        if (colX + cell < -4 || colX > w + 4) continue;

        const idx = r * cols + c;
        const id = resolveCellColorId(lvl, art[r][c]);
        const hex = pal[id] || pal[0];
        const rawPulse = this.pulses.get(idx) || 0;
        if (rawPulse > 0.04) {
          poppedTiles.push({ r, c, pulse: Math.min(1, rawPulse), hex });
          continue;
        }

        const wave = this.reducedMotion
          ? 0
          : Math.sin(this.clock * 1.5 - (c * 0.24 + r * 0.2)) * 0.5 + 0.5;
        const x = colX + basePad;
        const y = rowY + basePad;
        const tw = cell - basePad * 2;
        const th = cell - basePad * 2;
        const rad = Math.max(2.2, Math.min(tw * 0.26, 9));

        g.fillStyle = 'rgba(42, 38, 56, 0.14)';
        rrPath(g, x, y + 1.4, tw, th, rad);
        g.fill();

        const boost = Math.round(wave * 6);
        const grad = g.createLinearGradient(x, y, x, y + th);
        grad.addColorStop(0, shadeHex(hex, 22 + boost));
        grad.addColorStop(0.54, shadeHex(hex, boost));
        grad.addColorStop(1, shadeHex(hex, -15));
        g.fillStyle = grad;
        rrPath(g, x, y, tw, th, rad);
        g.fill();

        g.strokeStyle = 'rgba(255, 255, 255, 0.36)';
        g.lineWidth = Math.max(0.8, cell * 0.04);
        rrPath(g, x + 0.6, y + 0.6, Math.max(2, tw - 1.2), Math.max(2, th - 1.2), Math.max(1.5, rad - 0.5));
        g.stroke();

        g.fillStyle = `rgba(255, 255, 255, ${(0.38 + wave * 0.12).toFixed(2)})`;
        const gx = x + tw * 0.16;
        const gy = y + th * 0.13;
        const gw = Math.max(2.5, tw * 0.36);
        const gh = Math.max(1.5, th * 0.14);
        rrPath(g, gx, gy, gw, gh, gh * 0.5);
        g.fill();
      }
    }

    // Draw popped/rippled tiles LAST (on top!) with bold +22% scale, 7px lift & specular rim!
    poppedTiles.sort((a, b) => a.pulse - b.pulse);
    for (let i = 0; i < poppedTiles.length; i++) {
      const { r, c, pulse, hex } = poppedTiles[i];
      const cx = ox + (c + 0.5) * cell;
      const cy = oy + (r + 0.5) * cell;
      const scale = 1 + pulse * 0.22;
      const lift = pulse * 7.2;
      const tw = (cell - basePad * 2) * scale;
      const th = tw;
      const x = cx - tw * 0.5;
      const y = cy - th * 0.5 - lift;
      const rad = Math.max(2.6, Math.min(tw * 0.28, 11));

      g.fillStyle = `rgba(28, 24, 42, ${(0.18 + pulse * 0.22).toFixed(3)})`;
      rrPath(g, cx - tw * 0.46, cy - th * 0.44 + 3.5, tw * 0.92, th * 0.92, rad);
      g.fill();

      const grad = g.createLinearGradient(x, y, x, y + th);
      grad.addColorStop(0, shadeHex(hex, Math.round(30 + pulse * 26)));
      grad.addColorStop(0.52, shadeHex(hex, Math.round(pulse * 18)));
      grad.addColorStop(1, shadeHex(hex, -10));
      g.fillStyle = grad;
      rrPath(g, x, y, tw, th, rad);
      g.fill();

      g.strokeStyle = `rgba(255, 255, 255, ${(0.55 + pulse * 0.45).toFixed(3)})`;
      g.lineWidth = Math.max(1.4, cell * 0.065);
      rrPath(g, x + 0.8, y + 0.8, Math.max(2, tw - 1.6), Math.max(2, th - 1.6), Math.max(1.8, rad - 0.6));
      g.stroke();

      g.fillStyle = `rgba(255, 255, 255, ${(0.52 + pulse * 0.34).toFixed(3)})`;
      const gx = x + tw * 0.16;
      const gy = y + th * 0.13;
      const gw = Math.max(3, tw * 0.42);
      const gh = Math.max(1.8, th * 0.17);
      rrPath(g, gx, gy, gw, gh, gh * 0.5);
      g.fill();
    }

    this.drawSparks(g);
  }
}
