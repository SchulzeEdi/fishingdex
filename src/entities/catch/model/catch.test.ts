import { describe, expect, it } from 'vitest';

import { toAuthorPlan } from './catch';

describe('toAuthorPlan', () => {
  it('CA-1: user_plan "pro" vira selo Pro', () => {
    expect(toAuthorPlan('pro')).toBe('pro');
  });

  it('CA-1: "free" e qualquer outro valor = Free', () => {
    expect(toAuthorPlan('free')).toBe('free');
    expect(toAuthorPlan('PRO')).toBe('free');
    expect(toAuthorPlan(1)).toBe('free');
  });

  it('CA-1: coluna ausente ou nula (servidor sem a migration) = Free, sem quebrar', () => {
    expect(toAuthorPlan(undefined)).toBe('free');
    expect(toAuthorPlan(null)).toBe('free');
  });
});
