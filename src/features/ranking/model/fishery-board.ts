import type { RankingPeriod } from './period';

/** Recortes do ranking do pesqueiro, na ordem do seletor; o mês é o padrão (RF-3, D-17). */
export const FISHERY_RANKING_PERIODS: readonly RankingPeriod[] = ['month', 'year', 'all'];
export const DEFAULT_FISHERY_RANKING_PERIOD: RankingPeriod = 'month';

/** Rótulo do 1º colocado em destaque, por recorte ("Maior do mês" no padrão). */
export const FISHERY_LEADER_LABEL = {
  month: 'fishery.leaderMonth',
  year: 'fishery.leaderYear',
  all: 'fishery.leaderAll',
} as const satisfies Record<RankingPeriod, string>;

/** Título do estado vazio, por recorte (o texto do convite para registrar é o mesmo). */
export const FISHERY_EMPTY_TITLE = {
  month: 'fishery.rankingEmptyMonth',
  year: 'fishery.rankingEmptyYear',
  all: 'fishery.rankingEmptyAll',
} as const satisfies Record<RankingPeriod, string>;

/**
 * CA-1: todo pesqueiro aprovado mostra o ranking — Básico ou Parceiro, do dono ou não (saiu a
 * condição `isPartner || isMine`). Em análise ou recusado continua sem ranking.
 */
export function hasFisheryRanking(fishery: { status: string }): boolean {
  return fishery.status === 'approved';
}

/** O que a seção do ranking do pesqueiro mostra. */
export type FisheryBoard<T> =
  | { kind: 'signIn' }
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'empty'; period: RankingPeriod }
  | { kind: 'ranked'; period: RankingPeriod; leader: T; others: T[] };

/** Resultado de uma busca, com o recorte a que pertence (o dado anterior fica visível ao recarregar). */
export interface FisheryRankingResult<T> {
  period: RankingPeriod;
  rows: readonly T[];
}

/**
 * CA-1/CA-3: estado da seção a partir do login, do recorte escolhido e do último resultado.
 * - quem não entrou é convidado a entrar (o ranking exige login);
 * - resultado de outro recorte (troca em andamento) não é mostrado com o rótulo novo: carrega;
 * - lista vazia vira convite para registrar;
 * - o 1º do recorte fica em destaque no topo e o resto segue em lista, na ordem das posições.
 */
export function fisheryBoard<T extends { position: number }>(input: {
  signedIn: boolean;
  period: RankingPeriod;
  status: 'idle' | 'loading' | 'ready' | 'error';
  data: FisheryRankingResult<T> | null;
}): FisheryBoard<T> {
  if (!input.signedIn) return { kind: 'signIn' };
  const rows = input.data?.period === input.period ? input.data.rows : null;
  if (rows === null) return input.status === 'error' ? { kind: 'error' } : { kind: 'loading' };
  const [leader, ...others] = [...rows].sort((a, b) => a.position - b.position);
  if (!leader) return { kind: 'empty', period: input.period };
  return { kind: 'ranked', period: input.period, leader, others };
}
