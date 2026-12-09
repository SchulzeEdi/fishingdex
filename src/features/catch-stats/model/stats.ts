import { z } from 'zod';

import { SPECIES_SEED, speciesName } from '@/entities/fish-species';
import type { Plan } from '@/entities/user';
import { AppError } from '@/shared/api';
import { formatSize, formatWeight, translate, type Locale } from '@/shared/i18n';

/** Abaixo disso as estatísticas dizem pouco (R-7): a tela mostra quantas faltam (CA-3). */
export const MIN_CATCHES_FOR_STATS = 5;

/** Faixas de 4 h na hora local, na ordem do dia (mesmas keys da RPC my_catch_stats). */
export const HOUR_BANDS = ['late', 'dawn', 'morning', 'afternoon', 'dusk', 'night'] as const;
export type HourBand = (typeof HOUR_BANDS)[number];

export type StatDimension = 'species' | 'bait' | 'rod' | 'reel' | 'line' | 'hour' | 'fishery';

/** Um grupo (uma espécie, uma isca, uma faixa de horário...): quantas e o maior peixe. */
export interface StatItem {
  key: string;
  /** Como o pescador escreveu (isca/equipamento) ou nome do pesqueiro; null = o app traduz. */
  label: string | null;
  count: number;
  bestCm: number | null;
  bestKg: number | null;
  bestSpecies: string | null;
  bestCatchId: string | null;
}

export interface MonthPoint {
  /** "AAAA-MM" no fuso usado pela RPC. */
  month: string;
  count: number;
  bestCm: number | null;
}

export interface CatchStats {
  total: number;
  /** Fuso IANA usado na faixa de horário e no mês. */
  tz: string;
  bySpecies: StatItem[];
  byBait: StatItem[];
  byRod: StatItem[];
  byReel: StatItem[];
  byLine: StatItem[];
  byHour: StatItem[];
  byFishery: StatItem[];
  /** 12 meses, do mais antigo ao atual. */
  byMonth: MonthPoint[];
}

// ---------------------------------------------------------------------------------------
// Borda: a resposta da RPC my_catch_stats (jsonb) validada com Zod (constitution §6)
// ---------------------------------------------------------------------------------------
const count = z.number().int().nonnegative();
const optionalNumber = z
  .number()
  .finite()
  .nullable()
  .optional()
  .transform((v) => v ?? null);
const optionalText = z
  .string()
  .nullable()
  .optional()
  .transform((v) => v ?? null);

const itemSchema = z
  .object({
    key: z.string().min(1),
    label: optionalText,
    count,
    best_cm: optionalNumber,
    best_kg: optionalNumber,
    best_species: optionalText,
    best_catch_id: optionalText,
  })
  .transform((r): StatItem => ({
    key: r.key,
    label: r.label,
    count: r.count,
    bestCm: r.best_cm,
    bestKg: r.best_kg,
    bestSpecies: r.best_species,
    bestCatchId: r.best_catch_id,
  }));

const itemList = z
  .array(itemSchema)
  .nullable()
  .optional()
  .transform((v) => v ?? []);

const monthSchema = z
  .object({
    month: z.string().regex(/^\d{4}-\d{2}$/),
    count,
    best_cm: optionalNumber,
  })
  .transform((r): MonthPoint => ({ month: r.month, count: r.count, bestCm: r.best_cm }));

const statsSchema = z
  .object({
    total: count,
    tz: z.string(),
    by_species: itemList,
    by_bait: itemList,
    by_rod: itemList,
    by_reel: itemList,
    by_line: itemList,
    by_hour: itemList,
    by_fishery: itemList,
    by_month: z
      .array(monthSchema)
      .nullable()
      .optional()
      .transform((v) => v ?? []),
  })
  .transform((r): CatchStats => ({
    total: r.total,
    tz: r.tz,
    bySpecies: r.by_species,
    byBait: r.by_bait,
    byRod: r.by_rod,
    byReel: r.by_reel,
    byLine: r.by_line,
    byHour: r.by_hour,
    byFishery: r.by_fishery,
    byMonth: r.by_month,
  }));

