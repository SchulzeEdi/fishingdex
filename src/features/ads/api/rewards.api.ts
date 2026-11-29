import { AppError, getSupabase, toAppError } from '@/shared/api';

/** Teto de capturas extras por vídeo no mês (o servidor impõe o mesmo). */
export const MAX_AD_REWARDS_PER_MONTH = 3;

function monthStartIso(now: Date = new Date()): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
}

/** Capturas extras já ganhas com vídeo neste mês (RLS: só as próprias). */
export async function fetchMonthAdRewards(): Promise<number> {
  const { count, error } = await getSupabase()
    .from('ad_rewards')
    .select('id', { count: 'exact', head: true })
    .gte('created_at', monthStartIso());
  if (error) throw toAppError(error);
  return Math.min(count ?? 0, MAX_AD_REWARDS_PER_MONTH);
}

export type RewardOutcome = 'granted' | 'limit' | 'too_soon';

/** Registra o vídeo assistido no servidor (que aplica teto e intervalo) e devolve o total do mês. */
export async function claimAdReward(): Promise<{ outcome: RewardOutcome; total: number }> {
  const { data, error } = await getSupabase().rpc('claim_ad_reward');
  if (!error) return { outcome: 'granted', total: Number(data) };
  const message = error.message ?? '';
  if (message.includes('ad_reward_limit')) return { outcome: 'limit', total: MAX_AD_REWARDS_PER_MONTH };
  if (message.includes('ad_reward_too_soon')) return { outcome: 'too_soon', total: -1 };
  if (message.includes('pro_has_no_limit')) throw new AppError('unknown', 'pro_has_no_limit');
  throw toAppError(error);
}
