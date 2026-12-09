import { describe, expect, it } from 'vitest';

import type { CatchPoint } from './catch-point';
import {
  NO_FILTERS,
  baitKey,
  baitOptions,
  filterPoints,
  groupByPlace,
  groupsFitKey,
  hasActiveFilters,
  speciesOptions,
  toMarkers,
  toggleFilter,
} from './filters';

const point = (id: string, patch: Partial<CatchPoint> = {}): CatchPoint => ({
  id,
  speciesId: 'tilapia',
  bait: null,
  sizeCm: 30,
  weightKg: null,
  photoUrl: null,
  caughtAt: '2026-12-01T10:00:00Z',
  isPrivate: false,
  place: null,
  fisheryName: null,
  lat: -23.5,
  lng: -47.3,
  ...patch,
});

// Mais recentes primeiro, como a RPC devolve.
const POINTS: CatchPoint[] = [
  point('a', { speciesId: 'tucunare', bait: 'Zara', lat: -10, lng: -50 }),
  point('b', {
    speciesId: 'tilapia',
    bait: 'Minhoca',
    fisheryName: 'Lagoa dos Pontos',
    lat: -27.5,
    lng: -48.5,
  }),
  point('c', { speciesId: 'tilapia', bait: 'minhoca ', isPrivate: true, lat: -22.9, lng: -43.2 }),
  point('d', { speciesId: 'traira', bait: 'Camarão', lat: -27.5, lng: -48.5 }),
  point('e', { speciesId: 'tilapia', bait: null, lat: -25, lng: -49 }),
];

const ids = (points: CatchPoint[]) => points.map((p) => p.id);

describe('baitKey', () => {
  it('CA-3: isca é texto livre — caixa, acento e espaço não separam a mesma isca', () => {
    expect(baitKey('Minhoca')).toBe('minhoca');
    expect(baitKey('  MINHOCA ')).toBe('minhoca');
    expect(baitKey('Camarão')).toBe(baitKey('camarao'));
    expect(baitKey('Zara  spook')).toBe('zara spook');
  });

  it('sem isca não tem chave', () => {
    expect(baitKey(null)).toBeNull();
    expect(baitKey(undefined)).toBeNull();
    expect(baitKey('   ')).toBeNull();
  });
});

describe('filterPoints', () => {
  it('CA-3: sem filtro mostra todos os pontos, na mesma ordem', () => {
    expect(ids(filterPoints(POINTS, NO_FILTERS))).toEqual(['a', 'b', 'c', 'd', 'e']);
  });

  it('CA-3: filtra por espécie', () => {
    expect(ids(filterPoints(POINTS, { speciesId: 'tilapia', bait: null }))).toEqual([
      'b',
      'c',
      'e',
    ]);
    expect(ids(filterPoints(POINTS, { speciesId: 'dourado', bait: null }))).toEqual([]);
  });

  it('CA-3: filtra por isca (grafias diferentes da mesma isca entram juntas)', () => {
    expect(ids(filterPoints(POINTS, { speciesId: null, bait: 'minhoca' }))).toEqual(['b', 'c']);
    expect(ids(filterPoints(POINTS, { speciesId: null, bait: baitKey('camarao') }))).toEqual(['d']);
  });

  it('CA-3: espécie e isca juntas', () => {
    expect(ids(filterPoints(POINTS, { speciesId: 'tilapia', bait: 'minhoca' }))).toEqual([
      'b',
      'c',
    ]);
    expect(ids(filterPoints(POINTS, { speciesId: 'traira', bait: 'minhoca' }))).toEqual([]);
  });

  it('CA-3: o ponto de local privado continua no mapa do dono', () => {
    expect(
      filterPoints(POINTS, { speciesId: 'tilapia', bait: 'minhoca' }).some((p) => p.isPrivate),
    ).toBe(true);
  });
});

