import { describe, expect, it } from 'vitest';

import { showsAds, withAdSlots } from './ad-slots';

const list = Array.from({ length: 14 }, (_, i) => `c${i + 1}`);
const kinds = (out: ReturnType<typeof withAdSlots<string>>) => out.map((s) => (s.kind === 'ad' ? 'AD' : s.item));

describe('showsAds', () => {
  it('Free vê anúncio, Pro não', () => {
    expect(showsAds('free')).toBe(true);
    expect(showsAds('pro')).toBe(false);
  });

  // D-16 / T-17: sai a cota e o vídeo recompensado, mas os anúncios do Free ficam.
  it('CA-3: Free sem cota continua com anúncio nativo no feed (depois da 3ª e a cada 6)', () => {
    const feed = withAdSlots(list, (s) => s, { every: 6, firstAt: 3, enabled: showsAds('free') });
    expect(feed.filter((s) => s.kind === 'ad').map((s) => s.key)).toEqual(['ad-3', 'ad-9']);
  });

  it('CA-3: Free continua com anúncio nativo no ranking (depois do 5º e a cada 10)', () => {
    // O ranking intercala a partir do 4º colocado (pódio fora): firstAt 2 = depois do 5º.
    const rest = Array.from({ length: 20 }, (_, i) => `r${i + 4}`);
    const ranking = withAdSlots(rest, (s) => s, {
      every: 10,
      firstAt: 2,
      enabled: showsAds('free'),
    });
    expect(ranking.filter((s) => s.kind === 'ad').map((s) => s.key)).toEqual(['ad-2', 'ad-12']);
  });

  it('CA-3: banner da Dex e do Perfil segue só para o Free; o Pro continua sem nenhum anúncio', () => {
    expect(showsAds('free')).toBe(true);
    expect(showsAds('pro')).toBe(false);
    for (const opts of [
      { every: 6, firstAt: 3 },
      { every: 10, firstAt: 2 },
    ]) {
      const out = withAdSlots(list, (s) => s, { ...opts, enabled: showsAds('pro') });
      expect(out.some((s) => s.kind === 'ad')).toBe(false);
    }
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
