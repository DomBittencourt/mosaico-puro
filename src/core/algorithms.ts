import { COLOR_HEX, EMPTY } from './palette';

export interface GridClusterContext {
  rows: number;
  cols: number;
  total: number;
  target: Uint8Array;
  bead: Uint8Array;
  locked: Uint8Array;
  reservedMask: Uint8Array;
}

let bfsVisited = new Uint8Array(625);
let bfsQueue = new Int16Array(625);

function ensureBuffers(size: number): void {
  if (bfsVisited.length < size) {
    bfsVisited = new Uint8Array(size);
    bfsQueue = new Int16Array(size);
  }
}

/**
 * 8-directional Moore neighborhood (N, NE, E, SE, S, SW, W, NW) flood-fill.
 * matchMode 0 = active unlocked beads matching bead[startIdx]
 * matchMode 1 = empty unreserved cells matching target[startIdx]
 */
export function getAdjacentCluster(
  state: GridClusterContext,
  startIdx: number,
  matchMode: 0 | 1
): number[] {
  const n = state.total;
  if (startIdx < 0 || startIdx >= n) return [];
  const ref = matchMode === 0 ? state.bead[startIdx] : state.target[startIdx];
  if (ref === EMPTY) return [];
  if (matchMode === 0 && state.locked[startIdx]) return [];
  if (matchMode === 1 && state.bead[startIdx] !== EMPTY) return [];

  ensureBuffers(n);
  bfsVisited.fill(0, 0, n);
  let head = 0;
  let tail = 0;
  bfsQueue[tail++] = startIdx;
  bfsVisited[startIdx] = 1;
  const out: number[] = [];
  const { cols, rows } = state;

  while (head < tail) {
    const cur = bfsQueue[head++];
    out.push(cur);
    const r = (cur / cols) | 0;
    const c = cur - r * cols;

    for (let dr = -1; dr <= 1; dr++) {
      const nr = r + dr;
      if (nr < 0 || nr >= rows) continue;
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nc = c + dc;
        if (nc < 0 || nc >= cols) continue;
        const nb = nr * cols + nc;
        if (bfsVisited[nb]) continue;
        const ok =
          matchMode === 0
            ? !state.locked[nb] && state.bead[nb] === ref
            : state.bead[nb] === EMPTY && !state.reservedMask[nb] && state.target[nb] === ref;
        if (ok) {
          bfsVisited[nb] = 1;
          bfsQueue[tail++] = nb;
        }
      }
    }
  }
  return out;
}

/**
 * Sorts cluster indices by Euclidean distance to originIdx, keeping originIdx strictly first.
 * Preserves the exact "origin priority" tactile feel.
 */
export function sortClusterByOrigin(indices: readonly number[], originIdx: number, cols: number): number[] {
  const rOrig = (originIdx / cols) | 0;
  const cOrig = originIdx - rOrig * cols;
  return indices.slice().sort((a, b) => {
    if (a === originIdx) return -1;
    if (b === originIdx) return 1;
    const ra = (a / cols) | 0;
    const ca = a - ra * cols;
    const rb = (b / cols) | 0;
    const cb = b - rb * cols;
    return (ra - rOrig) ** 2 + (ca - cOrig) ** 2 - ((rb - rOrig) ** 2 + (cb - cOrig) ** 2);
  });
}

export function getTargetZone8(
  state: Pick<GridClusterContext, 'rows' | 'cols' | 'total' | 'target' | 'locked'>,
  startIdx: number,
  color: number
): { cells: number[]; zoneKey: number; allLocked: boolean } {
  const n = state.total;
  ensureBuffers(n);
  bfsVisited.fill(0, 0, n);
  let head = 0;
  let tail = 0;
  bfsQueue[tail++] = startIdx;
  bfsVisited[startIdx] = 1;
  const cells: number[] = [];
  const { cols, rows } = state;
  let minIdx = startIdx;
  let allLocked = true;

  while (head < tail) {
    const cur = bfsQueue[head++];
    cells.push(cur);
    if (cur < minIdx) minIdx = cur;
    if (!state.locked[cur]) allLocked = false;
    const r = (cur / cols) | 0;
    const c = cur - r * cols;
    for (let dr = -1; dr <= 1; dr++) {
      const nr = r + dr;
      if (nr < 0 || nr >= rows) continue;
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nc = c + dc;
        if (nc < 0 || nc >= cols) continue;
        const nb = nr * cols + nc;
        if (!bfsVisited[nb] && state.target[nb] === color) {
          bfsVisited[nb] = 1;
          bfsQueue[tail++] = nb;
        }
      }
    }
  }
  return { cells, zoneKey: color * 10000 + minIdx, allLocked };
}

