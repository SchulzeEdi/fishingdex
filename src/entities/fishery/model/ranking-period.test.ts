import { describe, expect, it } from 'vitest';

import { fisheryPeriodStart, rankWithinPeriod } from './ranking-period';

const now = new Date(Date.UTC(2026, 11, 9, 15)); // 2026-12-09 15:00 UTC

const row = (position: number, caughtAt: string) => ({
  position,
  catchId: `c${position}`,
  caughtAt,
});

describe('fisheryPeriodStart', () => {
  it('CA-2: mês = dia 1º do mês corrente (UTC), como o servidor', () => {
    expect(fisheryPeriodStart('month', now)?.toISOString()).toBe('2026-12-01T00:00:00.000Z');
  });

  it('CA-2: ano = 1º de janeiro (UTC)', () => {
    expect(fisheryPeriodStart('year', now)?.toISOString()).toBe('2026-01-01T00:00:00.000Z');
  });

  it('CA-2: sempre = sem corte', () => {
    expect(fisheryPeriodStart('all', now)).toBeNull();
  });
});

describe('rankWithinPeriod (servidor ainda sem o parâmetro de período)', () => {
  const rows = [
    row(1, '2025-12-31T23:00:00Z'), // recorde de sempre, ano passado
    row(2, '2026-03-10T10:00:00Z'), // deste ano
    row(3, '2026-12-05T08:00:00Z'), // deste mês
    row(4, '2026-12-01T00:00:00Z'), // começo exato do mês
  ];

  it('CA-2: mês recorta e renumera a partir de 1', () => {
    expect(rankWithinPeriod(rows, 'month', 10, now)).toEqual([
      { ...rows[2], position: 1 },
      { ...rows[3], position: 2 },
    ]);
  });

  it('CA-2: ano deixa de fora só o que é do ano passado', () => {
    expect(rankWithinPeriod(rows, 'year', 10, now).map((r) => [r.catchId, r.position])).toEqual([
      ['c2', 1],
      ['c3', 2],
      ['c4', 3],
    ]);
  });

  it('CA-2: sempre mantém tudo, na ordem das posições do servidor', () => {
    const shuffled = [rows[3]!, rows[0]!, rows[2]!, rows[1]!];
    expect(rankWithinPeriod(shuffled, 'all', 10, now).map((r) => r.catchId)).toEqual([
      'c1',
      'c2',
      'c3',
      'c4',
    ]);
  });

  it('CA-2: respeita o limite (mínimo 1) e não altera a lista recebida', () => {
    expect(rankWithinPeriod(rows, 'year', 2, now).map((r) => r.catchId)).toEqual(['c2', 'c3']);
    expect(rankWithinPeriod(rows, 'year', 0, now).map((r) => r.catchId)).toEqual(['c2']);
    expect(rows.map((r) => r.position)).toEqual([1, 2, 3, 4]);
  });
});
