import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { censusName } from './gen-places.mjs';

type File = { v: number; country: string; places: [string, string][] };
const read = (c: string) => JSON.parse(readFileSync(`public/places/${c}.json`, 'utf8')) as File;
const has = (f: File, name: string, admin: string) =>
  f.places.some(([n, a]) => n === name && a === admin);

describe('public/places — listas do autocompletar do Local (CHG-019)', () => {
  it.each([
    [
      'BR',
      5500,
      [
        ['Lábrea', 'AM'],
        ['Corumbá', 'MS'],
        ['São Paulo', 'SP'],
      ],
    ],
    [
      'AR',
      3500,
      [
        ['Paso de la Patria', 'Corrientes'],
        ['Ushuaia', 'Tierra del Fuego'],
        ['Esquina', 'Corrientes'],
      ],
    ],
    [
      'US',
      30000,
      [
        ['Orlando', 'FL'],
        ['Winston-Salem', 'NC'],
        ['Okeechobee', 'FL'],
      ],
    ],
  ] as const)('%s: formato v1, tamanho esperado e cidades conhecidas', (country, min, known) => {
    const file = read(country);
    expect(file.v).toBe(1);
    expect(file.country).toBe(country);
    expect(file.places.length).toBeGreaterThan(min);
    for (const [n, a] of known) expect(has(file, n, a)).toBe(true);
  });

  it.each(['BR', 'AR', 'US'])(
    '%s: sem repetidos, sem vazios e sem vírgula (ela separa cidade e estado)',
    (country) => {
      const { places } = read(country);
      const keys = places.map(([n, a]) => `${n.toLowerCase()}|${a.toLowerCase()}`);
      expect(new Set(keys).size).toBe(keys.length);
      for (const [n, a] of places) {
        expect(n.trim()).toBe(n);
        expect(n.length).toBeGreaterThan(0);
        expect(a.length).toBeGreaterThan(0);
        expect(a).not.toContain(',');
      }
    },
  );

  it('US: nenhum nome ficou com o tipo do Census no fim', () => {
    const left = read('US').places.filter(([n]) => / (city|town|village|CDP|borough)$/.test(n));
    expect(left).toEqual([]);
  });
});

describe('censusName', () => {
  it('tira o tipo do lugar do fim do nome', () => {
    expect(censusName('Orlando city')).toBe('Orlando');
    expect(censusName('Abanda CDP')).toBe('Abanda');
    expect(censusName('Lake Butler town')).toBe('Lake Butler');
    expect(censusName('Nashville-Davidson metropolitan government (balance)')).toBe(
      'Nashville-Davidson',
    );
    expect(censusName('Juneau city and borough')).toBe('Juneau');
  });
});
