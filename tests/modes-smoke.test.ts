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

describe('Mosaico Puro — Smoke Test Integrado dos 3 Modos, 6 Níveis & UI Hub', () => {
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

    HTMLCanvasElement.prototype.getContext = vi.fn(
      () => createMock2DContext() as unknown as CanvasRenderingContext2D
    ) as unknown as typeof HTMLCanvasElement.prototype.getContext;
  });

  it('inicializa o Hub com Iniciante HD, filtra os 6 níveis até Lendário, alterna Zen/Rápida e navega pelas 4 abas', async () => {
    const { startMosaicoPuroApp } = await import('../src/main');
    startMosaicoPuroApp();
    await new Promise((r) => setTimeout(r, 25));

    // 1. Clássico mode active by default with Iniciante HD masterpiece on the Live Mesa Stage
    const hubTitle = document.getElementById('hub-title')!;
    const hubKicker = document.getElementById('hub-kicker')!;
    expect(hubTitle.textContent).toBe('Falésias de Esmeralda');
    expect(hubKicker.textContent).toContain('Iniciante');
    expect(hubKicker.textContent).toContain('10×15');

    const classicCards = document.querySelectorAll('#hub-scroll .art-card');
    expect(classicCards.length).toBe(12);
    const firstVeil = classicCards[0].querySelector('.mystery-veil');
    expect(firstVeil).not.toBeNull();
    expect(firstVeil!.querySelectorAll('.mote').length).toBe(10);

    // 2. Filter by Lendário tier -> puts Vila sob o Crepúsculo (42x63) on stage and shows 2 Lendário cards
    const lendarioBtn = document.querySelector<HTMLButtonElement>('.hub-cat-btn[data-tier="lendario"]')!;
    expect(lendarioBtn).not.toBeNull();
    lendarioBtn.click();
    expect(hubTitle.textContent).toBe('Vila sob o Crepúsculo');
    expect(hubKicker.textContent).toContain('Lendário');
    expect(hubKicker.textContent).toContain('42×63');
    expect(document.querySelectorAll('#hub-scroll .art-card').length).toBe(2);

    // 3. Switch to Zen mode -> resets tier filter to Todos (12 obras)
    const zenTab = document.querySelector<HTMLButtonElement>('.mode-pill[data-mode="zen"]')!;
    zenTab.click();
    expect(document.getElementById('hub-screen')!.getAttribute('data-mode')).toBe('zen');
    expect(document.querySelectorAll('#hub-scroll .art-card').length).toBe(12);

    // 4. Switch to Rápida mode -> 3 direct playable quick-cards + 8x8 HD crops gallery
    const rapidaTab = document.querySelector<HTMLButtonElement>('.mode-pill[data-mode="rapida"]')!;
    rapidaTab.click();
    expect(document.getElementById('hub-screen')!.getAttribute('data-mode')).toBe('rapida');
    const quickCards = document.querySelectorAll('#hub-scroll .quick-card');
    expect(quickCards.length).toBe(3);
    const sprintGallery = document.querySelectorAll('#hub-scroll .art-card');
    expect(sprintGallery.length).toBe(8);

    // 5. Launch Sprint 8x8 directly from Quick Card 0 -> hides Hub and enters board
    (quickCards[0] as HTMLButtonElement).click();
    const hubScreen = document.getElementById('hub-screen')!;
    expect(hubScreen.classList.contains('hidden')).toBe(true);
    expect(document.getElementById('ui-level')!.textContent).toBe('Sprint 8×8');

    // Return to Hub and test bottom tabs (Coleções, Diário, Trabalhos)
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