/** Converte a resposta da RPC; formato inesperado = null (a tela mostra erro). */
export function parseCatchStats(raw: unknown): CatchStats | null {
  const parsed = statsSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

// ---------------------------------------------------------------------------------------
// Gate: plano (CA-4) e mínimo de capturas (CA-3)
// ---------------------------------------------------------------------------------------
export type StatsGate =
  /** Free: prévia borrada com dados de exemplo + convite para o Pro (@receita). */
  | { kind: 'locked' }
  /** Pro com menos de 5 capturas: quantas faltam. */
  | { kind: 'needMore'; count: number; missing: number }
  /** Pro com 5 ou mais: os números. */
  | { kind: 'ready' };

/** Quantas capturas faltam para as estatísticas aparecerem (0 = já pode). */
export function missingCatches(catchCount: number): number {
  const done = Number.isFinite(catchCount) ? Math.max(0, Math.floor(catchCount)) : 0;
  return Math.max(0, MIN_CATCHES_FOR_STATS - done);
}

/**
 * O que a tela mostra. O plano vem antes: Free sempre vê a prévia de exemplo com o convite,
 * tenha quantas capturas tiver (os números dele nunca são buscados); Pro vê os números a partir
 * de 5 capturas e, abaixo disso, quantas faltam.
 */
export function statsGate(plan: Plan, catchCount: number): StatsGate {
  if (plan !== 'pro') return { kind: 'locked' };
  const missing = missingCatches(catchCount);
  return missing > 0
    ? { kind: 'needMore', count: Math.max(0, Math.floor(catchCount) || 0), missing }
    : { kind: 'ready' };
}

/** Só o Pro busca os números (a RPC recusa o Free com pro_required). */
export function canFetchStats(plan: Plan): boolean {
  return plan === 'pro';
}

/** O servidor disse que o plano não é Pro (ex.: assinatura venceu): volta para a prévia. */
export function isProRequired(error: unknown): boolean {
  return error instanceof AppError && error.code === 'pro_required';
}

// ---------------------------------------------------------------------------------------
// Agregações e formatadores da tela
// ---------------------------------------------------------------------------------------
const SPECIES = new Map(SPECIES_SEED.map((s) => [s.id, s]));

export function isHourBand(key: string): key is HourBand {
  return (HOUR_BANDS as readonly string[]).includes(key);
}

const emptyItem = (key: string): StatItem => ({
  key,
  label: null,
  count: 0,
  bestCm: null,
  bestKg: null,
  bestSpecies: null,
  bestCatchId: null,
});

/** As 6 faixas na ordem do dia, com zero nas que não têm captura (a RPC só manda as com dado). */
export function withAllHourBands(items: readonly StatItem[]): StatItem[] {
  const byKey = new Map(items.map((i) => [i.key, i]));
  return HOUR_BANDS.map((band) => byKey.get(band) ?? emptyItem(band));
}

/** Um card de grupo na tela (espécie, isca, horário, pesqueiro, vara, molinete, linha). */
export interface StatSection {
  dimension: StatDimension;
  title: `stats.by${'Species' | 'Bait' | 'Hour' | 'Fishery' | 'Rod' | 'Reel' | 'Line'}`;
  items: StatItem[];
}

/**
 * Cards da tela, na ordem, só os que têm dados. Os de vara, molinete/carretilha e linha aparecem
 * quando o pescador anotou o equipamento no registro (T-28). A prévia do Free fica mais curta
 * (isca e horário) para o convite do Pro aparecer sem rolar muito.
 */
export function statSections(stats: CatchStats, preview = false): StatSection[] {
  const hours = stats.byHour.length > 0 ? withAllHourBands(stats.byHour) : [];
  const sections: StatSection[] = preview
    ? [
        { dimension: 'bait', title: 'stats.byBait', items: stats.byBait },
        { dimension: 'hour', title: 'stats.byHour', items: hours },
      ]
    : [
        { dimension: 'species', title: 'stats.bySpecies', items: stats.bySpecies },
        { dimension: 'bait', title: 'stats.byBait', items: stats.byBait },
        { dimension: 'hour', title: 'stats.byHour', items: hours },
        { dimension: 'fishery', title: 'stats.byFishery', items: stats.byFishery },
        { dimension: 'rod', title: 'stats.byRod', items: stats.byRod },
        { dimension: 'reel', title: 'stats.byReel', items: stats.byReel },
        { dimension: 'line', title: 'stats.byLine', items: stats.byLine },
      ];
  return sections.filter((s) => s.items.length > 0);
}

/** Maior contagem da lista (escala das barras). */
export function maxCount(values: readonly { count: number }[]): number {
  return values.reduce((max, v) => Math.max(max, v.count), 0);
}

/** Tamanho da barra (0–100) em relação ao maior valor; com captura, nunca some (mín. 4%). */
export function barPercent(value: number, max: number): number {
  if (value <= 0 || max <= 0) return 0;
  return Math.max(4, Math.min(100, Math.round((value / max) * 100)));
}

/** Nome da espécie no idioma do app (id desconhecido = o próprio id). */
export function speciesLabel(id: string, locale: Locale): string {
  const species = SPECIES.get(id);
  return species ? speciesName(species, locale) : id;
}

/** Rótulo de um grupo: espécie e horário traduzidos; isca/equipamento/pesqueiro como vieram. */
export function itemLabel(dimension: StatDimension, item: StatItem, locale: Locale): string {
  if (dimension === 'species') return speciesLabel(item.key, locale);
  if (dimension === 'hour') {
    return isHourBand(item.key) ? translate(locale, `stats.hour.${item.key}`) : item.key;
  }
  return item.label ?? item.key;
}

/** "45 cm · 1,8 kg" (peso só se anotado); null sem peixe. */
export function bestFishLabel(
  locale: Locale,
  item: { bestCm: number | null; bestKg: number | null },
): string | null {
  if (item.bestCm === null) return null;
  const size = formatSize(locale, item.bestCm);
  return item.bestKg === null ? size : `${size} · ${formatWeight(locale, item.bestKg)}`;
}

/** "1 captura" / "7 capturas". */
export function catchCountLabel(locale: Locale, n: number): string {
  return n === 1 ? translate(locale, 'stats.countOne') : translate(locale, 'stats.count', { n });
}

/** "Falta 1 captura" / "Faltam 3 capturas". */
export function missingLabel(locale: Locale, missing: number): string {
  return missing === 1
    ? translate(locale, 'stats.missingOne')
    : translate(locale, 'stats.missingMany', { n: missing });
}

/** "2026-11" → "nov" (abreviação do idioma do app). */
export function monthLabel(locale: Locale, month: string): string {
  const index = Number(month.slice(5, 7)) - 1;
  const names = translate(locale, 'stats.months').split(',');
  return names[index]?.trim() || month;
}

/**
 * Rótulo do mês em todas as colunas (1) ou a cada 2 (telas estreitas, 320–360 pt), para o texto
 * não cortar. `minColumn` = largura mínima de coluna para o rótulo inteiro.
 */
export function monthLabelEvery(
  chartWidth: number,
  columns: number,
  gap: number,
  minColumn: number,
): 1 | 2 {
  const column = monthColumnWidth(chartWidth, columns, gap);
  return column === 0 || column >= minColumn ? 1 : 2;
}

/** Largura de cada coluna do gráfico (0 enquanto não foi medido). */
export function monthColumnWidth(chartWidth: number, columns: number, gap: number): number {
  if (!(chartWidth > 0) || columns <= 0) return 0;
  return Math.max(0, (chartWidth - gap * Math.max(0, columns - 1)) / columns);
}

/** A coluna mostra o rótulo? Conta a partir do mês atual (a última sempre tem rótulo). */
export function showsMonthLabel(index: number, columns: number, every: 1 | 2): boolean {
  return (columns - 1 - index) % every === 0;
}

export interface StatsSummary {
  total: number;
  species: number;
  /** Maior peixe de todos (com a espécie). */
  biggest: StatItem | null;
  /** Isca que mais deu peixe. */
  topBait: StatItem | null;
  /** Faixa de horário com mais capturas. */
  bestHour: StatItem | null;
}

const byCountThenSize = (a: StatItem, b: StatItem) =>
  b.count - a.count || (b.bestCm ?? 0) - (a.bestCm ?? 0);

const top = (items: readonly StatItem[]): StatItem | null =>
  items.filter((i) => i.count > 0).sort(byCountThenSize)[0] ?? null;

/** Destaques do topo da tela. */
export function summarize(stats: CatchStats): StatsSummary {
  const biggest = stats.bySpecies.reduce<StatItem | null>(
    (best, item) =>
      item.bestCm !== null && (best === null || item.bestCm > (best.bestCm ?? 0)) ? item : best,
    null,
  );
  return {
    total: stats.total,
    species: stats.bySpecies.length,
    biggest,
    topBait: top(stats.byBait),
    bestHour: top(stats.byHour),
  };
}

// ---------------------------------------------------------------------------------------
// Fuso do aparelho (a faixa de horário e o mês são calculados nele pela RPC)
// ---------------------------------------------------------------------------------------
const IANA_ZONE = /^[A-Za-z_]+(\/[A-Za-z0-9_+-]+){0,2}$/;

/** Nome IANA ("America/Sao_Paulo", "UTC") pela mesma regra da RPC; senão null. */
export function normalizeTimeZone(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const tz = value.trim();
  return tz.length > 0 && tz.length <= 64 && IANA_ZONE.test(tz) ? tz : null;
}

/** Fuso do aparelho; null se o motor JS não informar (a RPC usa o padrão do país). */
export function deviceTimeZone(): string | null {
  try {
    return normalizeTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
  } catch {
    return null;
  }
}
