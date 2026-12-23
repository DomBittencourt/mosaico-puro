import { describe, expect, it } from 'vitest';
import { migrateSaveData } from '../src/bridge/saveMigration';
import {
  getAdjacentCluster,
  getTargetZone8,
  sortClusterByOrigin
} from '../src/core/algorithms';
import { getDailyChallengeInfo } from '../src/core/daily';
import { EMPTY } from '../src/core/palette';

describe('Mosaico Puro — Vizinhança 8-Direções (Moore) & Prioridade de Origem', () => {
  it('conecta diagonais (NE, SE, SO, NO) na vizinhança de Moore e ignora peças travadas', () => {
    // 4x4 grid with diagonal chain of color 2 at (0,0), (1,1), (2,2), and locked at (3,3)
    const rows = 4;
    const cols = 4;
    const total = 16;
    const target = new Uint8Array(total).fill(0);
    const bead = new Uint8Array(total).fill(1);
    const locked = new Uint8Array(total).fill(0);
    const reservedMask = new Uint8Array(total).fill(0);

    bead[0] = 2;  // (0,0)
    bead[5] = 2;  // (1,1) diagonal SE
    bead[10] = 2; // (2,2) diagonal SE
    bead[15] = 2; // (3,3) locked -> must NOT be picked
    locked[15] = 1;

    const cluster = getAdjacentCluster(
      { rows, cols, total, target, bead, locked, reservedMask },
      5,
      0
    );

    expect(cluster.sort((a, b) => a - b)).toEqual([0, 5, 10]);
  });

  it('ordena estritamente pela distância euclidiana à primeira peça clicada (prioridade de origem)', () => {
    // Cluster spanning row 0: cells 0, 1, 2, 3, 4; user clicked cell 3
    const cluster = [0, 1, 2, 3, 4];
    const sorted = sortClusterByOrigin(cluster, 3, 5);
    expect(sorted[0]).toBe(3);
    // Distance 1 from cell 3: cells 2 and 4
    expect(sorted.slice(1, 3).sort((a, b) => a - b)).toEqual([2, 4]);
    // Distance 2: cell 1; Distance 3: cell 0
    expect(sorted[3]).toBe(1);
    expect(sorted[4]).toBe(0);
  });

  it('detecta zonas vazias 8-conectadas excluindo células reservadas em voo', () => {
    const rows = 3;
    const cols = 3;
    const total = 9;
    const target = new Uint8Array([3, 0, 0, 0, 3, 0, 0, 0, 3]);
    const bead = new Uint8Array(total).fill(EMPTY);
    const locked = new Uint8Array(total).fill(0);
    const reservedMask = new Uint8Array(total).fill(0);
    reservedMask[8] = 1; // in-flight reservation blocks cell 8

    const emptyCluster = getAdjacentCluster(
      { rows, cols, total, target, bead, locked, reservedMask },
      0,
      1
    );
    expect(emptyCluster.sort((a, b) => a - b)).toEqual([0, 4]);

    locked[0] = 1;
    locked[4] = 1;
    locked[8] = 1;
    const zone = getTargetZone8({ rows, cols, total, target, locked }, 4, 3);
    expect(zone.allLocked).toBe(true);
    expect(zone.cells.length).toBe(3);
  });
});

describe('Mosaico Puro — Migração v7 → v8 & Separação Sprint vs. Relâmpago', () => {
  it('migra saves v7 preservando progresso Clássico, Zen e separando chaves Sprint e Relâmpago', () => {
    const legacyV7 = {
      currentLevel: 3,
      completed: [0, 2],
      revealed: [0, 1, 2],
      completedKeys: ['classico:0', 'zen:1', 'rapida:0', 'rapida:4'],
      revealedKeys: ['zen:1'],
      bestSprint: {
        'rapida-sprint:0': 29,
        'rapida-cor:2': 41
      },
      best60s: 900
    };

    const v8 = migrateSaveData(legacyV7, 12);
    expect(v8.version).toBe(8);
    expect(v8.currentLevel).toBe(3);
    expect(v8.best60s).toBe(900);
    expect(v8.completedKeys).toContain('classico:0');
    expect(v8.completedKeys).toContain('classico:2');
    expect(v8.completedKeys).toContain('zen:1');
    // Sprint 0 and Cor 2 come from exact bestSprint records
    expect(v8.completedKeys).toContain('rapida-sprint:0');
    expect(v8.completedKeys).toContain('rapida-cor:2');
    // Legacy rapida:0 must NOT falsely mark rapida-cor:0 completed!
    expect(v8.completedKeys).not.toContain('rapida-cor:0');
    // Legacy rapida:4 without bestSprint defaults safely to rapida-sprint:4
    expect(v8.completedKeys).toContain('rapida-sprint:4');
  });

  it('calcula desafio diário rotativo determinístico pela data local real', () => {
    const d1 = getDailyChallengeInfo(12, new Date(2026, 11, 23, 10, 0, 0));
    const d2 = getDailyChallengeInfo(12, new Date(2026, 11, 24, 10, 0, 0));
    expect(d1.isoDate).toBe('2026-12-23');
    expect(d1.dayNum).toBe(23);
    expect(d1.monthLower).toBe('dezembro');
    expect(d1.recentWeek.length).toBe(7);
    expect(d1.recentWeek[6].isToday).toBe(true);
    expect(d2.levelIdx).toBe((d1.levelIdx + 1) % 12);
  });
});
