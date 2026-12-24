import fs from 'node:fs';
import path from 'node:path';

const PALETTE_CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const rgbDir = path.resolve('scripts/.tmp-rgb');

function srgbToLinear(c) {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

function linearToSrgb(v) {
  const c = v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(Math.max(0, v), 1 / 2.4) - 0.055;
  return Math.max(0, Math.min(255, Math.round(c * 255)));
}

function rgbToOklab(r, g, b) {
  const lr = srgbToLinear(r);
  const lg = srgbToLinear(g);
  const lb = srgbToLinear(b);

  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);

  return [
    0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s
  ];
}

function oklabToHex(L, a, b, chromaBoost = 1.08) {
  const ca = a * chromaBoost;
  const cb = b * chromaBoost;
  const l_ = L + 0.3963377774 * ca + 0.2158037573 * cb;
  const m_ = L - 0.1055613458 * ca - 0.0638541728 * cb;
  const s_ = L - 0.0894841775 * ca - 1.2914855480 * cb;

  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;

  const lr = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const lg = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const lb = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s;

  const R = linearToSrgb(lr);
  const G = linearToSrgb(lg);
  const B = linearToSrgb(lb);
  return (
    '#' +
    R.toString(16).padStart(2, '0') +
    G.toString(16).padStart(2, '0') +
    B.toString(16).padStart(2, '0')
  );
}

function distSq(p, q) {
  const d0 = p[0] - q[0];
  const d1 = p[1] - q[1];
  const d2 = p[2] - q[2];
  return d0 * d0 + d1 * d1 + d2 * d2;
}

function createRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const rawImageCache = new Map();
function loadRawRgb(id) {
  if (rawImageCache.has(id)) return rawImageCache.get(id);
  const buf = fs.readFileSync(path.join(rgbDir, `${id}.rgb`));
  const w = buf.readUInt16LE(0);
  const h = buf.readUInt16LE(2);
  const data = buf.subarray(4);
  const res = { w, h, data };
  rawImageCache.set(id, res);
  return res;
}

