import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

// Pure-Node PNG generator (zero external dependencies) for Mosaico Puro app icons
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }

  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([sig, makeChunk('IHDR', ihdr), makeChunk('IDAT', idat), makeChunk('IEND', Buffer.alloc(0))]);
}

function insideRoundedRect(x, y, rx, ry, rw, rh, r) {
  const dx = Math.max(rx + r - x, 0, x - (rx + rw - r));
  const dy = Math.max(ry + r - y, 0, y - (ry + rh - r));
  return dx * dx + dy * dy <= r * r;
}

function renderIcon(size) {
  const buf = Buffer.alloc(size * size * 4);
  const bgTop = [250, 248, 243];
  const bgBot = [242, 236, 224];

  const pad = size * 0.16;
  const gap = size * 0.065;
  const tile = (size - pad * 2 - gap) * 0.5;
  const rad = tile * 0.25;

  const tiles = [
    { x: pad, y: pad, rgb: [110, 195, 255] },                 // Sky Blue
    { x: pad + tile + gap, y: pad, rgb: [255, 208, 70] },     // Sun Gold
    { x: pad, y: pad + tile + gap, rgb: [242, 109, 91] },     // Coral Terracotta
    { x: pad + tile + gap, y: pad + tile + gap, rgb: [71, 207, 149] } // Jade Green
  ];

  for (let y = 0; y < size; y++) {
    const ty = y / Math.max(1, size - 1);
    const br = Math.round(bgTop[0] + (bgBot[0] - bgTop[0]) * ty);
    const bg = Math.round(bgTop[1] + (bgBot[1] - bgTop[1]) * ty);
    const bb = Math.round(bgTop[2] + (bgBot[2] - bgTop[2]) * ty);

    for (let x = 0; x < size; x++) {
      let r = br, g = bg, b = bb;

      for (let ti = 0; ti < tiles.length; ti++) {
        const t = tiles[ti];
        // Subtle soft shadow underneath tile
        if (insideRoundedRect(x, y, t.x, t.y + size * 0.022, tile, tile, rad)) {
          r = Math.round(r * 0.88);
          g = Math.round(g * 0.87);
          b = Math.round(b * 0.85);
        }
        if (insideRoundedRect(x, y, t.x, t.y, tile, tile, rad)) {
          const ly = (y - t.y) / tile;
          const lift = Math.round((0.5 - ly) * 34);
          r = Math.max(0, Math.min(255, t.rgb[0] + lift));
          g = Math.max(0, Math.min(255, t.rgb[1] + lift));
          b = Math.max(0, Math.min(255, t.rgb[2] + lift));

          // Specular cabochon pill glint
          const gx = t.x + tile * 0.16;
          const gy = t.y + tile * 0.14;
          const gw = tile * 0.40;
          const gh = tile * 0.15;
          if (insideRoundedRect(x, y, gx, gy, gw, gh, gh * 0.5)) {
            r = Math.round(r * 0.52 + 255 * 0.48);
            g = Math.round(g * 0.52 + 255 * 0.48);
            b = Math.round(b * 0.52 + 255 * 0.48);
          }
          break;
        }
      }

      const idx = (y * size + x) * 4;
      buf[idx] = r;
      buf[idx + 1] = g;
      buf[idx + 2] = b;
      buf[idx + 3] = 255;
    }
  }
  return encodePng(size, size, buf);
}

const outDir = path.resolve('public/icons');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'apple-touch-icon.png'), renderIcon(180));
fs.writeFileSync(path.join(outDir, 'icon-192.png'), renderIcon(192));
fs.writeFileSync(path.join(outDir, 'icon-512.png'), renderIcon(512));
console.log('Generated PWA icons: 180, 192, 512 px');
