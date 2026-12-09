import { describe, expect, it } from 'vitest';

import { SUPPORTED_LOCALES, translate, type Translate } from '@/shared/i18n';

import { planBadgeLabel, showsPlanBadge, withPlanLabel } from './plan-badge';

const tFor =
  (locale: (typeof SUPPORTED_LOCALES)[number]): Translate =>
  (key, params) =>
    translate(locale, key, params);

describe('showsPlanBadge', () => {
  it('CA-1: Pro mostra o selo no feed, nos rankings e no perfil', () => {
    expect(showsPlanBadge('pro')).toBe(true);
    expect(showsPlanBadge('pro', { showFree: false })).toBe(true);
  });

  it('CA-1: Free não mostra nada', () => {
    expect(showsPlanBadge('free')).toBe(false);
    expect(showsPlanBadge('free', { showFree: false })).toBe(false);
  });

  it('CA-1: no próprio perfil o plano Free aparece como informação da conta', () => {
    expect(showsPlanBadge('free', { showFree: true })).toBe(true);
  });
});

describe('rótulo de acessibilidade do selo', () => {
  it('CA-2: o rótulo do Pro inclui "Pro" nos 3 idiomas', () => {
    expect(planBadgeLabel('pro', tFor('pt'))).toBe('Assinante Pro');
    expect(planBadgeLabel('pro', tFor('es'))).toBe('Suscriptor Pro');
    expect(planBadgeLabel('pro', tFor('en'))).toBe('Pro subscriber');
    for (const locale of SUPPORTED_LOCALES) {
      expect(planBadgeLabel('pro', tFor(locale))).toMatch(/\bPro\b/);
    }
  });

  it('CA-2: Free não tem rótulo de selo', () => {
    expect(planBadgeLabel('free', tFor('pt'))).toBeNull();
  });

  it('CA-2: o nome lido nas linhas e cards tocáveis leva o "Pro" junto', () => {
    expect(withPlanLabel('Paulo', 'pro', tFor('pt'))).toBe('Paulo, Assinante Pro');
    expect(withPlanLabel("View Paulo's profile", 'pro', tFor('en'))).toBe(
      "View Paulo's profile, Pro subscriber",
    );
    expect(withPlanLabel('Paulo', 'free', tFor('pt'))).toBe('Paulo');
  });
});
