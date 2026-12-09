import { describe, expect, it } from 'vitest';

import { isValidCoordinate, placeLabel, toCatchPoints, type CatchPointRow } from './catch-point';

const row = (patch: Partial<CatchPointRow> = {}): CatchPointRow => ({
  catch_id: 'c1',
  species_id: 'tilapia',
  bait: 'Minhoca',
  size_cm: 40,
  weight_kg: 1.5,
  photo_url: 'https://x/c1.jpg',
  caught_at: '2026-12-01T10:00:00Z',
  is_private: false,
  place: 'Represa',
  fishery_name: null,
  lat: -23.5,
  lng: -47.3,
  ...patch,
});

describe('toCatchPoints', () => {
  it('mapeia a linha da RPC para o ponto do mapa', () => {
    expect(toCatchPoints([row()])).toEqual([
      {
        id: 'c1',
        speciesId: 'tilapia',
        bait: 'Minhoca',
        sizeCm: 40,
        weightKg: 1.5,
        photoUrl: 'https://x/c1.jpg',
        caughtAt: '2026-12-01T10:00:00Z',
        isPrivate: false,
        place: 'Represa',
        fisheryName: null,
        lat: -23.5,
        lng: -47.3,
      },
    ]);
  });

  it('CA-3: a captura de local privado vira ponto (o mapa é só do dono)', () => {
    const [p] = toCatchPoints([row({ is_private: true, place: null })]);
    expect(p?.isPrivate).toBe(true);
    expect(p?.lat).toBe(-23.5);
  });

  it('números que chegam como texto e campos vazios', () => {
    const [p] = toCatchPoints([
      row({
        size_cm: '35.5',
        weight_kg: null,
        lat: '-27.5',
        lng: '-48.5',
        bait: '  ',
        place: '',
        fishery_name: ' Lagoa ',
      }),
    ]);
    expect(p).toMatchObject({
      sizeCm: 35.5,
      weightKg: null,
      lat: -27.5,
      lng: -48.5,
      bait: null,
      place: null,
      fisheryName: 'Lagoa',
    });
  });

  it('CA-3: coordenada inválida não vira pino (o mapa quebraria)', () => {
    const rows = [
      row({ catch_id: 'ok' }),
      row({ catch_id: 'lat', lat: 120 }),
      row({ catch_id: 'lng', lng: -181 }),
      row({ catch_id: 'nan', lat: 'x' }),
    ];
    expect(toCatchPoints(rows).map((p) => p.id)).toEqual(['ok']);
  });
});

describe('isValidCoordinate', () => {
  it('limites do globo', () => {
    expect(isValidCoordinate(90, 180)).toBe(true);
    expect(isValidCoordinate(-90, -180)).toBe(true);
    expect(isValidCoordinate(90.1, 0)).toBe(false);
    expect(isValidCoordinate(0, Number.POSITIVE_INFINITY)).toBe(false);
  });
});

describe('placeLabel', () => {
  it('pesqueiro marcado primeiro, depois o nome dado pelo pescador', () => {
    expect(placeLabel({ fisheryName: 'Lagoa', place: 'Represa' })).toBe('Lagoa');
    expect(placeLabel({ fisheryName: null, place: 'Represa' })).toBe('Represa');
    expect(placeLabel({ fisheryName: null, place: null })).toBeNull();
  });
});