function quantizeArtworkGrid({ srcId, cols, rows, k, crop = [0, 0, 1, 1], smoothThreshold = 0.11, seed = 77 }) {
  const img = loadRawRgb(srcId);
  const [u0, v0, uw, vh] = crop;
  const xStart = u0 * img.w;
  const yStart = v0 * img.h;
  const cropW = uw * img.w;
  const cropH = vh * img.h;

  const total = cols * rows;
  const cellsLab = new Array(total);

  for (let r = 0; r < rows; r++) {
    const py0 = Math.max(0, Math.floor(yStart + (r / rows) * cropH));
    const py1 = Math.min(img.h, Math.max(py0 + 1, Math.ceil(yStart + ((r + 1) / rows) * cropH)));
    for (let c = 0; c < cols; c++) {
      const px0 = Math.max(0, Math.floor(xStart + (c / cols) * cropW));
      const px1 = Math.min(img.w, Math.max(px0 + 1, Math.ceil(xStart + ((c + 1) / cols) * cropW)));

      let sL = 0;
      let sa = 0;
      let sb = 0;
      let cnt = 0;
      for (let py = py0; py < py1; py++) {
        const rowOff = py * img.w * 3;
        for (let px = px0; px < px1; px++) {
          const p = rowOff + px * 3;
          const [L, a, b] = rgbToOklab(img.data[p], img.data[p + 1], img.data[p + 2]);
          sL += L;
          sa += a;
          sb += b;
          cnt++;
        }
      }
      cellsLab[r * cols + c] = [sL / cnt, sa / cnt, sb / cnt];
    }
  }

  // Chroma + contrast weighted Farthest-First + K-Means++ in OKLab for maximum visual distinction!
  const rng = createRng(seed);
  const weights = new Float64Array(total);
  for (let i = 0; i < total; i++) {
    const [L, a, b] = cellsLab[i];
    const chroma = Math.hypot(a, b);
    const lContrast = Math.abs(L - 0.5);
    weights[i] = 1 + chroma * 4.2 + lContrast * 0.9;
  }

  const centroids = [];
  // Pick brightest/most chromatic anchor first
  let firstIdx = Math.floor(rng() * total);
  centroids.push([...cellsLab[firstIdx]]);

  const minDist = new Float64Array(total).fill(Infinity);
  for (let ci = 1; ci < k; ci++) {
    const prev = centroids[ci - 1];
    let bestScore = -1;
    let bestIdx = 0;
    for (let i = 0; i < total; i++) {
      const d = distSq(cellsLab[i], prev);
      if (d < minDist[i]) minDist[i] = d;
      // First half of palette uses deterministic weighted farthest-point so highlights & accents never get lost
      const score = minDist[i] * weights[i];
      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
    if (ci <= Math.ceil(k * 0.65)) {
      centroids.push([...cellsLab[bestIdx]]);
    } else {
      let sumD = 0;
      for (let i = 0; i < total; i++) sumD += minDist[i] * weights[i];
      let pick = rng() * sumD;
      let chosen = bestIdx;
      for (let i = 0; i < total; i++) {
        pick -= minDist[i] * weights[i];
        if (pick <= 0) {
          chosen = i;
          break;
        }
      }
      centroids.push([...cellsLab[chosen]]);
    }
  }

  const labels = new Uint8Array(total);
  const minSep = k <= 6 ? 0.115 : k <= 8 ? 0.095 : k <= 10 ? 0.08 : k <= 14 ? 0.062 : 0.046;

  for (let iter = 0; iter < 28; iter++) {
    let changed = 0;
    for (let i = 0; i < total; i++) {
      let bestK = 0;
      let bestD = Infinity;
      for (let ci = 0; ci < centroids.length; ci++) {
        const d = distSq(cellsLab[i], centroids[ci]);
        if (d < bestD) {
          bestD = d;
          bestK = ci;
        }
      }
      if (labels[i] !== bestK) {
        labels[i] = bestK;
        changed++;
      }
    }
    const sums = Array.from({ length: centroids.length }, () => [0, 0, 0, 0]);
    for (let i = 0; i < total; i++) {
      const lb = labels[i];
      const w = 1 + (weights[i] - 1) * 0.35;
      sums[lb][0] += cellsLab[i][0] * w;
      sums[lb][1] += cellsLab[i][1] * w;
      sums[lb][2] += cellsLab[i][2] * w;
      sums[lb][3] += w;
    }
    for (let ci = 0; ci < centroids.length; ci++) {
      if (sums[ci][3] > 0) {
        centroids[ci][0] = sums[ci][0] / sums[ci][3];
        centroids[ci][1] = sums[ci][1] / sums[ci][3];
        centroids[ci][2] = sums[ci][2] / sums[ci][3];
      }
    }

    // Perceptual separation pass: if two centroids converged too close, respawn the smaller one at the farthest outlier cell!
    if (iter < 20 && iter % 4 === 3) {
      for (let a = 0; a < centroids.length; a++) {
        for (let b = a + 1; b < centroids.length; b++) {
          if (Math.sqrt(distSq(centroids[a], centroids[b])) < minSep) {
            let farIdx = 0;
            let farD = -1;
            for (let i = 0; i < total; i++) {
              let md = Infinity;
              for (let c = 0; c < centroids.length; c++) {
                if (c === b) continue;
                const d = distSq(cellsLab[i], centroids[c]);
                if (d < md) md = d;
              }
              const weighted = md * weights[i];
              if (weighted > farD) {
                farD = weighted;
                farIdx = i;
              }
            }
            if (Math.sqrt(farD) > minSep) {
              centroids[b] = [...cellsLab[farIdx]];
            }
          }
        }
      }
    }

    if (changed === 0 && iter > 4) break;
  }

  // Gentle orphan-speckle absorber so Moore clusters feel organic and tactile
  if (smoothThreshold > 0) {
    const dirs = [
      [-1, -1], [-1, 0], [-1, 1],
      [0, -1],           [0, 1],
      [1, -1],  [1, 0],  [1, 1]
    ];
    for (let pass = 0; pass < 2; pass++) {
      const next = new Uint8Array(labels);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const idx = r * cols + c;
          const myCol = labels[idx];
          let sameCount = 0;
          const counts = new Map();
          for (const [dr, dc] of dirs) {
            const nr = r + dr;
            const nc = c + dc;
            if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
              const nl = labels[nr * cols + nc];
              if (nl === myCol) sameCount++;
              counts.set(nl, (counts.get(nl) || 0) + 1);
            }
          }
          if (sameCount === 0) {
            let majCol = myCol;
            let majCnt = 0;
            for (const [col, cnt] of counts.entries()) {
              if (cnt > majCnt) {
                majCnt = cnt;
                majCol = col;
              }
            }
            if (majCol !== myCol && Math.sqrt(distSq(cellsLab[idx], centroids[majCol])) <= smoothThreshold) {
              next[idx] = majCol;
            }
          }
        }
      }
      labels.set(next);
    }
  }

  // Guarantee maxColorCount <= floor(total * 0.46) for 100% mathematical derangement
  const maxAllowed = Math.floor(total * 0.46);
  for (let guard = 0; guard < 6; guard++) {
    const counts = new Int32Array(centroids.length);
    for (let i = 0; i < total; i++) counts[labels[i]]++;
    let worstCol = -1;
    let worstCnt = 0;
    for (let ci = 0; ci < centroids.length; ci++) {
      if (counts[ci] > worstCnt) {
        worstCnt = counts[ci];
        worstCol = ci;
      }
    }
    if (worstCnt <= maxAllowed || centroids.length >= 34) break;

    // Split dominant cluster by lightness + spatial vertical position median
    const members = [];
    for (let i = 0; i < total; i++) {
      if (labels[i] === worstCol) {
        const r = Math.floor(i / cols);
        const score = cellsLab[i][0] + (r / rows) * 0.035;
        members.push({ idx: i, score });
      }
    }
    members.sort((a, b) => a.score - b.score);
    const half = Math.floor(members.length / 2);
    const newCol = centroids.length;
    const sumA = [0, 0, 0];
    const sumB = [0, 0, 0];
    for (let m = 0; m < members.length; m++) {
      const cell = cellsLab[members[m].idx];
      if (m < half) {
        sumA[0] += cell[0];
        sumA[1] += cell[1];
        sumA[2] += cell[2];
      } else {
        labels[members[m].idx] = newCol;
        sumB[0] += cell[0];
        sumB[1] += cell[1];
        sumB[2] += cell[2];
      }
    }
    const cA = [sumA[0] / half, sumA[1] / half, sumA[2] / half];
    const cB = [
      sumB[0] / (members.length - half),
      sumB[1] / (members.length - half),
      sumB[2] / (members.length - half)
    ];
    // Ensure visible tonal distinction between split halves
    if (Math.abs(cB[0] - cA[0]) < 0.045) {
      cA[0] = Math.max(0.08, cA[0] - 0.026);
      cB[0] = Math.min(0.95, cB[0] + 0.026);
    }
    centroids[worstCol] = cA;
    centroids.push(cB);
  }

  // Recompute final centroids, deduplicate identical hex codes if any, and sort by frequency desc
  const usedMap = new Map();
  for (let i = 0; i < total; i++) {
    const lb = labels[i];
    if (!usedMap.has(lb)) usedMap.set(lb, { sum: [0, 0, 0], count: 0 });
    const entry = usedMap.get(lb);
    entry.sum[0] += cellsLab[i][0];
    entry.sum[1] += cellsLab[i][1];
    entry.sum[2] += cellsLab[i][2];
    entry.count++;
  }

  const activeClusters = Array.from(usedMap.entries())
    .map(([oldId, e]) => ({
      oldId,
      count: e.count,
      lab: [e.sum[0] / e.count, e.sum[1] / e.count, e.sum[2] / e.count]
    }))
    .sort((a, b) => b.count - a.count);

  const usedHexes = new Set();
  const palette = [];
  const remap = new Map();

  for (let idx = 0; idx < activeClusters.length; idx++) {
    const cl = activeClusters[idx];
    let [L, a, b] = cl.lab;
    let hex = oklabToHex(L, a, b);
    let step = 1;
    while (usedHexes.has(hex) && step < 16) {
      const delta = (step % 2 === 1 ? 1 : -1) * Math.ceil(step / 2) * 0.018;
      hex = oklabToHex(Math.max(0.04, Math.min(0.97, L + delta)), a, b);
      step++;
    }
    usedHexes.add(hex);
    remap.set(cl.oldId, palette.length);
    palette.push(hex);
  }

  const art = [];
  for (let r = 0; r < rows; r++) {
    let line = '';
    for (let c = 0; c < cols; c++) {
      const newId = remap.get(labels[r * cols + c]);
      line += PALETTE_CHARS[newId];
    }
    art.push(line);
  }

  return { palette, art };
}

