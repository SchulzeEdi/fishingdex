import { describe, expect, it } from 'vitest';

import { MESSAGES, SUPPORTED_LOCALES } from '@/shared/i18n';

import * as planLimits from './plan-limits';

describe('plan-limits (D-16: Free sem cota, modelo híbrido CHG-005)', () => {
  it('CA-1: plan-limits não limita mais o Free — sem cota mensal nem capturas extras por vídeo', () => {
    for (const gone of [
      'FREE_MONTHLY_CATCH_LIMIT',
      'freeCatchLimit',
      'canRegisterCatch',
      'remainingCatches',
      // Free também aparece para os outros desde a T-12 (D-15): a regra "só Pro aparece" saiu.
      'isVisibleToOthers',
    ]) {
      expect(planLimits, gone).not.toHaveProperty(gone);
    }
  });

  it('CA-1: Free e Pro veem o social (feed e ranking)', () => {
    expect(planLimits.canViewSocial('free')).toBe(true);
    expect(planLimits.canViewSocial('pro')).toBe(true);
  });

  it('CA-1: textos da cota, da tela de limite e do vídeo recompensado saíram das 3 línguas', () => {
    const orphans = [
      'quota.used',
      'paywall.limitTitle',
      'paywall.limitMessage',
      'ads.rewardCta',
      'ads.rewardHelp',
      'ads.rewardTitle',
      'ads.rewardEarned',
      'ads.rewardLimit',
      'ads.rewardTooSoon',
      'ads.rewardUnavailable',
    ];
    for (const locale of SUPPORTED_LOCALES) {
      for (const key of orphans) {
        expect(MESSAGES[locale], `${locale}.${key}`).not.toHaveProperty(key);
      }
    }
  });
});
