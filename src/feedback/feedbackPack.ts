export type FeedbackCategory = 'Visual' | 'Animação' | 'Jogabilidade' | 'Bug' | 'Ideia';

export interface FeedbackContextSnapshot {
  screen: 'hub' | 'jogo';
  hubTab?: string;
  mode: string;
  levelId?: string;
  levelName?: string;
  grid?: string;
  tier?: string;
  progressPct?: number;
  zoom?: number;
  viewport: string;
  platform: string;
}

export interface FeedbackItem {
  id: string;
  createdAt: string;
  category: FeedbackCategory;
  note: string;
  context: FeedbackContextSnapshot;
}

export interface FeedbackDraftPack {
  version: 1;
  author: string;
  items: FeedbackItem[];
}

const STORAGE_KEY = 'mosaico_puro_feedback_pack_v1';
const REPO_ISSUES_NEW = 'https://github.com/DomBittencourt/mosaico-puro/issues/new';

export const FEEDBACK_CATEGORIES: readonly FeedbackCategory[] = [
  'Visual',
  'Animação',
  'Jogabilidade',
  'Bug',
  'Ideia'
];

export function loadFeedbackPack(): FeedbackDraftPack {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { version: 1, author: '', items: [] };
    const parsed = JSON.parse(raw) as Partial<FeedbackDraftPack>;
    return {
      version: 1,
      author: typeof parsed.author === 'string' ? parsed.author : '',
      items: Array.isArray(parsed.items) ? parsed.items : []
    };
  } catch {
    return { version: 1, author: '', items: [] };
  }
}

export function saveFeedbackPack(pack: FeedbackDraftPack): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(pack));
  } catch {
    // Ignore storage quota errors
  }
}

export function addFeedbackItem(
  category: FeedbackCategory,
  note: string,
  context: FeedbackContextSnapshot
): FeedbackDraftPack {
  const pack = loadFeedbackPack();
  const cleanNote = note.trim();
  if (!cleanNote) return pack;
  pack.items.push({
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
    category,
    note: cleanNote,
    context
  });
  saveFeedbackPack(pack);
  return pack;
}

export function removeFeedbackItem(id: string): FeedbackDraftPack {
  const pack = loadFeedbackPack();
  pack.items = pack.items.filter((i) => i.id !== id);
  saveFeedbackPack(pack);
  return pack;
}

export function updateFeedbackAuthor(author: string): FeedbackDraftPack {
  const pack = loadFeedbackPack();
  pack.author = author.trim();
  saveFeedbackPack(pack);
  return pack;
}

export function clearFeedbackPack(): FeedbackDraftPack {
  const cur = loadFeedbackPack();
  const next: FeedbackDraftPack = { version: 1, author: cur.author, items: [] };
  saveFeedbackPack(next);
  return next;
}

export function formatContextSummary(ctx: FeedbackContextSnapshot): string {
  if (ctx.screen === 'hub') {
    const parts = ['Hub'];
    if (ctx.hubTab) parts.push(ctx.hubTab);
    parts.push(ctx.mode);
    if (ctx.levelName) parts.push(ctx.levelName);
    return parts.join(' • ');
  }
  const parts = ['Jogo', ctx.mode];
  if (ctx.levelName) parts.push(ctx.levelName);
  if (ctx.grid) parts.push(ctx.grid);
  if (typeof ctx.progressPct === 'number') parts.push(`${ctx.progressPct}%`);
  if (ctx.zoom && ctx.zoom > 1.05) parts.push(`Zoom ${ctx.zoom.toFixed(1)}×`);
  return parts.join(' • ');
}

export function formatPackMarkdown(pack: FeedbackDraftPack): string {
  const authorLabel = pack.author || 'Testador';
  const dateStr = new Date().toLocaleString('pt-BR');
  const lines: string[] = [
    `# Pacote de Observações — Mosaico Puro`,
    `- **Usuário:** ${authorLabel}`,
    `- **Enviado em:** ${dateStr}`,
    `- **Total de observações:** ${pack.items.length}`,
    '',
    '---',
    ''
  ];

  pack.items.forEach((item, idx) => {
    const ctx = item.context;
    lines.push(`### ${idx + 1}. [${item.category}] ${formatContextSummary(ctx)}`);
    lines.push(item.note);
    lines.push(
      `> Contexto: tela=\`${ctx.screen}\` | modo=\`${ctx.mode}\` | fase=\`${ctx.levelId || '-'}\` | grade=\`${ctx.grid || '-'}\` | viewport=\`${ctx.viewport}\` | plataforma=\`${ctx.platform}\` | hora=\`${item.createdAt}\``
    );
    lines.push('');
  });

  return lines.join('\n');
}

export function buildGitHubIssueUrl(pack: FeedbackDraftPack): string {
  const authorLabel = pack.author || 'Usuário';
  const today = new Date().toISOString().slice(0, 10);
  const title = `Pacote de Observações (${pack.items.length}) — ${authorLabel} — ${today}`;
  let body = formatPackMarkdown(pack);
  // Keep URL safely under browser GET limits (~5500 chars)
  if (body.length > 5200) {
    body = body.slice(0, 5150) + '\n\n...(pacote truncado por tamanho; use o arquivo .json para versão completa)';
  }
  const params = new URLSearchParams({
    labels: 'feedback',
    title,
    body
  });
  return `${REPO_ISSUES_NEW}?${params.toString()}`;
}

export function downloadPackJson(pack: FeedbackDraftPack): void {
  const today = new Date().toISOString().slice(0, 10);
  const slug = (pack.author || 'usuario')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'usuario';
  const blob = new Blob([JSON.stringify(pack, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `observacoes-mosaico-${slug}-${today}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