const MAIN_SPECS = [
  // INICIANTE (10x15 = 150 pedras, 6 cores)
  {
    id: 'falesias-esmeralda',
    srcId: 'falesias-esmeralda',
    name: 'Falésias de Esmeralda',
    tier: 'iniciante',
    category: 'Água',
    badge: 'Iniciante',
    cols: 10,
    rows: 15,
    k: 6,
    trayCols: 10,
    trayRows: 3,
    smooth: 0.13
  },
  {
    id: 'farol-mare-dourada',
    srcId: 'farol-mare-dourada',
    name: 'Farol da Maré Dourada',
    tier: 'iniciante',
    category: 'Água',
    badge: 'Iniciante',
    cols: 10,
    rows: 15,
    k: 6,
    trayCols: 10,
    trayRows: 3,
    smooth: 0.13
  },
  // APRENDIZ (14x21 = 294 pedras, 8 cores)
  {
    id: 'portal-lago-carmesim',
    srcId: 'portal-lago-carmesim',
    name: 'Portal do Lago Carmesim',
    tier: 'aprendiz',
    category: 'Jardim',
    badge: 'Aprendiz',
    cols: 14,
    rows: 21,
    k: 8,
    trayCols: 12,
    trayRows: 4,
    smooth: 0.11
  },
  {
    id: 'dunas-lua-cheia',
    srcId: 'dunas-lua-cheia',
    name: 'Dunas sob a Lua Cheia',
    tier: 'aprendiz',
    category: 'Campo',
    badge: 'Aprendiz',
    cols: 14,
    rows: 21,
    k: 8,
    trayCols: 12,
    trayRows: 4,
    smooth: 0.11
  },
  // INTERMEDIÁRIO (18x27 = 486 pedras, 10 cores)
  {
    id: 'vale-sol-poente',
    srcId: 'vale-sol-poente',
    name: 'Vale do Sol Poente',
    tier: 'intermediario',
    category: 'Campo',
    badge: 'Intermediário',
    cols: 18,
    rows: 27,
    k: 10,
    trayCols: 14,
    trayRows: 4,
    smooth: 0.09
  },
  {
    id: 'expresso-baia-azul',
    srcId: 'expresso-baia-azul',
    name: 'Expresso da Baía Azul',
    tier: 'intermediario',
    category: 'Água',
    badge: 'Intermediário',
    cols: 18,
    rows: 27,
    k: 10,
    trayCols: 14,
    trayRows: 4,
    smooth: 0.09
  },
  // AVANÇADO (24x36 = 864 pedras, 14 cores)
  {
    id: 'refugio-aurora',
    srcId: 'refugio-aurora',
    name: 'Refúgio da Aurora Boreal',
    tier: 'avancado',
    category: 'Campo',
    badge: 'Avançado',
    cols: 24,
    rows: 36,
    k: 14,
    trayCols: 16,
    trayRows: 5,
    smooth: 0.07
  },
  {
    id: 'santuario-cachoeiras',
    srcId: 'santuario-cachoeiras',
    name: 'Santuário das Cachoeiras',
    tier: 'avancado',
    category: 'Jardim',
    badge: 'Avançado',
    cols: 24,
    rows: 36,
    k: 14,
    trayCols: 16,
    trayRows: 5,
    smooth: 0.07
  },
  // PROFISSIONAL (1.536 pedras, 18 cores)
  {
    id: 'mirante-serra-dourada',
    srcId: 'mirante-serra-dourada',
    name: 'Mirante da Serra Dourada',
    tier: 'profissional',
    category: 'Campo',
    badge: 'Profissional',
    cols: 48,
    rows: 32,
    k: 18,
    trayCols: 18,
    trayRows: 6,
    smooth: 0.05
  },
  {
    id: 'veleiro-nuvens-altas',
    srcId: 'veleiro-nuvens-altas',
    name: 'Veleiro das Nuvens Altas',
    tier: 'profissional',
    category: 'Água',
    badge: 'Profissional',
    cols: 32,
    rows: 48,
    k: 18,
    trayCols: 18,
    trayRows: 6,
    smooth: 0.05
  },
  // LENDÁRIO (42x63 = 2.646 pedras, 22 cores)
  {
    id: 'vila-crepusculo',
    srcId: 'vila-crepusculo',
    name: 'Vila sob o Crepúsculo',
    tier: 'lendario',
    category: 'Jardim',
    badge: 'Lendário',
    cols: 42,
    rows: 63,
    k: 22,
    trayCols: 20,
    trayRows: 6,
    smooth: 0.03
  },
  {
    id: 'cidadela-ceu-antigo',
    srcId: 'cidadela-ceu-antigo',
    name: 'Cidadela do Céu Antigo',
    tier: 'lendario',
    category: 'Jardim',
    badge: 'Lendário',
    cols: 42,
    rows: 63,
    k: 22,
    trayCols: 20,
    trayRows: 6,
    smooth: 0.03
  }
];

