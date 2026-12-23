declare global {
  interface Window {
    webkitAudioContext?: typeof AudioContext;
  }
}

class ProceduralAudioFX {
  private ctx: AudioContext | null = null;
  public enabled = true;
  private readonly scale = [
    392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51
  ];

  unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        try {
          this.ctx = new AC();
        } catch {
          // AudioContext blocked or unsupported
        }
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  suspend(): void {
    if (this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    }
  }

  resumeIfUnlocked(): void {
    if (this.enabled && this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setEnabled(v: boolean): void {
    this.enabled = Boolean(v);
    if (typeof document !== 'undefined') {
      const onEl = document.getElementById('ic-sound-on');
      const offEl = document.getElementById('ic-sound-off');
      if (onEl) onEl.style.display = this.enabled ? 'block' : 'none';
      if (offEl) offEl.style.display = this.enabled ? 'none' : 'block';
    }
  }

  playLift(count: number): void {
    if (!this.enabled || !this.ctx) return;
    const taps = Math.min(3, Math.max(1, (count + 2) >> 1));
    for (let i = 0; i < taps; i++) {
      const now = this.ctx.currentTime + i * 0.03;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const f = 330 + i * 68 + Math.min(count, 10) * 9;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 1.24, now + 0.07);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.075, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.09);
    }
  }

  playLower(): void {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(330, now);
    osc.frequency.exponentialRampToValueAtTime(215, now + 0.065);
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  /**
   * Subtle ceramic-glass tactile "plip" when switching tabs, categories or modes in the Hub.
   */
  playUiTick(pitchStep = 0): void {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 587.33, 659.25, 783.99, 880.0];
    const f = notes[((pitchStep % notes.length) + notes.length) % notes.length];
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f, now);
    osc.frequency.exponentialRampToValueAtTime(f * 1.12, now + 0.045);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.052, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.068);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.072);
  }

  /**
   * Warm two-note marimba chime when switching top game modes (Clássico | Zen | Rápida).
   */
  playModeChime(modeIdx: number): void {
    if (!this.enabled || !this.ctx) return;
    const ctx = this.ctx;
    const chords: Array<[number, number]> = [
      [523.25, 659.25], // Clássico: sunlit C-E
      [440.0, 587.33],  // Zen: calm A-D
      [587.33, 880.0]   // Rápida: bright D-A
    ];
    const pair = chords[modeIdx] ?? chords[0];
    pair.forEach((f, i) => {
      const t0 = ctx.currentTime + i * 0.045;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t0);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.065, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.16);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.17);
    });
  }

  playPark(): void {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(285, now);
    osc.frequency.exponentialRampToValueAtTime(210, now + 0.055);
    g.gain.setValueAtTime(0.055, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  playSnapNote(stepIndex: number, comboBoost = 0): void {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const pitchLift = Math.min(4, Math.floor(comboBoost / 3));
    const f = this.scale[(stepIndex + pitchLift) % this.scale.length];
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc1.type = 'sine';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(f, now);
    osc2.frequency.setValueAtTime(f * (comboBoost >= 4 ? 2.5 : 2), now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(Math.min(0.125, 0.095 + comboBoost * 0.004), now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    const g2 = this.ctx.createGain();
    g2.gain.setValueAtTime(Math.min(0.32, 0.2 + comboBoost * 0.015), now);
    osc1.connect(g);
    osc2.connect(g2);
    g2.connect(g);
    g.connect(this.ctx.destination);
    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.23);
    osc2.stop(now + 0.23);
  }

  playBlocked(): void {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(170, now);
    osc.frequency.exponentialRampToValueAtTime(118, now + 0.08);
    g.gain.setValueAtTime(0.075, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  playZoneComplete(): void {
    if (!this.enabled || !this.ctx) return;
    const ctx = this.ctx;
    [523.25, 659.25, 783.99].forEach((f, i) => {
      const now = ctx.currentTime + i * 0.055;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.09, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.3);
    });
  }

  playColorComplete(): void {
    if (!this.enabled || !this.ctx) return;
    const ctx = this.ctx;
    [523.25, 659.25, 783.99, 987.77, 1174.66].forEach((f, i) => {
      const now = ctx.currentTime + i * 0.05;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.095, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.4);
    });
  }

  playReveal(): void {
    if (!this.enabled || !this.ctx) return;
    const ctx = this.ctx;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const now = ctx.currentTime + i * 0.065;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.085, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.36);
    });
  }

  playTornado(): void {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const dur = 1.65;
    const bufLen = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) data[i] = (Math.random() * 2 - 1) * 0.45;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.Q.setValueAtTime(2.6, now);
    filt.frequency.setValueAtTime(260, now);
    filt.frequency.exponentialRampToValueAtTime(980, now + 0.85);
    filt.frequency.exponentialRampToValueAtTime(340, now + dur);

    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.001, now);
    ng.gain.linearRampToValueAtTime(0.11, now + 0.35);
    ng.gain.linearRampToValueAtTime(0.09, now + 1.15);
    ng.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filt);
    filt.connect(ng);
    ng.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + dur);

    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.78);
    osc.frequency.exponentialRampToValueAtTime(390, now + 1.45);
    og.gain.setValueAtTime(0.001, now);
    og.gain.linearRampToValueAtTime(0.04, now + 0.3);
    og.gain.exponentialRampToValueAtTime(0.001, now + 1.5);
    osc.connect(og);
    og.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 1.52);
  }

  /**
   * Grand "Boom de Dopamina" Symphony:
   * Shimmering rising celesta harp arpeggio + warm major9 chord + sparkle chime bell.
   */
  playGrandWin(): void {
    if (!this.enabled || !this.ctx) return;
    const ctx = this.ctx;
    const base = ctx.currentTime;

    // 1. Rising crystalline celesta cascade
    const run = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51, 1567.98];
    run.forEach((f, i) => {
      const t0 = base + i * 0.062;
      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const g = ctx.createGain();
      const gOver = ctx.createGain();
      osc.type = 'triangle';
      overtone.type = 'sine';
      osc.frequency.setValueAtTime(f, t0);
      overtone.frequency.setValueAtTime(f * 2, t0);

      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.105, t0 + 0.014);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.56);

      gOver.gain.setValueAtTime(0.28, t0);
      osc.connect(g);
      overtone.connect(gOver);
      gOver.connect(g);
      g.connect(ctx.destination);

      osc.start(t0);
      overtone.start(t0);
      osc.stop(t0 + 0.58);
      overtone.stop(t0 + 0.58);
    });

    // 2. Warm sunlit C-major9 pad bloom at climax (t + 0.42s)
    const chord = [261.63, 392.0, 493.88, 587.33, 659.25];
    chord.forEach((f) => {
      const t0 = base + 0.42;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t0);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.045, t0 + 0.12);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 1.18);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 1.2);
    });
  }
}

export const AudioFX = new ProceduralAudioFX();
