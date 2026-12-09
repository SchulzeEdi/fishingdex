import { describe, expect, it } from 'vitest';

import type { Catch } from '@/entities/catch';
import { translate } from '@/shared/i18n';

import {
  MONTH_RANK_TOP,
  SHARE_BRAND,
  SHARE_SITE,
  buildShareCard,
  fisheryVisible,
  rankEligible,
  rankPositionOf,
  shareCardLines,
  shareFileName,
  type ShareCatch,
} from './share-card';

const PHOTO = 'https://x.supabase.co/storage/v1/object/public/catch-photos/u/p.jpg';

// Captura completa (com o local digitado): o card recebe a captura inteira e tem de ignorar `place`.
const publicCatch: Catch = {
  id: 'c1',
  userId: 'u1',
  caughtAt: '2026-12-09T10:00:00Z',
  speciesId: 'tucunare-azul',
  sizeCm: 62.5,
  weightKg: 3.4,
  isPrivate: false,
  photoUrl: PHOTO,
  place: 'Rio Araguaia, GO',
  fisheryId: 'f1',
};

const base = (c: Partial<Catch> = {}) => ({
  catch: { ...publicCatch, ...c } as ShareCatch,
  speciesName: 'Tucunaré-azul',
  anglerName: 'Ederson',
});

describe('buildShareCard', () => {
  it('CA-2: tem foto, espécie, tamanho/peso, nome do pescador, marca e fishingdex.app', () => {
    const card = buildShareCard(base());
    expect(card).toMatchObject({
      catchId: 'c1',
      photoUrl: PHOTO,
      speciesName: 'Tucunaré-azul',
      sizeCm: 62.5,
      weightKg: 3.4,
      anglerName: 'Ederson',
      brand: 'fishingdex',
      site: 'fishingdex.app',
    });
    expect(SHARE_BRAND).toBe('fishingdex');
    expect(SHARE_SITE).toBe('fishingdex.app');
  });

  it('CA-2: pesqueiro só se a captura estiver marcada e o local não for privado', () => {
    expect(buildShareCard(base(), { fisheryName: 'Pesqueiro do Jorge' }).fisheryName).toBe(
      'Pesqueiro do Jorge',
    );
    // Sem marcação: o nome que vier é ignorado.
    expect(
      buildShareCard(base({ fisheryId: undefined }), { fisheryName: 'Pesqueiro do Jorge' })
        .fisheryName,
    ).toBeNull();
    // Marcada, mas o nome não chegou (sem rede / pesqueiro fora do ar): sem pesqueiro.
    expect(buildShareCard(base(), { fisheryName: '  ' }).fisheryName).toBeNull();
    expect(buildShareCard(base(), {}).fisheryName).toBeNull();
  });

  it('CA-2: o local digitado nunca entra no card, nem em captura pública sem pesqueiro', () => {
    const t = (k: Parameters<typeof translate>[1], p?: Record<string, string | number>) =>
      translate('pt', k, p);
    for (const card of [
      buildShareCard(base(), { fisheryName: 'Pesqueiro do Jorge' }),
      buildShareCard(base({ fisheryId: undefined })),
    ]) {
      expect(JSON.stringify(card)).not.toContain('Araguaia');
      expect(JSON.stringify(shareCardLines(card, 'pt', t))).not.toContain('Araguaia');
    }
    // A linha de local do card é só o pesqueiro marcado.
    const noFishery = buildShareCard(base({ fisheryId: undefined }));
    expect(shareCardLines(noFishery, 'pt', t).location).toBeNull();
  });

  it('CA-2: posição no ranking do mês só se estiver no top 10', () => {
    expect(buildShareCard(base(), { monthRank: 1 }).monthRank).toBe(1);
    expect(buildShareCard(base(), { monthRank: MONTH_RANK_TOP }).monthRank).toBe(10);
    expect(buildShareCard(base(), { monthRank: 11 }).monthRank).toBeNull();
    expect(buildShareCard(base(), { monthRank: 0 }).monthRank).toBeNull();
    expect(buildShareCard(base(), { monthRank: 2.5 }).monthRank).toBeNull();
    expect(buildShareCard(base(), { monthRank: null }).monthRank).toBeNull();
    expect(buildShareCard(base()).monthRank).toBeNull();
  });

  it('CA-2: sem foto não há posição (o ranking exige foto) e o card usa a silhueta', () => {
    const card = buildShareCard(base({ photoUrl: null }), { monthRank: 3 });
    expect(card.photoUrl).toBeNull();
    expect(card.monthRank).toBeNull();
  });

  it('CA-3: captura com local privado nunca mostra local nem pesqueiro', () => {
    const card = buildShareCard(base({ isPrivate: true }), {
      fisheryName: 'Pesqueiro do Jorge',
      monthRank: 2,
    });
    expect(card.fisheryName).toBeNull();
    expect(JSON.stringify(card)).not.toContain('Araguaia');
    // Captura privada não entra no ranking: posição também não aparece.
    expect(card.monthRank).toBeNull();
    // O resto do card continua.
    expect(card.speciesName).toBe('Tucunaré-azul');
    expect(card.anglerName).toBe('Ederson');
    expect(card.photoUrl).toBe(PHOTO);
  });

  it('CA-3: local privado não vaza em nenhum texto do card', () => {
    const card = buildShareCard(base({ isPrivate: true }), { fisheryName: 'Pesqueiro do Jorge' });
    const lines = shareCardLines(card, 'pt', (k, p) => translate('pt', k, p));
    const all = JSON.stringify(lines);
    expect(lines.location).toBeNull();
    expect(all).not.toContain('Araguaia');
    expect(all).not.toContain('Jorge');
  });

  it('T-28 CA-4: o ponto da captura (lat/lng) e o equipamento nunca entram no card', () => {
    // A tela passa a captura inteira do dono, agora com ponto e equipamento (pública e privada).
    for (const isPrivate of [false, true]) {
      const entry = {
        ...publicCatch,
        isPrivate,
        lat: -23.987654,
        lng: -46.123456,
        rod: 'Vara 1,80 m',
        reel: 'Molinete 2500',
        line: 'Multifilamento 0,23 mm',
      } satisfies Catch;
      const card = buildShareCard(
        { catch: entry, speciesName: 'Tucunaré-azul', anglerName: 'Ederson' },
        { fisheryName: 'Pesqueiro do Jorge', monthRank: 2 },
      );
      const lines = shareCardLines(card, 'pt', (k, p) => translate('pt', k, p));
      const all = JSON.stringify(card) + JSON.stringify(lines);
      const leaks = ['23.98', '46.12', '23,98', '46,12', 'Vara', 'Molinete', 'Multifilamento'];
      for (const leak of leaks) expect(all).not.toContain(leak);
      expect(card).not.toHaveProperty('lat');
      expect(card).not.toHaveProperty('lng');
    }
  });

  it('peso ausente ou inválido some; nome vazio do pescador vira null; espécie sem nome usa o id', () => {
    const card = buildShareCard({
      catch: { ...publicCatch, weightKg: 0 } as ShareCatch,
      speciesName: ' ',
      anglerName: '   ',
    });
    expect(card.weightKg).toBeNull();
    expect(card.anglerName).toBeNull();
    expect(card.speciesName).toBe('tucunare-azul');
    expect(
      buildShareCard({ catch: { ...publicCatch, weightKg: undefined } as ShareCatch, speciesName: 'x' })
        .weightKg,
    ).toBeNull();
  });
});