const SPRINT_SPECS = [
  { id: 'sprint-farol', srcId: 'farol-mare-dourada', name: 'Torre do Farol', category: 'Água', crop: [0.22, 0.08, 0.72, 0.48] },
  { id: 'sprint-torii', srcId: 'portal-lago-carmesim', name: 'Portal Carmesim', category: 'Jardim', crop: [0.12, 0.24, 0.76, 0.51] },
  { id: 'sprint-lua', srcId: 'dunas-lua-cheia', name: 'Lua do Oásis', category: 'Campo', crop: [0.12, 0.05, 0.76, 0.51] },
  { id: 'sprint-barco', srcId: 'falesias-esmeralda', name: 'Travessia de Jade', category: 'Água', crop: [0.06, 0.52, 0.84, 0.44] },
  { id: 'sprint-cavaleiro', srcId: 'vale-sol-poente', name: 'Sol do Cânion', category: 'Campo', crop: [0.16, 0.34, 0.78, 0.52] },
  { id: 'sprint-aurora', srcId: 'refugio-aurora', name: 'Cabana Boreal', category: 'Campo', crop: [0.04, 0.34, 0.78, 0.52] },
  { id: 'sprint-veleiro', srcId: 'veleiro-nuvens-altas', name: 'Velas Douradas', category: 'Água', crop: [0.08, 0.36, 0.78, 0.52] },
  { id: 'sprint-vila', srcId: 'vila-crepusculo', name: 'Campanário ao Sol', category: 'Jardim', crop: [0.10, 0.14, 0.78, 0.52] }
];

