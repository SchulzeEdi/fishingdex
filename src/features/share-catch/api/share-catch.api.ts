import { getSupabase, toAppError } from '@/shared/api';

import { MONTH_RANK_TOP, rankPositionOf } from '../model/share-card';

/**
 * Conta 1 toque em "Compartilhar" (PRD-V1-02 RF-4, painel de tração). Nunca lança: falhar a
 * contagem não pode impedir o compartilhamento (T-19 CA-5). Devolve `true` se o servidor gravou;
 * `false` se não gravou (sem rede, captura que o usuário não vê ou teto anti-abuso de 100 toques
 * em 24 h).
 */
export async function logCatchShare(catchId: string): Promise<boolean> {
  try {
    const { data, error } = await getSupabase().rpc('log_catch_share', { p_catch_id: catchId });
    return !error && data === true;
  } catch {
    return false;
  }
}

interface MonthTopRow {
  rank_position: number;
  catch_id: string;
}

/**
 * Posição da captura no ranking geral do mês, se estiver no top 10 (senão null). Usa a mesma RPC
 * da aba Ranking (`get_ranking`, recorte "Mês", global) pedindo só 10 linhas: as regras de quem
 * entra (pública, com foto, autor não banido, sem denúncias acima do limite) ficam num lugar só e
 * não precisa de migration nova.
 */
export async function fetchMonthRank(catchId: string): Promise<number | null> {
  const { data, error } = await getSupabase().rpc('get_ranking', {
    p_period: 'month',
    p_country: null,
    p_species: null,
    p_limit: MONTH_RANK_TOP,
  });
  if (error) throw toAppError(error);
  const rows = ((data ?? []) as MonthTopRow[]).map((r) => ({
    catchId: r.catch_id,
    position: Number(r.rank_position),
  }));
  return rankPositionOf(rows, catchId);
}
