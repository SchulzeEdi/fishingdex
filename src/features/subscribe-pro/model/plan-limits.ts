import type { Plan } from '@/entities/user';

/** Free registra até 3 capturas/mês (D-9), mais as ganhas com vídeo (CHG-005). */
export const FREE_MONTHLY_CATCH_LIMIT = 3;

/** Modelo híbrido (CHG-005): todo mundo vê feed e ranking; Free vê com anúncios. */
export function canViewSocial(_plan: Plan): boolean {
  return true;
}

/** Cota do mês para Free: 3 + capturas extras ganhas com vídeo. */
export function freeCatchLimit(adRewards = 0): number {
  return FREE_MONTHLY_CATCH_LIMIT + Math.max(0, adRewards);
}

/** Free não aparece pros outros (aparecer no feed/ranking é benefício do Pro). */
export function isVisibleToOthers(plan: Plan): boolean {
  return plan === 'pro';
}

/** Pode registrar mais uma captura neste mês? Pro é ilimitado; Free até o limite. */
export function canRegisterCatch(plan: Plan, catchesThisMonth: number, adRewards = 0): boolean {
  if (plan === 'pro') return true;
  return catchesThisMonth < freeCatchLimit(adRewards);
}

/** Quantas capturas ainda restam no mês (Infinity para Pro). */
export function remainingCatches(plan: Plan, catchesThisMonth: number, adRewards = 0): number {
  if (plan === 'pro') return Number.POSITIVE_INFINITY;
  return Math.max(0, freeCatchLimit(adRewards) - catchesThisMonth);
}