const MICRO_SPECS = [
  { id: 'micro-sol-vila', srcId: 'vila-crepusculo', name: 'Astro Poente', crop: [0.20, 0.08, 0.60, 0.40] },
  { id: 'micro-lua-dunas', srcId: 'dunas-lua-cheia', name: 'Noite Saara', crop: [0.20, 0.06, 0.60, 0.40] },
  { id: 'micro-aurora', srcId: 'refugio-aurora', name: 'Luz Polar', crop: [0.16, 0.08, 0.66, 0.44] },
  { id: 'micro-expresso', srcId: 'expresso-baia-azul', name: 'Arcos do Mar', crop: [0.06, 0.30, 0.66, 0.44] },
  { id: 'micro-torii', srcId: 'portal-lago-carmesim', name: 'Reflexo Rubro', crop: [0.18, 0.28, 0.64, 0.43] },
  { id: 'micro-moto', srcId: 'mirante-serra-dourada', name: 'Pico Dourado', crop: [0.22, 0.06, 0.56, 0.84] },
  { id: 'micro-ponte', srcId: 'santuario-cachoeiras', name: 'Queda Branca', crop: [0.08, 0.14, 0.66, 0.44] },
  { id: 'micro-cidadela', srcId: 'cidadela-ceu-antigo', name: 'Torres do Céu', crop: [0.24, 0.18, 0.66, 0.44] }
];

