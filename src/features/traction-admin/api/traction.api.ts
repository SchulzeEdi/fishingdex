import { getSupabase, toAppError } from '@/shared/api';

import { parseTraction, type Traction } from '../model/traction';

export interface TractionQuery {
  /** Início da janela (ISO). Sem valor = desde sempre. Para a meta D-22: o dia 0 da 1.2.0. */
  since?: string | null;
  /** Semanas da série "capturas por semana" (o servidor limita entre 1 e 52; padrão 12). */
  weeks?: number;
}

/** Números do painel de tração (só admin; o servidor recusa os demais com "forbidden"). */
export async function fetchTraction(query: TractionQuery = {}): Promise<Traction> {
  const { data, error } = await getSupabase().rpc('admin_traction', {
    p_since: query.since ?? null,
    p_weeks: query.weeks ?? 12,
  });
  if (error) throw toAppError(error);
  return parseTraction(data);
}

/** Marca (ou desmarca) uma conta como interna: ela sai dos números do painel (só admin). */
export async function setUserInternal(userId: string, internal: boolean): Promise<void> {
  const { error } = await getSupabase().rpc('admin_set_user_internal', {
    p_user_id: userId,
    p_internal: internal,
  });
  if (error) throw toAppError(error);
}