describe('toggleFilter / hasActiveFilters', () => {
  it('CA-3: tocar escolhe; tocar de novo (ou em "todas") limpa', () => {
    const species = toggleFilter(NO_FILTERS, 'speciesId', 'tilapia');
    expect(species).toEqual({ speciesId: 'tilapia', bait: null });
    expect(hasActiveFilters(species)).toBe(true);
    expect(toggleFilter(species, 'speciesId', 'tilapia')).toEqual(NO_FILTERS);
    expect(toggleFilter(species, 'speciesId', 'traira').speciesId).toBe('traira');
    const both = toggleFilter(species, 'bait', 'minhoca');
    expect(both).toEqual({ speciesId: 'tilapia', bait: 'minhoca' });
    expect(toggleFilter(both, 'bait', null)).toEqual(species);
    expect(hasActiveFilters(NO_FILTERS)).toBe(false);
  });
});

describe('speciesOptions / baitOptions', () => {
  it('CA-3: espécies presentes, da mais pescada para a menos', () => {
    expect(speciesOptions(POINTS)).toEqual([
      { value: 'tilapia', label: 'tilapia', count: 3 },
      { value: 'traira', label: 'traira', count: 1 },
      { value: 'tucunare', label: 'tucunare', count: 1 },
    ]);
  });

  it('CA-3: iscas agrupadas pela chave, com a grafia mais usada', () => {
    expect(baitOptions(POINTS)).toEqual([
      { value: 'minhoca', label: 'Minhoca', count: 2 },
      { value: 'camarao', label: 'Camarão', count: 1 },
      { value: 'zara', label: 'Zara', count: 1 },
    ]);
  });

  it('a grafia que mais aparece vence; no empate, a da captura mais recente', () => {
    const many = [
      point('1', { bait: 'minhoca' }),
      point('2', { bait: 'Minhoca' }),
      point('3', { bait: 'Minhoca' }),
    ];
    expect(baitOptions(many)[0]).toEqual({ value: 'minhoca', label: 'Minhoca', count: 3 });
    expect(
      baitOptions([point('1', { bait: 'zara' }), point('2', { bait: 'Zara' })])[0]?.label,
    ).toBe('zara');
  });

  it('sem pontos, sem opções', () => {
    expect(speciesOptions([])).toEqual([]);
    expect(baitOptions([point('x')])).toEqual([]);
  });
});

describe('groupByPlace / toMarkers', () => {
  it('CA-3: capturas no mesmo lugar viram um pino só, com o nome do pesqueiro', () => {
    const groups = groupByPlace(POINTS);
    expect(groups.map((g) => g.id)).toEqual([
      '-10.00000,-50.00000',
      '-27.50000,-48.50000',
      '-22.90000,-43.20000',
      '-25.00000,-49.00000',
    ]);
    const lagoa = groups[1];
    expect(lagoa?.label).toBe('Lagoa dos Pontos');
    expect(lagoa && ids(lagoa.points)).toEqual(['b', 'd']);
  });

  it('o nome do grupo vem do primeiro ponto que tiver um', () => {
    const [group] = groupByPlace([
      point('1'),
      point('2', { place: 'Represa' }),
      point('3', { place: 'Outro' }),
    ]);
    expect(group?.label).toBe('Represa');
    expect(groupByPlace([point('1')])[0]?.label).toBeNull();
  });

  it('CA-3: o filtro muda os pinos e o enquadramento do mapa', () => {
    const all = groupByPlace(POINTS);
    const tilapia = groupByPlace(filterPoints(POINTS, { speciesId: 'tilapia', bait: null }));
    expect(tilapia).toHaveLength(3);
    expect(groupsFitKey(tilapia)).not.toBe(groupsFitKey(all));
    expect(groupsFitKey([])).toBe('');
  });

  it('pinos com id, posição e título para leitor de tela', () => {
    const markers = toMarkers(groupByPlace(POINTS), (g) => `${g.label ?? '?'}: ${g.points.length}`);
    expect(markers[1]).toEqual({
      id: '-27.50000,-48.50000',
      lat: -27.5,
      lng: -48.5,
      title: 'Lagoa dos Pontos: 2',
    });
    expect(markers[0]?.title).toBe('?: 1');
  });
});