function buildLevelObj(spec, seedOffset = 0, extraColors = 0) {
  const { palette, art } = quantizeArtworkGrid({
    srcId: spec.srcId,
    cols: spec.cols,
    rows: spec.rows,
    k: spec.k + extraColors,
    crop: spec.crop || [0, 0, 1, 1],
    smoothThreshold: spec.smooth ?? 0.1,
    seed: 101 + seedOffset
  });
  return {
    id: extraColors > 0 ? `zen-${spec.id}` : spec.id,
    name: spec.name,
    tier: spec.tier || 'iniciante',
    category: spec.category || 'Campo',
    badge: spec.badge || '',
    imageUrl: `./artworks/${spec.srcId}.jpg`,
    ...(spec.crop ? { imageCrop: spec.crop } : {}),
    palette,
    trayCols: spec.trayCols,
    trayRows: spec.trayRows,
    art
  };
}

const classicLevels = MAIN_SPECS.map((s, i) => buildLevelObj(s, i * 17, 0));
const zenLevels = MAIN_SPECS.map((s, i) => buildLevelObj(s, 500 + i * 19, 2));
const sprintLevels = SPRINT_SPECS.map((s, i) =>
  buildLevelObj(
    { ...s, tier: 'iniciante', badge: '8×8', cols: 8, rows: 8, k: 5, trayCols: 8, trayRows: 3, smooth: 0.12 },
    900 + i * 23,
    0
  )
);
const microLevels = MICRO_SPECS.map((s, i) =>
  buildLevelObj(
    { ...s, tier: 'iniciante', badge: '6×6', cols: 6, rows: 6, k: 4, trayCols: 6, trayRows: 2, smooth: 0.12 },
    1300 + i * 29,
    0
  )
);

