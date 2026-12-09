import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fetchRanking } from './ranking.client';

const mocks = vi.hoisted(() => ({ rpc: vi.fn() }));

vi.mock('@/shared/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/api')>()),
  getSupabase: () => ({ rpc: (...args: unknown[]) => mocks.rpc(...args) }),
}));

/** Linha de get_ranking como os apps 11/16 já leem (sem user_plan) — `plan` acrescenta a coluna. */
const rankingRow = (position: number, plan?: string | null) => ({
  rank_position: position,
  catch_id: `c${position}`,
  user_id: `u${position}`,
  user_name: `Pescador ${position}`,
  user_country: 'AR',
  species_id: 'dourado',
  size_cm: 80 - position,
  photo_url: `https://x/${position}.jpg`,
  caught_at: '2026-12-01T10:00:00Z',
  ...(plan === undefined ? {} : { user_plan: plan }),
});

beforeEach(() => {
  mocks.rpc.mockReset();
});

describe('fetchRanking', () => {
  it('CA-1: mapeia user_plan do ranking geral para o selo nas linhas e no pódio', async () => {
    mocks.rpc.mockResolvedValue({
      data: [rankingRow(1, 'pro'), rankingRow(2, 'free'), rankingRow(3, null)],
      error: null,
    });
    const rows = await fetchRanking({ period: 'month', country: 'AR' }, 3);
    expect(rows.map((r) => [r.id, r.authorPlan])).toEqual([
      ['c1', 'pro'],
      ['c2', 'free'],
      ['c3', 'free'],
    ]);
    expect(mocks.rpc).toHaveBeenCalledWith('get_ranking', {
      p_period: 'month',
      p_country: 'AR',
      p_species: null,
      p_limit: 3,
    });
  });

  it('CA-1: sem a coluna user_plan (servidor antes da release) = Free, sem quebrar', async () => {
    mocks.rpc.mockResolvedValue({ data: [rankingRow(1)], error: null });
    const [row] = await fetchRanking({ period: 'all' });
    expect(row).toMatchObject({
      id: 'c1',
      position: 1,
      authorName: 'Pescador 1',
      authorPlan: 'free',
    });
  });
});
