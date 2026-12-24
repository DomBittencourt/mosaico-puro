import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { exec } from 'node:child_process';

const PORT = 5189;
const ROOT = path.resolve('.');
const STUDIO_HTML = path.join(ROOT, 'tools', 'dev-studio.html');
const CATALOG_PATH = path.join(ROOT, 'src', 'levels', 'catalogs.ts');

function sendJson(res, status, payload) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function listCatalogSummaries() {
  const src = fs.readFileSync(CATALOG_PATH, 'utf8');
  const results = [];
  const sections = [
    { key: 'classico', start: 'export const LEVELS:', end: '// [DEV_STUDIO_CLASSIC_END]' },
    { key: 'zen', start: 'export const ZEN_LEVELS:', end: '// [DEV_STUDIO_ZEN_END]' },
    { key: 'sprint', start: 'export const QUICK_SPRINT_LEVELS:', end: '// [DEV_STUDIO_SPRINT_END]' }
  ];
  for (const sec of sections) {
    const sIdx = src.indexOf(sec.start);
    const eIdx = src.indexOf(sec.end);
    if (sIdx < 0 || eIdx < 0) continue;
    const block = src.slice(sIdx, eIdx);
    const re = /id:\s*'([^']+)'[\s\S]*?name:\s*'([^']+)'/g;
    let m;
    while ((m = re.exec(block)) !== null) {
      results.push({ catalog: sec.key, id: m[1], name: m[2] });
    }
  }
  return results;
}

function formatLevelTs(lvl) {
  const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  const lines = [
    '  {',
    `    id: '${esc(lvl.id)}',`,
    `    name: '${esc(lvl.name)}',`,
    `    tier: '${esc(lvl.tier)}',`,
    `    category: '${esc(lvl.category)}',`,
    `    badge: '${esc(lvl.badge)}',`,
    `    palette: [${lvl.palette.map((c) => `'${esc(c)}'`).join(', ')}],`,
    `    trayCols: ${Number(lvl.trayCols)},`,
    `    trayRows: ${Number(lvl.trayRows)},`,
    '    art: [',
    ...lvl.art.map((row, idx) => `      '${esc(row)}'${idx < lvl.art.length - 1 ? ',' : ''}`),
    '    ]',
    '  }'
  ];
  return lines.join('\n');
}

function insertLevelIntoCatalog(target, lvl) {
  let src = fs.readFileSync(CATALOG_PATH, 'utf8');
  const markers =
    target === 'both'
      ? [
          { marker: '// [DEV_STUDIO_CLASSIC_END]', idPrefix: '' },
          { marker: '// [DEV_STUDIO_ZEN_END]', idPrefix: 'zen-' }
        ]
      : target === 'zen'
        ? [{ marker: '// [DEV_STUDIO_ZEN_END]', idPrefix: 'zen-' }]
        : target === 'sprint'
          ? [{ marker: '// [DEV_STUDIO_SPRINT_END]', idPrefix: 'sprint-' }]
          : [{ marker: '// [DEV_STUDIO_CLASSIC_END]', idPrefix: '' }];

  for (const m of markers) {
    const idx = src.indexOf(m.marker);
    if (idx < 0) throw new Error(`Marcador ${m.marker} não encontrado em catalogs.ts`);
    const entry = {
      ...lvl,
      id: m.idPrefix && !lvl.id.startsWith(m.idPrefix) ? `${m.idPrefix}${lvl.id}` : lvl.id
    };
    // Ensure unique id if re-saving
    if (src.includes(`id: '${entry.id}'`)) {
      entry.id = `${entry.id}-${Date.now().toString(36).slice(-4)}`;
    }
    const tsSnippet = formatLevelTs(entry);
    const before = src.slice(0, idx).replace(/\s*$/, '');
    const needsComma = !before.endsWith('[') && !before.endsWith(',');
    src = `${before}${needsComma ? ',' : ''}\n${tsSnippet}\n  ${src.slice(idx)}`;
  }

  fs.writeFileSync(CATALOG_PATH, src, 'utf8');
}

