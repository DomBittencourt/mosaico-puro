import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

function createMock2DContext() {
  return {
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    globalAlpha: 1,
    font: '12px sans-serif',
    textAlign: 'center',
    textBaseline: 'middle',
    scale: vi.fn(),
    setTransform: vi.fn(),
    clearRect: vi.fn(),
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    arc: vi.fn(),
    arcTo: vi.fn(),
    ellipse: vi.fn(),
    closePath: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    clip: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    drawImage: vi.fn(),
    fillText: vi.fn(),
    strokeText: vi.fn(),
    createLinearGradient: () => ({ addColorStop: vi.fn() }),
    createRadialGradient: () => ({ addColorStop: vi.fn() })
  };
}

describe('Mosaico Puro — Smoke Test Integrado dos 3 Modos & UI Hub', () => {
  beforeEach(() => {
    const html = fs.readFileSync(path.resolve('index.html'), 'utf8');
    const bodyMatch = html.match(/<body>([\s\S]*?)<script/i);
    document.body.innerHTML = bodyMatch ? bodyMatch[1] : '';
    const store = new Map<string, string>();
    Object.defineProperty(window, 'localStorage', {
      value: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, String(v)),
        removeItem: (k: string) => store.delete(k),
        clear: () => store.clear()
      },
      configurable: true
    });

    Object.defineProperty(window, 'innerWidth', { value: 390, configurable: true });
    Object.defineProperty(window, 'innerHeight', { value: 844, configurable: true });

    HTMLCanvasElement.prototype.getContext = vi.fn(() => createMock2DContext() as unknown as CanvasRenderingContext2D) as unknown as typeof HTMLCanvasElement.prototype.getContext;
  });

  it('inicializa o Hub Biblioteca, alterna entre Clássico, Zen e Rápida (3 submodos) e navega pelas 4 abas inferiores', async () => {
    const { startMosaicoPuroApp } = await import('../src/main');
    startMosaicoPuroApp();
    // Wait microtasks for async boot()
    await new Promise((r) => setTimeout(r, 25));

    // 1. Clássico mode active by default with Live Mesa Board + 12 cards
    const hubTitle = document.getElementById('hub-title')!;
    expect(hubTitle.textContent).toBe('Casa no Campo');
    expect(document.getElementById('hub-live-mosaic')).not.toBeNull();
    expect(document.getElementById('btn-mesa-play')).not.toBeNull();
    expect(document.getElementById('mesa-drawer')).not.toBeNull();
    const classicCards = document.querySelectorAll('#hub-scroll .art-card');
    expect(classicCards.length).toBeGreaterThanOrEqual(12);
    // Mystery cards have .mystery-veil with 10 motes and NO yellow star svg
    const firstVeil = classicCards[0].querySelector('.mystery-veil');
    expect(firstVeil).not.toBeNull();
    expect(firstVeil!.querySelectorAll('.mote').length).toBe(10);

    // 2. Switch to Zen mode
    const zenTab = document.querySelector<HTMLButtonElement>('.mode-pill[data-mode="zen"]')!;
    zenTab.click();
    expect(document.getElementById('hub-screen')!.getAttribute('data-mode')).toBe('zen');
    const zenCards = document.querySelectorAll('#hub-scroll .art-card');
    expect(zenCards.length).toBeGreaterThanOrEqual(12);

    // 3. Switch to Rápida mode -> 3 direct playable quick-cards + 8x8 gallery
    const rapidaTab = document.querySelector<HTMLButtonElement>('.mode-pill[data-mode="rapida"]')!;
    rapidaTab.click();
    expect(document.getElementById('hub-screen')!.getAttribute('data-mode')).toBe('rapida');
    const quickCards = document.querySelectorAll('#hub-scroll .quick-card');
    expect(quickCards.length).toBe(3);
    const sprintGallery = document.querySelectorAll('#hub-scroll .art-card');
    expect(sprintGallery.length).toBeGreaterThanOrEqual(8);

    // 4. Launch Sprint 8x8 directly from Quick Card 0 -> hides Hub and enters board
    (quickCards[0] as HTMLButtonElement).click();
    const hubScreen = document.getElementById('hub-screen')!;
    expect(hubScreen.classList.contains('hidden')).toBe(true);
    expect(document.getElementById('ui-level')!.textContent).toBe('Sprint 8×8');

    // Return to Hub and test bottom tabs (Coleções, Diário, Trabalhos) -> drawer expands cleanly
    document.getElementById('btn-levels')!.click();
    expect(hubScreen.classList.contains('hidden')).toBe(false);

    document.querySelector<HTMLButtonElement>('.nav-tab[data-tab="colecoes"]')!.click();
    expect(hubScreen.classList.contains('drawer-expanded')).toBe(true);
    expect(document.querySelectorAll('.hub-section-card').length).toBe(3);

    document.querySelector<HTMLButtonElement>('.nav-tab[data-tab="diario"]')!.click();
    expect(document.querySelectorAll('.hub-week .day-dot').length).toBe(7);

    document.querySelector<HTMLButtonElement>('.nav-tab[data-tab="trabalhos"]')!.click();
    expect(document.querySelector('.empty-state')).not.toBeNull();
  });
});
