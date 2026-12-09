import { describe, expect, it } from 'vitest';

import {
  TRACTION_GOALS,
  atFisheryPct,
  compareToGoal,
  countryRows,
  formatWeekStart,
  isEmptyTraction,
  tractionGoals,
  weeklySeries,
} from './goals';
import { parseTraction } from './traction';

// Mesmo formato de admin_traction (supabase/migrations/20261212120200_tracao.sql).
const traction = parseTraction({
  generated_at: '2026-12-09T12:00:00+00:00',
  since: '2026-12-01T03:00:00+00:00',
  weeks: 3,
  accounts: { total: 70, created_since: 60, with_catches: 58, with_2plus_catches: 52, banned: 2 },
  catches: { total: 200, at_fishery: 50, at_fishery_pct: 25.0 },
  catches_per_week: [
    { week_start: '2026-11-23', catches: 0, at_fishery: 0, new_accounts: 0, shares: 0 },
    { week_start: '2026-11-30', catches: 40, at_fishery: 10, new_accounts: 20, shares: 4 },
    { week_start: '2026-12-07', catches: 160, at_fishery: 40, new_accounts: 40, shares: 8 },
  ],
  shares: { total: 12, sharers: 5, catches: 11 },
  subscribers: { pro: 3 },
  fisheries: { approved: 10, partners_active: 1, owned_by_internal: 4 },
  by_country: [
    {
      country: 'BR',
      accounts: 40,
      with_2plus_catches: 30,
      catches: 120,
      at_fishery: 40,
      shares: 9,
    },
    { country: 'US', accounts: 10, with_2plus_catches: 7, catches: 30, at_fishery: 0, pro: 2 },
    { country: null, accounts: 5, with_2plus_catches: 3, catches: 0 },
  ],
});

describe('metas do D-22 (painel de tração)', () => {
  it('CA-1: as 4 metas são as do PRD-V1-02 §6 (10 pesqueiros, 50 pescadores 2+, 30 toques, 30%)', () => {
    expect(TRACTION_GOALS).toEqual({ fisheries: 10, fishers: 50, shares: 30, atFishery: 30 });
  });

  it('CA-1: compara cada número com a meta, lado a lado e na ordem da tela', () => {
    const goals = tractionGoals(traction);
    expect(goals.map((g) => [g.id, g.value, g.target, g.unit, g.met])).toEqual([
      ['fisheries', 10, 10, 'count', true],
      ['fishers', 52, 50, 'count', true],
      ['shares', 12, 30, 'count', false],
      ['atFishery', 25, 30, 'percent', false],
    ]);
  });

  it('CA-1: atingida quando o valor é igual ou maior que a meta; abaixo diz quanto falta', () => {
    expect(compareToGoal('fisheries', 10, 10, 'count')).toMatchObject({
      met: true,
      remaining: 0,
      progress: 100,
    });
    expect(compareToGoal('fishers', 80, 50, 'count')).toMatchObject({
      met: true,
      remaining: 0,
      progress: 100,
    });
    expect(compareToGoal('shares', 12, 30, 'count')).toMatchObject({
      met: false,
      remaining: 18,
      progress: 40,
    });
    expect(compareToGoal('fisheries', 0, 10, 'count')).toMatchObject({
      met: false,
      remaining: 10,
      progress: 0,
    });
  });

  it('CA-1: % em pesqueiro falta em pontos percentuais com 1 casa (sem lixo de ponto flutuante)', () => {
    const g = compareToGoal('atFishery', 25.3, 30, 'percent');
    expect(g.met).toBe(false);
    expect(g.remaining).toBe(4.7);
    expect(compareToGoal('atFishery', 30, 30, 'percent').met).toBe(true);
  });

  it('CA-1: sem capturas na janela o % não é medido e a meta conta como não atingida', () => {
    const empty = parseTraction({ catches: { total: 0, at_fishery: 0, at_fishery_pct: null } });
    const pct = tractionGoals(empty)[3];
    expect(pct).toMatchObject({
      id: 'atFishery',
      value: null,
      met: false,
      remaining: 30,
      progress: 0,
    });
  });

  it('CA-1: pesqueiros de conta interna contam na meta (não são descontados)', () => {
    expect(traction.fisheries.ownedByInternal).toBe(4);
    expect(tractionGoals(traction)[0]).toMatchObject({ value: 10, met: true });
  });

  it('meta zero ou valor negativo não quebram a barra', () => {
    expect(compareToGoal('shares', 3, 0, 'count').progress).toBe(100);
    expect(compareToGoal('shares', -2, 30, 'count').progress).toBe(0);
    expect(compareToGoal('shares', Number.NaN, 30, 'count').value).toBeNull();
  });
});

