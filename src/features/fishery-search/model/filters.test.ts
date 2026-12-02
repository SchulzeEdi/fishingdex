import { describe, expect, it } from 'vitest';

import { DEFAULT_FILTERS, searchKey, toSearchParams } from './filters';

describe('toSearchParams', () => {
  it('com posição: raio manda, sem filtro de país', () => {
    const p = toSearchParams({ ...DEFAULT_FILTERS, radiusKm: 25 }, { lat: -27.2, lng: -49.6 }, 'BR');
    expect(p).toMatchObject({ p_lat: -27.2, p_lng: -49.6, p_radius_km: 25, p_country: null, p_kind: null });
  });

  it('sem posição: filtra pelo país do perfil', () => {
    const p = toSearchParams(DEFAULT_FILTERS, null, 'AR');
    expect(p).toMatchObject({ p_lat: null, p_lng: null, p_country: 'AR' });
  });

  it('tipo, camping, espécie e busca (mínimo de 2 letras)', () => {
    const p = toSearchParams(
      { kind: 'harvest', camping: true, speciesId: 'dourado', radiusKm: 50, query: '  ri ' },
      null,
      null,
    );
    expect(p).toMatchObject({ p_kind: 'harvest', p_camping: true, p_species: 'dourado', p_query: 'ri' });
    expect(toSearchParams({ ...DEFAULT_FILTERS, query: 'r' }, null, null).p_query).toBeNull();
    expect(toSearchParams(DEFAULT_FILTERS, null, null).p_camping).toBeNull();
  });
});

describe('searchKey', () => {
  it('posição arredondada (~1 km) não muda a chave', () => {
    const a = searchKey(DEFAULT_FILTERS, { lat: -27.2141, lng: -49.6431 }, 'BR');
    const b = searchKey(DEFAULT_FILTERS, { lat: -27.2139, lng: -49.6429 }, 'BR');
    expect(a).toBe(b);
  });

  it('muda com filtro e com país sem posição', () => {
    expect(searchKey(DEFAULT_FILTERS, null, 'BR')).not.toBe(searchKey(DEFAULT_FILTERS, null, 'AR'));
    expect(searchKey(DEFAULT_FILTERS, null, null)).toContain('country:all');
    expect(searchKey({ ...DEFAULT_FILTERS, query: 'x' }, null, 'BR')).toBe(searchKey(DEFAULT_FILTERS, null, 'BR'));
    expect(searchKey({ ...DEFAULT_FILTERS, query: 'Rio' }, null, 'BR')).toContain('rio');
  });
});
