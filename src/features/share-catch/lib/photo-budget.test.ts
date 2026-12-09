import { describe, expect, it } from 'vitest';

import { photoAttemptMs } from './photo-budget';

describe('photoAttemptMs', () => {
  it('RNF-3: a primeira tentativa usa o que sobra do orçamento', () => {
    expect(photoAttemptMs(2400, 700, false)).toBe(2400);
    expect(photoAttemptMs(300, 700, false)).toBe(300);
  });

  it('RNF-3: nova tentativa só se ainda sobrar o mínimo (o gesto do toque não pode expirar)', () => {
    expect(photoAttemptMs(2000, 700, true)).toBe(2000);
    expect(photoAttemptMs(699, 700, true)).toBe(0);
  });

  it('RNF-3: orçamento estourado não tenta mais (card sai com a silhueta)', () => {
    expect(photoAttemptMs(0, 700, false)).toBe(0);
    expect(photoAttemptMs(-50, 700, true)).toBe(0);
  });
});