function runShell(cmd) {
  return new Promise((resolve) => {
    exec(cmd, { cwd: ROOT, maxBuffer: 1024 * 1024 * 8 }, (err, stdout, stderr) => {
      resolve({ ok: !err, code: err ? err.code : 0, stdout, stderr });
    });
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);

  if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/dev-studio.html')) {
    const html = fs.readFileSync(STUDIO_HTML, 'utf8');
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/health') {
    sendJson(res, 200, { ok: true, mode: 'local-dev-server', root: ROOT });
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/levels') {
    sendJson(res, 200, { ok: true, levels: listCatalogSummaries() });
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/levels') {
    try {
      const body = JSON.parse(await readBody(req));
      const { target = 'both', level } = body;
      if (!level || !level.id || !level.name || !Array.isArray(level.art) || !Array.isArray(level.palette)) {
        sendJson(res, 400, { ok: false, error: 'Payload de fase inválido.' });
        return;
      }
      insertLevelIntoCatalog(target, level);
      const testRes = await runShell('npm.cmd run validate:levels');
      sendJson(res, 200, {
        ok: true,
        validated: testRes.ok,
        validationLog: (testRes.stdout + '\n' + testRes.stderr).trim().slice(-600),
        levels: listCatalogSummaries()
      });
    } catch (err) {
      sendJson(res, 500, { ok: false, error: String(err.message || err) });
    }
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/publish') {
    try {
      const rawBody = await readBody(req);
      const parsed = rawBody ? JSON.parse(rawBody) : {};

      // If the user clicked "Publicar no Celular" directly without clicking "Adicionar Fase ao Jogo" first,
      // automatically save the current generated level if it isn't in catalogs.ts yet!
      let autoAddedName = null;
      if (parsed && parsed.autoSaveLevel && parsed.level && Array.isArray(parsed.level.art)) {
        insertLevelIntoCatalog(parsed.target || 'both', parsed.level);
        autoAddedName = parsed.level.name;
      }

      // Check if there are actually any pending changes to publish
      const statusRes = await runShell('git status --porcelain src/levels/catalogs.ts');
      if (!statusRes.stdout.trim()) {
        sendJson(res, 200, {
          ok: true,
          alreadyUpToDate: true,
          stage: 'up-to-date',
          log: '✓ Nenhuma alteração pendente — o jogo no celular já está atualizado com a última versão!'
        });
        return;
      }

      // Bump SW cache tag so iPhone/Android PWA refreshes immediately on reopen
      const swPath = path.join(ROOT, 'public', 'sw.js');
      if (fs.existsSync(swPath)) {
        const swSrc = fs.readFileSync(swPath, 'utf8');
        const tag = `mosaico-puro-v3-${Date.now().toString(36)}`;
        fs.writeFileSync(swPath, swSrc.replace(/const CACHE_NAME = '[^']+';/, `const CACHE_NAME = '${tag}';`), 'utf8');
      }

      const step1 = await runShell('npm.cmd run typecheck && npm.cmd test && npm.cmd run build && npm.cmd run audit:bundle');
      if (!step1.ok) {
        sendJson(res, 500, { ok: false, stage: 'build/test', log: (step1.stdout + '\n' + step1.stderr).slice(-1200) });
        return;
      }

      const commitMsg = autoAddedName
        ? `content: fase "${autoAddedName.replace(/"/g, '')}" via Estudio Dev`
        : 'content: nova fase pixelada via Estudio Dev';
      const step2 = await runShell(
        `git add src/levels/catalogs.ts public/sw.js && git commit -m "${commitMsg}" && git push origin main`
      );
      sendJson(res, step2.ok ? 200 : 500, {
        ok: step2.ok,
        autoAddedName,
        stage: 'git-push',
        levels: listCatalogSummaries(),
        log: (step2.stdout + '\n' + step2.stderr).slice(-1200)
      });
    } catch (err) {
      sendJson(res, 500, { ok: false, stage: 'publish', log: String(err.message || err) });
    }
    return;
  }

  res.writeHead(404);
  res.end('Not found');
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`\n  Mosaico Puro — Estúdio Dev (Privado Local)`);
  console.log(`  URL: http://127.0.0.1:${PORT}/`);
  console.log(`  Catálogo conectado: ${CATALOG_PATH}\n`);
});
