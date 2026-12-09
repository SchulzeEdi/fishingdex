import { AppError, getSupabase, toAppError } from '@/shared/api';

import { deviceTimeZone, parseCatchStats, type CatchStats } from '../model/stats';

/**
 * Estatísticas do próprio pescador (RPC my_catch_stats, só Pro). O servidor filtra por
 * auth.uid(): não há parâmetro de usuário (RNF-4). O fuso do aparelho define a faixa de horário
 * e o mês; sem ele, a RPC usa o padrão do país do perfil.
 */
export async function fetchMyCatchStats(): Promise<CatchStats> {
  const { data, error } = await getSupabase().rpc('my_catch_stats', { p_tz: deviceTimeZone() });
  if (error) throw toAppError(error);
  const stats = parseCatchStats(data);
  if (!stats) throw new AppError('unknown', 'my_catch_stats: resposta inesperada');
  return stats;
}