/**
 * Generates an organic patch-clustered derangement (2..7 beads per patch)
 * with guaranteed 0 fixed points whenever maxColorCount <= total / 2.
 */
export function createDerangement(
  targetArr: Uint8Array,
  rows: number,
  cols: number,
  rng: () => number = Math.random
): Uint8Array {
  const n = targetArr.length;
  const numColors = COLOR_HEX.length;
  const pool = new Int16Array(numColors);
  for (let i = 0; i < n; i++) pool[targetArr[i]]++;

  const res = new Uint8Array(n);
  res.fill(EMPTY);
  const order = new Int16Array(n);
  for (let i = 0; i < n; i++) order[i] = i;
  for (let i = n - 1; i > 0; i--) {
    const j = (rng() * (i + 1)) | 0;
    const tmp = order[i];
    order[i] = order[j];
    order[j] = tmp;
  }

  const q = new Int16Array(32);
  for (let oi = 0; oi < n; oi++) {
    const seed = order[oi];
    if (res[seed] !== EMPTY) continue;
    let totalW = 0;
    for (let c = 0; c < numColors; c++) {
      if (c !== targetArr[seed] && pool[c] > 0) totalW += pool[c];
    }
    if (totalW === 0) continue;

    let pick = rng() * totalW;
    let color = -1;
    for (let c = 0; c < numColors; c++) {
      if (c !== targetArr[seed] && pool[c] > 0) {
        pick -= pool[c];
        if (pick <= 0) {
          color = c;
          break;
        }
      }
    }
    if (color === -1) continue;

    const rRoll = rng();
    const wantSize =
      rRoll < 0.14 ? 2 : rRoll < 0.42 ? 3 : rRoll < 0.72 ? 4 : rRoll < 0.9 ? 5 : 6 + ((rng() * 2) | 0);
    const maxGrow = Math.min(wantSize, pool[color]);

    res[seed] = color;
    pool[color]--;
    let head = 0;
    let tail = 0;
    let grown = 1;
    q[tail++] = seed;

    while (head < tail && grown < maxGrow) {
      const cur = q[head++];
      const r = (cur / cols) | 0;
      const c = cur - r * cols;
      const nbs: number[] = [];
      if (r > 0) nbs.push(cur - cols);
      if (r < rows - 1) nbs.push(cur + cols);
      if (c > 0) nbs.push(cur - 1);
      if (c < cols - 1) nbs.push(cur + 1);
      for (let a = nbs.length - 1; a > 0; a--) {
        const b = (rng() * (a + 1)) | 0;
        const tmp = nbs[a];
        nbs[a] = nbs[b];
        nbs[b] = tmp;
      }
      for (let k = 0; k < nbs.length && grown < maxGrow; k++) {
        const nb = nbs[k];
        if (res[nb] === EMPTY && targetArr[nb] !== color) {
          res[nb] = color;
          pool[color]--;
          grown++;
          if (tail < q.length) q[tail++] = nb;
        }
      }
    }
  }

  let leftover = 0;
  for (let i = 0; i < n; i++) {
    if (res[i] !== EMPTY) continue;
    while (leftover < numColors && pool[leftover] <= 0) leftover++;
    if (leftover < numColors) {
      res[i] = leftover;
      pool[leftover]--;
    }
  }

  // Repair pass: guarantees 100% derangement whenever maxColorCount <= n / 2
  for (let pass = 0; pass < 3; pass++) {
    let anyFixed = false;
    for (let i = 0; i < n; i++) {
      if (res[i] !== targetArr[i]) continue;
      anyFixed = true;
      for (let j = 0; j < n; j++) {
        if (i !== j && res[i] !== targetArr[j] && res[j] !== targetArr[i]) {
          const tmp = res[i];
          res[i] = res[j];
          res[j] = tmp;
          break;
        }
      }
    }
    if (!anyFixed) break;
  }

  return res;
}
