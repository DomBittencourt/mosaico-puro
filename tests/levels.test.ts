import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { createDerangement } from '../src/core/algorithms';
import { resolveCellColorId } from '../src/core/palette';
import {
  DIFFICULTY_TIERS,
  LEVELS,
  QUICK_MICRO_LEVELS,
  QUICK_SPRINT_LEVELS,
  validateLevelCatalog,
  ZEN_LEVELS
} from '../src/levels/catalogs';

describe('Mosaico Puro — Validação Estrutural, 6 Níveis HD e Matemática dos Catálogos', () => {
  it('valida 100% de LEVELS (Clássico: 12 obras HD) sem violar maxColor <= 50%', () => {
    expect(LEVELS.length).toBeGreaterThanOrEqual(12);
    const issues = validateLevelCatalog('LEVELS', LEVELS, true);
    expect(issues).toEqual([]);
  });

  it('cobre todos os 6 níveis (Iniciante → Lendário) com imagens HD reais existentes em public/artworks/', () => {
    expect(DIFFICULTY_TIERS.map((t) => t.id)).toEqual([
      'iniciante',
      'aprendiz',
      'intermediario',
      'avancado',
      'profissional',
      'lendario'
    ]);

    for (const tier of DIFFICULTY_TIERS) {
      const inClassic = LEVELS.filter((l) => l.tier === tier.id);
      const inZen = ZEN_LEVELS.filter((l) => l.tier === tier.id);
      expect(inClassic.length, `Faltam obras Clássico no nível ${tier.id}`).toBeGreaterThanOrEqual(2);
      expect(inZen.length, `Faltam obras Zen no nível ${tier.id}`).toBeGreaterThanOrEqual(2);
    }

    for (const lvl of [...LEVELS, ...ZEN_LEVELS, ...QUICK_SPRINT_LEVELS, ...QUICK_MICRO_LEVELS]) {
      expect(lvl.imageUrl, `Obra ${lvl.id} sem imageUrl HD`).toBeTruthy();
      const rel = lvl.imageUrl!.replace(/^\.\//, '');
      const abs = path.resolve('public', rel);
      expect(fs.existsSync(abs), `Arquivo de arte ausente: ${abs}`).toBe(true);
    }
  });

  it('valida 100% de ZEN_LEVELS (Zen: 12 obras HD) com dimensões retangulares e paleta válida', () => {
    expect(ZEN_LEVELS.length).toBeGreaterThanOrEqual(12);
    const issues = validateLevelCatalog('ZEN_LEVELS', ZEN_LEVELS, false);
    expect(issues).toEqual([]);
  });

  it('valida 100% de QUICK_SPRINT_LEVELS (8×8: 8 recortes HD) sem violar maxColor <= 50%', () => {
    expect(QUICK_SPRINT_LEVELS.length).toBeGreaterThanOrEqual(8);
    const issues = validateLevelCatalog('QUICK_SPRINT_LEVELS', QUICK_SPRINT_LEVELS, true);
    expect(issues).toEqual([]);
  });

  it('valida 100% de QUICK_MICRO_LEVELS (6×6: 8 recortes HD) sem violar maxColor <= 50%', () => {
    expect(QUICK_MICRO_LEVELS.length).toBeGreaterThanOrEqual(8);
    const issues = validateLevelCatalog('QUICK_MICRO_LEVELS', QUICK_MICRO_LEVELS, true);
    expect(issues).toEqual([]);
  });

  it('garante 0 peças pré-travadas (100% derangement) do Iniciante (150) ao Lendário (2.646) em 15 sementes', () => {
    let seed = 42;
    const rng = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const derangementCatalogs = [...LEVELS, ...QUICK_SPRINT_LEVELS, ...QUICK_MICRO_LEVELS];

    for (const lvl of derangementCatalogs) {
      const rows = lvl.art.length;
      const cols = lvl.art[0].length;
      const target = new Uint8Array(rows * cols);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          target[r * cols + c] = resolveCellColorId(lvl, lvl.art[r][c]);
        }
      }

      for (let trial = 0; trial < 15; trial++) {
        const der = createDerangement(target, rows, cols, rng);
        expect(der.length).toBe(target.length);
        for (let i = 0; i < target.length; i++) {
          expect(der[i], `Fixed point em ${lvl.id} cell ${i} trial ${trial}`).not.toBe(target[i]);
        }
      }
    }
  });
});
