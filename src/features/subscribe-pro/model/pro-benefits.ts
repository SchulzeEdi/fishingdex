import type { Messages } from '@/shared/i18n';

/**
 * Benefícios do Pro mostrados na vitrine (`/pro` e no card do paywall), na ordem da tela.
 * PRD-V1-02 D-19 / RF-8 (CHG-017): o Pro vende valor, não restrição — sem anúncios,
 * estatísticas do pescador, mapa dos meus pontos e selo Pro. "Capturas ilimitadas" e
 * "aparecer no feed/ranking" saíram (o Free já tem os dois). Preços não mudam (D-23).
 */
export const PRO_BENEFITS = [
  'paywall.perkNoAds',
  'paywall.perkStats',
  'paywall.perkMap',
  'paywall.perkBadge',
] as const satisfies readonly (keyof Messages)[];

export type ProBenefitKey = (typeof PRO_BENEFITS)[number];
