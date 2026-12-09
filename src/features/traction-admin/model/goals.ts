/**
 * Metas de validação do PRD-V1-02 (D-22 e §6) comparadas com os números do painel.
 * Tudo puro: a tela só desenha o que sai daqui.
 */
import type { Locale } from '@/shared/i18n';

import type { Traction, TractionByCountry, TractionCountry, TractionWeek } from './traction';

/**
 * Metas de 60 dias, contadas a partir do dia 0 (publicação da 1.2.0). `atFishery` é em % das
 * capturas da janela; as outras são contagens.
 */
export const TRACTION_GOALS = {
  fisheries: 10,
  fishers: 50,
  shares: 30,
  atFishery: 30,
} as const;

/** Prazo da meta, em dias a partir do dia 0. */
export const GOAL_WINDOW_DAYS = 60;

export type GoalId = keyof typeof TRACTION_GOALS;
export type GoalUnit = 'count' | 'percent';

export interface GoalProgress {
  id: GoalId;
  /** Valor atual; `null` quando não dá para medir (% sem capturas na janela). */
  value: number | null;
  target: number;
  unit: GoalUnit;
  met: boolean;
  /** Quanto falta (0 quando atingida). No %, em pontos percentuais, com 1 casa. */
  remaining: number;
  /** 0–100: quanto da meta já foi alcançado (barra de progresso). */
  progress: number;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

/** Compara um valor com a meta: atingida quando o valor é maior ou igual ao alvo. */
export function compareToGoal(
  id: GoalId,
  value: number | null,
  target: number,
  unit: GoalUnit,
): GoalProgress {
  if (value === null || !Number.isFinite(value)) {
    return { id, value: null, target, unit, met: false, remaining: target, progress: 0 };
  }
  const met = value >= target;
  const progress = target > 0 ? Math.min(100, Math.max(0, (value / target) * 100)) : 100;
  return { id, value, target, unit, met, remaining: met ? 0 : round1(target - value), progress };
}

/**
 * As 4 metas do D-22 lado a lado com os números da janela. Pesqueiros aprovados contam qualquer
 * dono, inclusive conta interna (o fundador cadastra para os donos, R-5): o painel mostra
 * `fisheries.ownedByInternal` ao lado, sem descontar.
 */
export function tractionGoals(t: Traction): GoalProgress[] {
  return [
    compareToGoal('fisheries', t.fisheries.approved, TRACTION_GOALS.fisheries, 'count'),
    compareToGoal('fishers', t.accounts.withTwoPlusCatches, TRACTION_GOALS.fishers, 'count'),
    compareToGoal('shares', t.shares.total, TRACTION_GOALS.shares, 'count'),
    compareToGoal('atFishery', t.catches.atFisheryPct, TRACTION_GOALS.atFishery, 'percent'),
  ];
}

/** % de capturas marcadas em pesqueiro (1 casa); `null` sem capturas. */
export function atFisheryPct(catches: number, atFishery: number): number | null {
  return catches > 0 ? round1((100 * atFishery) / catches) : null;
}

export interface CountryRow extends TractionByCountry {
  atFisheryPct: number | null;
}

const COUNTRY_ORDER: readonly TractionCountry[] = ['BR', 'AR', 'US', null];

const emptyCountry = (country: TractionCountry): TractionByCountry => ({
  country,
  accounts: 0,
  withTwoPlusCatches: 0,
  catches: 0,
  atFishery: 0,
  shares: 0,
  pro: 0,
  fisheriesApproved: 0,
  partnersActive: 0,
});

/** Recorte por país sempre com BR, AR, US e sem país, nessa ordem (linha ausente vira zeros). */
export function countryRows(t: Traction): CountryRow[] {
  return COUNTRY_ORDER.map((country) => {
    const row = t.byCountry.find((c) => c.country === country) ?? emptyCountry(country);
    return { ...row, atFisheryPct: atFisheryPct(row.catches, row.atFishery) };
  });
}

export type WeeklyMetric = 'catches' | 'newAccounts' | 'shares';

export interface WeeklyBar {
  weekStart: string;
  value: number;
  /** 0–1 em relação à maior semana da série (altura da barra). */
  ratio: number;
  /** Só na série de capturas: quantas foram marcadas em pesqueiro (0 nas outras). */
  atFishery: number;
  atFisheryRatio: number;
}

export interface WeeklySeries {
  max: number;
  bars: WeeklyBar[];
  /** Nenhuma semana com valor maior que zero. */
  empty: boolean;
}

/** Barras da série semanal para uma métrica (da semana mais antiga para a atual). */
export function weeklySeries(weeks: readonly TractionWeek[], metric: WeeklyMetric): WeeklySeries {
  const max = weeks.reduce((m, w) => Math.max(m, w[metric]), 0);
  const ratio = (n: number) => (max > 0 ? Math.min(1, n / max) : 0);
  const bars = weeks.map((w) => {
    const fishery = metric === 'catches' ? w.atFishery : 0;
    return {
      weekStart: w.weekStart,
      value: w[metric],
      ratio: ratio(w[metric]),
      atFishery: fishery,
      atFisheryRatio: ratio(fishery),
    };
  });
  return { max, bars, empty: max === 0 };
}

/** Rótulo curto da semana: 'dd/mm' (pt/es) ou 'mm/dd' (en), a partir de 'AAAA-MM-DD' (UTC). */
export function formatWeekStart(weekStart: string, locale: Locale): string {
  const m = /^\d{4}-(\d{2})-(\d{2})$/.exec(weekStart);
  if (!m) return weekStart;
  return locale === 'en' ? `${m[1]}/${m[2]}` : `${m[2]}/${m[1]}`;
}

/** Painel sem nada para mostrar: nenhum pescador real, pesqueiro, captura ou toque. */
export function isEmptyTraction(t: Traction): boolean {
  return (
    t.accounts.total === 0 &&
    t.fisheries.approved === 0 &&
    t.catches.total === 0 &&
    t.shares.total === 0
  );
}
