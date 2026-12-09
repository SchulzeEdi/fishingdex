import { translate, type Locale } from '@/shared/i18n';

import type { CatchStats, MonthPoint, StatItem } from './stats';

/** Capturas por mês da prévia, do mais antigo ao atual (soma = SAMPLE_TOTAL). */
const SAMPLE_MONTHS = [0, 1, 2, 1, 3, 2, 0, 1, 2, 3, 2, 1] as const;
export const SAMPLE_TOTAL = 18;

const item = (
  key: string,
  count: number,
  bestCm: number,
  bestKg: number | null,
  bestSpecies: string,
  label: string | null = null,
): StatItem => ({ key, label, count, bestCm, bestKg, bestSpecies, bestCatchId: null });

/** "AAAA-MM" dos 12 meses até `now` (UTC), do mais antigo ao atual. */
export function lastTwelveMonths(now: Date = new Date()): string[] {
  return Array.from({ length: 12 }, (_, i) => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (11 - i), 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  });
}

/**
 * Dados de EXEMPLO para a prévia borrada do Free (CA-4): nunca são os números do usuário.
 * Coerentes entre si (cada grupo soma o total) para a prévia parecer real.
 */
export function sampleStats(locale: Locale, now: Date = new Date()): CatchStats {
  const months = lastTwelveMonths(now);
  const byMonth: MonthPoint[] = months.map((month, i) => {
    const count = SAMPLE_MONTHS[i] ?? 0;
    return { month, count, bestCm: count > 0 ? 30 + count * 6 : null };
  });
  return {
    total: SAMPLE_TOTAL,
    tz: 'UTC',
    bySpecies: [
      item('tucunare-amarelo', 7, 52, 2.4, 'tucunare-amarelo'),
      item('tilapia', 6, 41, 1.6, 'tilapia'),
      item('traira', 5, 48, 1.9, 'traira'),
    ],
    byBait: [
      item('lure', 8, 52, 2.4, 'tucunare-amarelo', translate(locale, 'stats.sample.bait1')),
      item('worm', 6, 41, 1.6, 'tilapia', translate(locale, 'stats.sample.bait2')),
      item('shrimp', 4, 48, 1.9, 'traira', translate(locale, 'stats.sample.bait3')),
    ],
    byRod: [],
    byReel: [],
    byLine: [],
    byHour: [
      item('dawn', 7, 52, 2.4, 'tucunare-amarelo'),
      item('dusk', 4, 48, 1.9, 'traira'),
      item('morning', 4, 41, 1.6, 'tilapia'),
      item('afternoon', 2, 35, null, 'tilapia'),
      item('night', 1, 44, null, 'traira'),
    ],
    byFishery: [
      item('sample', 9, 52, 2.4, 'tucunare-amarelo', translate(locale, 'stats.sample.fishery')),
    ],
    byMonth,
  };
}
