import { describe, expect, it } from 'vitest';

import {
  canRegisterCatch,
  canViewSocial,
  FREE_MONTHLY_CATCH_LIMIT,
  freeCatchLimit,
  isVisibleToOthers,
  remainingCatches,
} from './plan-limits';

describe('plan-limits (D-9 + modelo híbrido CHG-005)', () => {
  it('todos veem o social; só Pro aparece para os outros', () => {
    expect(canViewSocial('free')).toBe(true);
    expect(canViewSocial('pro')).toBe(true);
    expect(isVisibleToOthers('free')).toBe(false);
    expect(isVisibleToOthers('pro')).toBe(true);
  });

  it('Free registra até o limite mensal; Pro ilimitado', () => {
    expect(canRegisterCatch('free', FREE_MONTHLY_CATCH_LIMIT - 1)).toBe(true);
    expect(canRegisterCatch('free', FREE_MONTHLY_CATCH_LIMIT)).toBe(false);
    expect(canRegisterCatch('pro', 9999)).toBe(true);
  });

  it('vídeo recompensado aumenta a cota do Free', () => {
    expect(freeCatchLimit()).toBe(FREE_MONTHLY_CATCH_LIMIT);
    expect(freeCatchLimit(2)).toBe(FREE_MONTHLY_CATCH_LIMIT + 2);
    expect(freeCatchLimit(-1)).toBe(FREE_MONTHLY_CATCH_LIMIT);
    expect(canRegisterCatch('free', FREE_MONTHLY_CATCH_LIMIT, 1)).toBe(true);
    expect(remainingCatches('free', 3, 2)).toBe(2);
  });

  it('remainingCatches: conta pro Free, infinito pro Pro', () => {
    expect(remainingCatches('free', 1)).toBe(FREE_MONTHLY_CATCH_LIMIT - 1);
    expect(remainingCatches('free', 5)).toBe(0);
    expect(remainingCatches('pro', 100)).toBe(Number.POSITIVE_INFINITY);
  });
});
