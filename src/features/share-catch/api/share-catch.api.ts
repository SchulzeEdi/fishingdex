import { getSupabase } from '@/shared/api';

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
