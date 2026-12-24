import { describe, expect, it } from 'vitest';
import { createDerangement } from '../src/core/algorithms';
import { resolveCellColorId } from '../src/core/palette';
import {
  LEVELS,
  QUICK_MICRO_LEVELS,
  QUICK_SPRINT_LEVELS,
  validateLevelCatalog,
  ZEN_LEVELS
} from '../src/levels/catalogs';

describe('Mosaico Puro — Validação Estrutural e Matemática dos Catálogos', () => {
  it('valida 100% de LEVELS (Clássico: 12 fases) sem violar maxColor <= 50%', () => {
    expect(LEVELS.length).toBeGreaterThanOrEqual(12);
    const issues = validateLevelCatalog('LEVELS', LEVELS, true);
    expect(issues).toEqual([]);
  });

  it('valida 100% de ZEN_LEVELS (Zen: 12 fases) com dimensões retangulares e paleta válida', () => {
    expect(ZEN_LEVELS.length).toBeGreaterThanOrEqual(12);
    const issues = validateLevelCatalog('ZEN_LEVELS', ZEN_LEVELS, false);
    expect(issues).toEqual([]);
  });

  it('valida 100% de QUICK_SPRINT_LEVELS (8×8: 8 fases) sem violar maxColor <= 50%', () => {
    expect(QUICK_SPRINT_LEVELS.length).toBeGreaterThanOrEqual(8);
    const issues = validateLevelCatalog('QUICK_SPRINT_LEVELS', QUICK_SPRINT_LEVELS, true);
    expect(issues).toEqual([]);
  });

  it('valida 100% de QUICK_MICRO_LEVELS (6×6: 8 fases) sem violar maxColor <= 50%', () => {
    expect(QUICK_MICRO_LEVELS.length).toBeGreaterThanOrEqual(8);
    const issues = validateLevelCatalog('QUICK_MICRO_LEVELS', QUICK_MICRO_LEVELS, true);
    expect(issues).toEqual([]);
  });

  it('garante 0 peças pré-travadas (100% derangement) em todas as fases de Clássico, Sprint e Micro ao longo de 25 sementes', () => {
    let seed = 42;
    const rng = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const derangementCatalogs = [
      ...LEVELS,
      ...QUICK_SPRINT_LEVELS,
      ...QUICK_MICRO_LEVELS
    ];

    for (const lvl of derangementCatalogs) {
      const rows = lvl.art.length;
      const cols = lvl.art[0].length;
      const target = new Uint8Array(rows * cols);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          target[r * cols + c] = resolveCellColorId(lvl, lvl.art[r][c]);
        }
      }

      for (let trial = 0; trial < 25; trial++) {
        const der = createDerangement(target, rows, cols, rng);
        expect(der.length).toBe(target.length);
        for (let i = 0; i < target.length; i++) {
          expect(der[i], `Fixed point em ${lvl.id} cell ${i} trial ${trial}`).not.toBe(target[i]);
        }
      }
    }
  });
});
