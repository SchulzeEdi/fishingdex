import { describe, expect, it } from 'vitest';

import { formatPlace, parsePlaceFile, type Place } from './place';
import { buildPlaceIndex, normalizePlace, placeSuggestions, searchPlaces } from './search';

const PLACES: Place[] = [
  ['Lábrea', 'AM'],
  ['Labrador', 'XX'],
  ['Santa Rita do Pardo', 'MS'],
  ['Rita', 'PB'],
  ['Pires do Rio', 'GO'],
  ['Corumbá', 'MS'],
  ['Corumbá de Goiás', 'GO'],
  ["Alta Floresta D'Oeste", 'RO'],
  ['São Paulo', 'SP'],
  ['São Paulo das Missões', 'RS'],
  ['Paso de la Patria', 'Corrientes'],
];
const INDEX = buildPlaceIndex(PLACES);
const names = (q: string, limit?: number) => searchPlaces(INDEX, q, limit).map(formatPlace);

describe('normalizePlace', () => {
  it('tira acento, caixa e pontuação', () => {
    expect(normalizePlace('  Lábrea ')).toBe('labrea');
    expect(normalizePlace("Alta Floresta D'Oeste")).toBe('alta floresta d oeste');
    expect(normalizePlace('Winston-Salem')).toBe('winston salem');
  });
});

describe('searchPlaces', () => {
  it('acha sem acento e mostra cidade e estado', () => {
    expect(names('labrea')).toEqual(['Lábrea, AM']);
    expect(names('LÁBR')).toEqual(['Lábrea, AM', 'Labrador, XX']);
  });

  it('quem começa com o texto vem antes de quem só contém', () => {
    expect(names('rita')).toEqual(['Rita, PB', 'Santa Rita do Pardo, MS']);
    expect(names('rio')).toEqual(['Pires do Rio, GO']);
  });

  it('empate: o nome mais curto primeiro', () => {
    expect(names('corumba')).toEqual(['Corumbá, MS', 'Corumbá de Goiás, GO']);
    expect(names('sao paulo')).toEqual(['São Paulo, SP', 'São Paulo das Missões, RS']);
  });

  it('depois da vírgula filtra o estado', () => {
    expect(names('corumba, go')).toEqual(['Corumbá de Goiás, GO']);
    expect(names('paso, corr')).toEqual(['Paso de la Patria, Corrientes']);
  });

  it('acha pelo nome com apóstrofo escrito de qualquer jeito', () => {
    expect(names("d'oeste")).toEqual(["Alta Floresta D'Oeste, RO"]);
    expect(names('d oeste')).toEqual(["Alta Floresta D'Oeste, RO"]);
  });

  it('menos de 2 letras ou nada parecido não sugere', () => {
    expect(names('l')).toEqual([]);
    expect(names('  ')).toEqual([]);
    expect(names('rio araguaia')).toEqual([]);
  });

  it('respeita o limite', () => {
    expect(names('a', 5)).toEqual([]);
    expect(names('la', 1)).toEqual(['Lábrea, AM']);
  });
});

describe('searchPlaces com muitos acertos', () => {
  it('guarda só os melhores, na ordem certa, sem ordenar tudo', () => {
    const many: Place[] = Array.from(
      { length: 2000 },
      (_, i) => [`Vila ${String(i).padStart(4, '0')} Anapolis`, 'XX'] as const,
    );
    const index = buildPlaceIndex([...many, ['Ana', 'GO'], ['Anápolis', 'GO'], ['Santana', 'AP']]);
    expect(searchPlaces(index, 'ana', 3).map(formatPlace)).toEqual([
      'Ana, GO',
      'Anápolis, GO',
      'Vila 0000 Anapolis, XX',
    ]);
    expect(searchPlaces(index, 'ana', 0)).toEqual([]);
  });
});

describe('placeSuggestions', () => {
  it('esconde a lista quando a única sugestão já é o texto escolhido', () => {
    expect(placeSuggestions(INDEX, 'Lábrea, AM')).toEqual([]);
    expect(placeSuggestions(INDEX, 'labrea').map(formatPlace)).toEqual(['Lábrea, AM']);
  });

  it('mostra no máximo 4 por padrão', () => {
    const index = buildPlaceIndex(
      Array.from({ length: 10 }, (_, i) => [`Rio ${i}`, 'XX'] as const),
    );
    expect(placeSuggestions(index, 'rio')).toHaveLength(4);
  });
});

describe('parsePlaceFile', () => {
  it('aceita o formato do site e descarta linhas quebradas', () => {
    expect(parsePlaceFile({ v: 1, places: [['Lábrea', 'AM'], ['', 'X'], ['Só um'], 3] })).toEqual([
      ['Lábrea', 'AM'],
    ]);
  });

  it('recusa versão ou formato inesperado', () => {
    expect(() => parsePlaceFile({ v: 2, places: [] })).toThrow();
    expect(() => parsePlaceFile({ v: 1 })).toThrow();
    expect(() => parsePlaceFile(null)).toThrow();
  });
});
