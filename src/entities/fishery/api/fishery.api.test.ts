import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AppError } from '@/shared/api';

import { fetchFisheryRanking } from './fishery.api';

const mocks = vi.hoisted(() => ({ rpc: vi.fn() }));

vi.mock('@/shared/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/api')>()),
  getSupabase: () => ({ rpc: (...args: unknown[]) => mocks.rpc(...args) }),
}));

const rpcRow = (position: number, caughtAt: string) => ({
  rank_position: position,
  catch_id: `c${position}`,
  user_id: `u${position}`,
  user_name: `Pescador ${position}`,
  user_country: 'BR',
  species_id: 'tilapia',
  size_cm: 60 - position,
  photo_url: `https://x/${position}.jpg`,
  caught_at: caughtAt,
});

const thisMonth = new Date().toISOString();

beforeEach(() => {
  mocks.rpc.mockReset();
});

describe('fetchFisheryRanking', () => {
  it('CA-2: pede o recorte ao servidor com p_period e mapeia as linhas', async () => {
    mocks.rpc.mockResolvedValue({ data: [rpcRow(1, thisMonth)], error: null });
    const rows = await fetchFisheryRanking('f1', { period: 'month' });
    expect(mocks.rpc).toHaveBeenCalledWith('get_fishery_ranking', {
      p_id: 'f1',
      p_limit: 10,
      p_period: 'month',
    });
    expect(rows).toEqual([
      {
        position: 1,
        catchId: 'c1',
        userId: 'u1',
        userName: 'Pescador 1',
        userCountry: 'BR',
        speciesId: 'tilapia',
        sizeCm: 59,
        photoUrl: 'https://x/1.jpg',
        caughtAt: thisMonth,
        userPlan: 'free',
      },
    ]);
  });

  it('CA-2: "sempre" (padrão) usa a chamada antiga, sem p_period', async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: null });
    expect(await fetchFisheryRanking('f1')).toEqual([]);
    expect(mocks.rpc).toHaveBeenCalledWith('get_fishery_ranking', { p_id: 'f1', p_limit: 10 });
  });

  it('CA-2: servidor sem p_period (PGRST202) → busca de sempre e recorta no aparelho', async () => {
    mocks.rpc
      .mockResolvedValueOnce({
        data: null,
        error: { code: 'PGRST202', message: 'Could not find the function' },
      })
      .mockResolvedValueOnce({
        data: [rpcRow(1, '2000-01-01T00:00:00Z'), rpcRow(2, thisMonth)],
        error: null,
      });
    const rows = await fetchFisheryRanking('f1', { period: 'month', limit: 5 });
    expect(mocks.rpc).toHaveBeenLastCalledWith('get_fishery_ranking', { p_id: 'f1', p_limit: 50 });
    expect(rows.map((r) => [r.catchId, r.position])).toEqual([['c2', 1]]);
  });

  it('outros erros sobem como AppError (sem tentar de novo)', async () => {
    mocks.rpc.mockResolvedValue({
      data: null,
      error: { code: '42501', message: 'not_authenticated' },
    });
    await expect(fetchFisheryRanking('f1', { period: 'year' })).rejects.toBeInstanceOf(AppError);
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
  });

  it('"sempre" com erro não entra no modo de compatibilidade', async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { code: 'PGRST202', message: 'x' } });
    await expect(fetchFisheryRanking('f1', { period: 'all' })).rejects.toBeInstanceOf(AppError);
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
  });
});

describe('fetchFisheryRanking — selo Pro (T-22)', () => {
  it('CA-1: mapeia user_plan das linhas do ranking do pesqueiro', async () => {
    mocks.rpc.mockResolvedValue({
      data: [
        { ...rpcRow(1, thisMonth), user_plan: 'pro' },
        { ...rpcRow(2, thisMonth), user_plan: 'free' },
        { ...rpcRow(3, thisMonth), user_plan: null },
      ],
      error: null,
    });
    const rows = await fetchFisheryRanking('f1', { period: 'month' });
    expect(rows.map((r) => [r.catchId, r.userPlan])).toEqual([
      ['c1', 'pro'],
      ['c2', 'free'],
      ['c3', 'free'],
    ]);
  });

  it('CA-1: sem a coluna user_plan (servidor antes da release) = Free, sem quebrar', async () => {
    mocks.rpc.mockResolvedValue({ data: [rpcRow(1, thisMonth)], error: null });
    const [row] = await fetchFisheryRanking('f1');
    expect(row).toMatchObject({ catchId: 'c1', userName: 'Pescador 1', userPlan: 'free' });
  });
});