describe('regras de busca', () => {
  it('rankEligible: pública e com foto', () => {
    expect(rankEligible({ isPrivate: false, photoUrl: PHOTO })).toBe(true);
    expect(rankEligible({ isPrivate: true, photoUrl: PHOTO })).toBe(false);
    expect(rankEligible({ isPrivate: false, photoUrl: null })).toBe(false);
  });

  it('fisheryVisible: marcada e com local público', () => {
    expect(fisheryVisible({ isPrivate: false, fisheryId: 'f1' })).toBe(true);
    expect(fisheryVisible({ isPrivate: true, fisheryId: 'f1' })).toBe(false);
    expect(fisheryVisible({ isPrivate: false })).toBe(false);
  });
});

describe('rankPositionOf', () => {
  const rows = [
    { catchId: 'a', position: 1 },
    { catchId: 'c1', position: 4 },
    { catchId: 'z', position: 11 },
    { catchId: 'bad', position: 0 },
  ];

  it('acha a posição da captura no top 10', () => {
    expect(rankPositionOf(rows, 'c1')).toBe(4);
    expect(rankPositionOf(rows, 'a')).toBe(1);
  });

  it('fora da lista, além do top 10 ou posição inválida dá null', () => {
    expect(rankPositionOf(rows, 'nope')).toBeNull();
    expect(rankPositionOf(rows, 'z')).toBeNull();
    expect(rankPositionOf(rows, 'bad')).toBeNull();
    expect(rankPositionOf([], 'c1')).toBeNull();
  });
});

describe('shareCardLines', () => {
  it('formata nos 3 idiomas (vírgula em pt/es, ponto em en) e escreve a posição', () => {
    const card = buildShareCard(base(), { monthRank: 3, fisheryName: 'Pesqueiro do Jorge' });
    const pt = shareCardLines(card, 'pt', (k, p) => translate('pt', k, p));
    expect(pt).toEqual({
      species: 'Tucunaré-azul',
      size: '62,5 cm',
      weight: '3,4 kg',
      angler: 'Ederson',
      location: 'Pesqueiro do Jorge',
      rank: '3º no ranking do mês',
      brand: 'fishingdex',
      site: 'fishingdex.app',
    });
    const en = shareCardLines(card, 'en', (k, p) => translate('en', k, p));
    expect(en.size).toBe('62.5 cm');
    expect(en.rank).toBe("#3 in this month's ranking");
    const es = shareCardLines(card, 'es', (k, p) => translate('es', k, p));
    expect(es.rank).toBe('3º en el ranking del mes');
  });

  it('sem peso, sem posição e sem local: linhas nulas', () => {
    const card = buildShareCard(base({ weightKg: undefined, fisheryId: undefined }));
    const lines = shareCardLines(card, 'pt', (k, p) => translate('pt', k, p));
    expect(lines.weight).toBeNull();
    expect(lines.rank).toBeNull();
    expect(lines.location).toBeNull();
  });
});

describe('shareFileName', () => {
  it('usa o começo do id, sem caracteres estranhos', () => {
    expect(shareFileName({ catchId: '1b2c3d4e-5f60-7182-93a4-b5c6d7e8f901' })).toBe(
      'fishingdex-1b2c3d4e.jpg',
    );
    expect(shareFileName({ catchId: '---' })).toBe('fishingdex-card.jpg');
  });
});
