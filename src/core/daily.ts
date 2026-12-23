const MONTHS_PT = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro'
];

const MONTHS_TITLE_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro'
];

export interface DailyChallengeInfo {
  isoDate: string;
  dayNum: number;
  monthLower: string;
  fullTitle: string;
  levelIdx: number;
  recentWeek: Array<{ iso: string; dayNum: number; isToday: boolean }>;
}

export function formatIsoLocal(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getDailyChallengeInfo(catalogLength: number, now = new Date()): DailyChallengeInfo {
  const isoDate = formatIsoLocal(now);
  const dayNum = now.getDate();
  const monthIdx = now.getMonth();
  const monthLower = MONTHS_PT[monthIdx] ?? 'dezembro';
  const fullTitle = `${dayNum} de ${MONTHS_TITLE_PT[monthIdx] ?? 'Dezembro'}`;

  // Deterministic day-of-year rotation so every day spotlights a fresh pastoral mosaic
  const startOfYear = new Date(now.getFullYear(), 0, 0);
  const diffDays = Math.floor((now.getTime() - startOfYear.getTime()) / 86_400_000);
  const safeLen = Math.max(1, catalogLength);
  const levelIdx = ((diffDays % safeLen) + safeLen) % safeLen;

  const recentWeek: Array<{ iso: string; dayNum: number; isToday: boolean }> = [];
  for (let offset = -6; offset <= 0; offset++) {
    const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
    recentWeek.push({
      iso: formatIsoLocal(dt),
      dayNum: dt.getDate(),
      isToday: offset === 0
    });
  }

  return {
    isoDate,
    dayNum,
    monthLower,
    fullTitle,
    levelIdx,
    recentWeek
  };
}
