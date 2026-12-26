import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const REPO = 'DomBittencourt/mosaico-puro';
const LOCAL_DIRS = [
  path.resolve('feedback'),
  'g:/Outros computadores/Meu laptop/Danilo Drive/mosaico-puro/feedback'
];

console.log('=== CAIXA DE OBSERVAÇÕES — MOSAICO PURO ===\n');

// 1. Read open GitHub Issues labeled "feedback" OR titled "Pacote de Observações..." (mobile Safari strips URL labels)
try {
  const out = execSync(
    `gh issue list --repo ${REPO} --state open --limit 40 --json number,title,labels,author,createdAt,body`,
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }
  );
  const allIssues = JSON.parse(out || '[]');
  const issues = allIssues.filter(
    (iss) =>
      (iss.labels || []).some((l) => l.name === 'feedback') ||
      /Pacote de Observa/i.test(iss.title || '')
  );
  console.log(`[GitHub Issues abertas de observações]: ${issues.length}\n`);
  for (const iss of issues) {
    console.log(`--------------------------------------------------`);
    console.log(`Issue #${iss.number} | ${iss.title} | ${iss.createdAt}`);
    console.log(iss.body || '(sem corpo)');
    console.log('');
  }
} catch (err) {
  console.log(`[GitHub] Não foi possível consultar issues via gh: ${err.message}\n`);
}

// 2. Read local JSON/MD packs dropped into feedback/ folders
const seenFiles = new Set();
let localCount = 0;

for (const dir of LOCAL_DIRS) {
  if (!fs.existsSync(dir)) continue;
  for (const name of fs.readdirSync(dir)) {
    if (name.toLowerCase() === 'readme.md') continue;
    if (!/\.(json|md)$/i.test(name)) continue;
    if (seenFiles.has(name)) continue;
    seenFiles.add(name);
    localCount++;
    const full = path.join(dir, name);
    console.log(`--------------------------------------------------`);
    console.log(`Arquivo local: ${full}`);
    const content = fs.readFileSync(full, 'utf8');
    if (name.endsWith('.json')) {
      try {
        const pack = JSON.parse(content);
        console.log(`Usuário: ${pack.author || 'Anônimo'} | Itens: ${pack.items?.length || 0}`);
        (pack.items || []).forEach((it, i) => {
          console.log(`  ${i + 1}. [${it.category}] ${it.note} (${it.context?.screen}/${it.context?.mode}/${it.context?.levelName || '-'})`);
        });
      } catch {
        console.log(content);
      }
    } else {
      console.log(content);
    }
    console.log('');
  }
}

console.log(`[Arquivos locais em feedback/]: ${localCount}`);
