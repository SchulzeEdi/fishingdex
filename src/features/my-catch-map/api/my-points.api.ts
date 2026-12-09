import { getSupabase, toAppError } from '@/shared/api';

import { toCatchPoints, type CatchPoint, type CatchPointRow } from '../model/catch-point';

/**
 * Pontos das minhas capturas (RPC `my_catch_points`, T-21): só as do usuário logado com local,
 * inclusive as de local privado. Mais recentes primeiro (até 500).
 */
export async function fetchMyCatchPoints(): Promise<CatchPoint[]> {
  const { data, error } = await getSupabase().rpc('my_catch_points');
  if (error) throw toAppError(error);
  return toCatchPoints((data ?? []) as CatchPointRow[]);
}