describe('recorte por país', () => {
  it('CA-1: sempre BR, AR, US e sem país, nessa ordem; país que faltar vem zerado', () => {
    const rows = countryRows(traction);
    expect(rows.map((r) => r.country)).toEqual(['BR', 'AR', 'US', null]);
    expect(rows[1]).toMatchObject({
      country: 'AR',
      accounts: 0,
      withTwoPlusCatches: 0,
      atFisheryPct: null,
    });
  });

  it('CA-1: % em pesqueiro por país (1 casa; null sem capturas)', () => {
    const [br, , us, none] = countryRows(traction);
    expect(br?.atFisheryPct).toBe(33.3);
    expect(us?.atFisheryPct).toBe(0);
    expect(none?.atFisheryPct).toBeNull();
    expect(atFisheryPct(3, 1)).toBe(33.3);
    expect(atFisheryPct(0, 0)).toBeNull();
  });
});

describe('série semanal', () => {
  it('barras proporcionais à maior semana, da mais antiga para a atual', () => {
    const s = weeklySeries(traction.catchesPerWeek, 'catches');
    expect(s.max).toBe(160);
    expect(s.empty).toBe(false);
    expect(s.bars.map((b) => [b.weekStart, b.value, b.ratio])).toEqual([
      ['2026-11-23', 0, 0],
      ['2026-11-30', 40, 0.25],
      ['2026-12-07', 160, 1],
    ]);
    expect(s.bars[2]).toMatchObject({ atFishery: 40, atFisheryRatio: 0.25 });
  });

  it('contas novas e toques não empilham "em pesqueiro"', () => {
    const s = weeklySeries(traction.catchesPerWeek, 'shares');
    expect(s.bars.map((b) => b.value)).toEqual([0, 4, 8]);
    expect(s.bars.every((b) => b.atFishery === 0 && b.atFisheryRatio === 0)).toBe(true);
    expect(weeklySeries(traction.catchesPerWeek, 'newAccounts').max).toBe(40);
  });

  it('rótulo curto da semana no formato do idioma', () => {
    expect(formatWeekStart('2026-12-07', 'pt')).toBe('07/12');
    expect(formatWeekStart('2026-12-07', 'es')).toBe('07/12');
    expect(formatWeekStart('2026-12-07', 'en')).toBe('12/07');
    expect(formatWeekStart('', 'pt')).toBe('');
  });

  it('semanas todas zeradas = série vazia, sem dividir por zero', () => {
    const s = weeklySeries(traction.catchesPerWeek.slice(0, 1), 'catches');
    expect(s).toMatchObject({ max: 0, empty: true });
    expect(s.bars[0]?.ratio).toBe(0);
    expect(weeklySeries([], 'catches').empty).toBe(true);
  });
});

describe('estado vazio', () => {
  it('vazio só quando não há pescador real, pesqueiro, captura nem toque', () => {
    expect(isEmptyTraction(parseTraction({}))).toBe(true);
    expect(isEmptyTraction(traction)).toBe(false);
    expect(isEmptyTraction(parseTraction({ fisheries: { approved: 1 } }))).toBe(false);
  });
});
