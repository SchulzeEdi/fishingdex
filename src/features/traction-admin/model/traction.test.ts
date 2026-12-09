import { describe, expect, it } from 'vitest';

import { parseTraction } from './traction';

// Formato devolvido por admin_traction (supabase/migrations/20261212120200_tracao.sql).
const payload = {
  generated_at: '2026-12-09T12:00:00+00:00',
  since: '2026-12-01T00:00:00+00:00',
  weeks: 2,
  accounts: { total: 5, created_since: 4, with_catches: 4, with_2plus_catches: 3, banned: 1 },
  catches: { total: 8, at_fishery: 2, at_fishery_pct: 25.0 },
  catches_per_week: [
    { week_start: '2026-11-30', catches: 2, at_fishery: 0, new_accounts: 1, shares: 0 },
    { week_start: '2026-12-07', catches: 6, at_fishery: 2, new_accounts: 4, shares: 3 },
  ],
  shares: { total: 3, sharers: 2, catches: 3 },
  subscribers: { pro: 1 },
  fisheries: { approved: 4, partners_active: 1, owned_by_internal: 1 },
  by_country: [
    {
      country: 'BR',
      accounts: 2,
      with_2plus_catches: 1,
      catches: 3,
      at_fishery: 1,
      shares: 3,
      pro: 0,
      fisheries_approved: 2,
      partners_active: 0,
    },
    { country: 'AR', accounts: 1, with_2plus_catches: 1, catches: 3, at_fishery: 1 },
    { country: 'US', accounts: 1, pro: 1, fisheries_approved: 1 },
    { country: null, accounts: 1, with_2plus_catches: 1, catches: 2 },
  ],
};

describe('parseTraction', () => {
  it('CA-3: converte o JSON de admin_traction no modelo do painel', () => {
    const t = parseTraction(payload);
    expect(t.generatedAt).toBe('2026-12-09T12:00:00+00:00');
    expect(t.since).toBe('2026-12-01T00:00:00+00:00');
    expect(t.weeks).toBe(2);
    expect(t.accounts).toEqual({
      total: 5,
      createdSince: 4,
      withCatches: 4,
      withTwoPlusCatches: 3,
      banned: 1,
    });
    expect(t.catches).toEqual({ total: 8, atFishery: 2, atFisheryPct: 25 });
    expect(t.catchesPerWeek).toEqual([
      { weekStart: '2026-11-30', catches: 2, atFishery: 0, newAccounts: 1, shares: 0 },
      { weekStart: '2026-12-07', catches: 6, atFishery: 2, newAccounts: 4, shares: 3 },
    ]);
    expect(t.shares).toEqual({ total: 3, sharers: 2, catches: 3 });
    expect(t.subscribers).toEqual({ pro: 1 });
    expect(t.fisheries).toEqual({ approved: 4, partnersActive: 1, ownedByInternal: 1 });
    expect(t.byCountry[0]).toEqual({
      country: 'BR',
      accounts: 2,
      withTwoPlusCatches: 1,
      catches: 3,
      atFishery: 1,
      shares: 3,
      pro: 0,
      fisheriesApproved: 2,
      partnersActive: 0,
    });
  });

  it('CA-3: recorte por país mantém a ordem e o "sem país" como null', () => {
    const t = parseTraction(payload);
    expect(t.byCountry.map((c) => c.country)).toEqual(['BR', 'AR', 'US', null]);
    expect(t.byCountry[2]).toMatchObject({ accounts: 1, pro: 1, catches: 0, fisheriesApproved: 1 });
  });

  it('% sem capturas na janela fica null; números em texto viram número', () => {
    const t = parseTraction({
      ...payload,
      since: null,
      catches: { total: '0', at_fishery: '0', at_fishery_pct: null },
    });
    expect(t.since).toBeNull();
    expect(t.catches).toEqual({ total: 0, atFishery: 0, atFisheryPct: null });
    expect(parseTraction({ catches: { at_fishery_pct: '33.3' } }).catches.atFisheryPct).toBe(33.3);
    expect(parseTraction({ catches: { at_fishery_pct: 'x' } }).catches.atFisheryPct).toBeNull();
  });

  it('resposta vazia ou inválida não quebra: zeros, listas vazias e país desconhecido = null', () => {
    for (const raw of [null, undefined, 'oops', [], {}]) {
      const t = parseTraction(raw);
      expect(t.accounts.total).toBe(0);
      expect(t.catches.atFisheryPct).toBeNull();
      expect(t.catchesPerWeek).toEqual([]);
      expect(t.byCountry).toEqual([]);
      expect(t.generatedAt).toBe('');
    }
    const t = parseTraction({
      weeks: 'abc',
      accounts: { total: Number.NaN },
      catches_per_week: [null],
      by_country: [{ country: 'CL', accounts: '2' }],
    });
    expect(t.weeks).toBe(0);
    expect(t.accounts.total).toBe(0);
    expect(t.catchesPerWeek).toEqual([
      { weekStart: '', catches: 0, atFishery: 0, newAccounts: 0, shares: 0 },
    ]);
    expect(t.byCountry[0]).toMatchObject({ country: null, accounts: 2 });
  });
});