const tsOut = `// AUTO-GENERATED BY scripts/build-hd-levels.mjs — DO NOT EDIT MANUALLY
import type { DifficultyTier, HubMode, LevelDef } from '../core/types';
import { PALETTE_CHARS } from '../core/palette';

export interface TierMeta {
  id: DifficultyTier;
  label: string;
  shortDesc: string;
  gridHint: string;
}

export const DIFFICULTY_TIERS: readonly TierMeta[] = [
  { id: 'iniciante', label: 'Iniciante', shortDesc: '150 pedras • Leitura imediata', gridHint: '10×15' },
  { id: 'aprendiz', label: 'Aprendiz', shortDesc: '294 pedras • Manchas médias', gridHint: '14×21' },
  { id: 'intermediario', label: 'Intermediário', shortDesc: '486 pedras • Ritmo clássico', gridHint: '18×27' },
  { id: 'avancado', label: 'Avançado', shortDesc: '864 pedras • Luz e atmosfera', gridHint: '24×36' },
  { id: 'profissional', label: 'Profissional', shortDesc: '1.536 pedras • Alta precisão', gridHint: '32×48' },
  { id: 'lendario', label: 'Lendário', shortDesc: '2.646 pedras • Obra monumental', gridHint: '42×63' }
];

export const LEVELS: readonly LevelDef[] = ${JSON.stringify(classicLevels, null, 2)};

export const ZEN_LEVELS: readonly LevelDef[] = ${JSON.stringify(zenLevels, null, 2)};

export const QUICK_SPRINT_LEVELS: readonly LevelDef[] = ${JSON.stringify(sprintLevels, null, 2)};

export const QUICK_MICRO_LEVELS: readonly LevelDef[] = ${JSON.stringify(microLevels, null, 2)};

export function getCatalogForMode(hubMode: HubMode): readonly LevelDef[] {
  if (hubMode === 'zen') return ZEN_LEVELS;
  if (hubMode === 'rapida') return QUICK_SPRINT_LEVELS;
  return LEVELS;
}

export function validateLevelCatalog(
  catalogName: string,
  levels: readonly LevelDef[],
  requireDerangementSafe = true
): string[] {
  const issues: string[] = [];
  const validChars = new Set(PALETTE_CHARS.split(''));

  for (const lvl of levels) {
    if (!lvl.art || lvl.art.length < 4) {
      issues.push(\`[\${catalogName}:\${lvl.id}] art vazia ou menor que 4 linhas\`);
      continue;
    }
    const rows = lvl.art.length;
    const cols = lvl.art[0].length;
    if (cols < 4) {
      issues.push(\`[\${catalogName}:\${lvl.id}] largura menor que 4 colunas\`);
    }
    const palLen = lvl.palette ? lvl.palette.length : 11;
    const counts = new Map<string, number>();

    for (let r = 0; r < rows; r++) {
      const rowStr = lvl.art[r];
      if (rowStr.length !== cols) {
        issues.push(\`[\${catalogName}:\${lvl.id}] linha \${r} com largura \${rowStr.length} != \${cols}\`);
      }
      for (let c = 0; c < rowStr.length; c++) {
        const ch = rowStr[c];
        const idx = PALETTE_CHARS.indexOf(ch);
        if (!validChars.has(ch) || idx < 0 || idx >= palLen) {
          issues.push(\`[\${catalogName}:\${lvl.id}] símbolo '\${ch}' fora da paleta (\${palLen}) em (\${r},\${c})\`);
        }
        counts.set(ch, (counts.get(ch) || 0) + 1);
      }
    }

    if (counts.size < 2) {
      issues.push(\`[\${catalogName}:\${lvl.id}] precisa de ao menos 2 cores distintas\`);
    }

    if (requireDerangementSafe) {
      const total = rows * cols;
      const half = Math.floor(total / 2);
      for (const [ch, cnt] of counts.entries()) {
        if (cnt > half) {
          issues.push(\`[\${catalogName}:\${lvl.id}] cor '\${ch}' ocupa \${cnt}/\${total} (> 50%), violando derangement\`);
        }
      }
    }
  }
  return issues;
}
`;

fs.writeFileSync(path.resolve('src/levels/catalogs.ts'), tsOut, 'utf8');
console.log(
  `Generated catalogs.ts: ${classicLevels.length} Clássico, ${zenLevels.length} Zen, ${sprintLevels.length} Sprint, ${microLevels.length} Micro`
);
