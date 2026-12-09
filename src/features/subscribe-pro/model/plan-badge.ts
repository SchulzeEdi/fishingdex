import type { Plan } from '@/entities/user';
import type { Translate } from '@/shared/i18n';

/**
 * CA-1 (T-22, RF-7): o selo marca quem é Pro. No feed, nos rankings e no perfil de outros
 * pescadores, o Free não mostra nada. Só no próprio perfil o plano Free aparece, como informação
 * da conta (`showFree`).
 */
export function showsPlanBadge(plan: Plan, opts: { showFree?: boolean } = {}): boolean {
  return plan === 'pro' || opts.showFree === true;
}

/** CA-2: rótulo do selo para leitor de tela ("Assinante Pro"); null = Free, nada a anunciar. */
export function planBadgeLabel(plan: Plan, t: Translate): string | null {
  return plan === 'pro' ? t('plan.proA11y') : null;
}

/**
 * CA-2: acrescenta o selo a um rótulo de acessibilidade que já tem o nome, para o leitor de
 * tela anunciar o Pro também onde o selo fica dentro de um elemento tocável ("Paulo, assinante
 * Pro"). No Free o rótulo volta igual.
 */
export function withPlanLabel(label: string, plan: Plan, t: Translate): string {
  const badge = planBadgeLabel(plan, t);
  return badge ? `${label}, ${badge}` : label;
}
