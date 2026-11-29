import { describe, expect, it } from 'vitest';

import { showsAds, withAdSlots } from './ad-slots';

const list = Array.from({ length: 14 }, (_, i) => `c${i + 1}`);
const kinds = (out: ReturnType<typeof withAdSlots<string>>) => out.map((s) => (s.kind === 'ad' ? 'AD' : s.item));

describe('showsAds', () => {
  it('Free vê anúncio, Pro não', () => {
    expect(showsAds('free')).toBe(true);
    expect(showsAds('pro')).toBe(false);
  });
});

describe('withAdSlots', () => {
  it('primeiro anúncio depois de N itens e depois a cada M', () => {
    const out = withAdSlots(list, (s) => s, { every: 6, firstAt: 3, enabled: true });
    expect(kinds(out).indexOf('AD')).toBe(3);
    expect(out.filter((s) => s.kind === 'ad').map((s) => s.key)).toEqual(['ad-3', 'ad-9']);
  });

  it('não termina com anúncio nem anuncia em lista curta', () => {
    expect(kinds(withAdSlots(['a', 'b', 'c'], (s) => s, { every: 6, firstAt: 3, enabled: true }))).toEqual(['a', 'b', 'c']);
    expect(kinds(withAdSlots(['a', 'b'], (s) => s, { every: 6, firstAt: 3, enabled: true }))).toEqual(['a', 'b']);
  });

  it('desligado (Pro) não insere nada', () => {
    expect(withAdSlots(list, (s) => s, { every: 6, firstAt: 3, enabled: false })).toHaveLength(14);
  });
});
