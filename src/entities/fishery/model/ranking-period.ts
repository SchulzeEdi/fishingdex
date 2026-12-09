/** Recortes do ranking do pesqueiro (T-18, RF-3): os mesmos do ranking geral. */
export type FisheryRankingPeriod = 'month' | 'year' | 'all';

/**
 * Início do recorte, igual ao servidor (`get_fishery_ranking`/`get_ranking`): calendário em
 * UTC. 'month' = dia 1º do mês corrente; 'year' = 1º de janeiro; 'all' = sem corte (null).
 */
export function fisheryPeriodStart(
  period: FisheryRankingPeriod,
  now: Date = new Date(),
): Date | null {
  switch (period) {
    case 'month':
      return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    case 'year':
      return new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
    case 'all':
      return null;
  }
}

/**
 * Recorta no aparelho uma lista que veio "de sempre" e renumera as posições, mantendo a ordem
 * do servidor (maior primeiro; empate = quem pegou antes). Só para quando o servidor ainda não
 * tem o parâmetro de período (antes da migration do T-18 chegar à produção).
 */
export function rankWithinPeriod<T extends { position: number; caughtAt: string }>(
  rows: readonly T[],
  period: FisheryRankingPeriod,
  limit: number,
  now: Date = new Date(),
): T[] {
  const start = fisheryPeriodStart(period, now);
  return [...rows]
    .sort((a, b) => a.position - b.position)
    .filter((r) => !start || new Date(r.caughtAt) >= start)
    .slice(0, Math.max(limit, 1))
    .map((r, i) => ({ ...r, position: i + 1 }));
}
