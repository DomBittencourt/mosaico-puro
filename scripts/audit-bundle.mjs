import fs from 'node:fs';
import path from 'node:path';

const distDir = path.resolve('dist');
if (!fs.existsSync(distDir)) {
  console.error('FAIL: dist/ directory does not exist. Run npm run build first.');
  process.exit(1);
}

function walkFiles(dir) {
  const out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...walkFiles(full));
    else out.push(full);
  }
  return out;
}

const files = walkFiles(distDir);
let totalBytes = 0;
const externalUrls = [];
const escapePreventDefaults = [];

for (const f of files) {
  const stat = fs.statSync(f);
  totalBytes += stat.size;
  if (/\.(html|js|css|mjs)$/i.test(f)) {
    const txt = fs.readFileSync(f, 'utf8');
    const urlMatches = txt.match(/https?:\/\/[^\s"'`)<>]+/g) || [];
    for (const u of urlMatches) {
      // Ignore standard W3C SVG/XML namespace URIs or benign error doc links inside Capacitor core
      if (
        u.startsWith('http://www.w3.org/') ||
        u.includes('capacitorjs.com') ||
        u.includes('reactjs.org') ||
        u.startsWith('https://github.com/DomBittencourt/mosaico-puro/issues/new')
      ) {
        continue;
      }
      externalUrls.push({ file: path.relative(distDir, f), url: u });
    }
    const escMatch = txt.match(/Escape[\s\S]{0,90}preventDefault/g) || [];
    if (escMatch.length > 0) {
      escapePreventDefaults.push({ file: path.relative(distDir, f), matches: escMatch });
    }
  }
}

const sizeKiB = (totalBytes / 1024).toFixed(2);
const sizeMiB = (totalBytes / (1024 * 1024)).toFixed(3);
console.log(`Bundle files: ${files.length} | Total size: ${sizeKiB} KiB (${sizeMiB} MiB)`);

let failed = false;
if (totalBytes > 2 * 1024 * 1024) {
  console.error(`FAIL: Bundle exceeds 2 MiB target (${sizeMiB} MiB)`);
  failed = true;
}
if (externalUrls.length > 0) {
  console.error('FAIL: External network URLs detected:', externalUrls);
  failed = true;
}
if (escapePreventDefaults.length > 0) {
  console.error('FAIL: preventDefault near Escape detected:', escapePreventDefaults);
  failed = true;
}
const leakedDevFiles = files.filter((f) => /dev-studio/i.test(path.basename(f)));
if (leakedDevFiles.length > 0) {
  console.error('FAIL: Dev-only studio leaked into public dist/:', leakedDevFiles);
  failed = true;
}

if (failed) process.exit(1);
console.log('PASS: 100% Offline Bundle, < 2 MiB, Zero External Requests, Escape Safe, Dev Studio Isolated.');
