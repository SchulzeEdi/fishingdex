import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fetchFeed } from './catch.api';

const mocks = vi.hoisted(() => ({ rpc: vi.fn() }));

vi.mock('@/shared/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/api')>()),
  getSupabase: () => ({ rpc: (...args: unknown[]) => mocks.rpc(...args) }),
}));

/** Linha de get_feed como os apps 11/16 já leem (sem user_plan) — `plan` acrescenta a coluna. */
const feedRow = (id: string, plan?: string | null) => ({
  catch_id: id,
  user_id: `u-${id}`,
  user_name: `Autor ${id}`,
  user_country: 'BR',
  species_id: 'tilapia',
  size_cm: 40,
  weight_kg: null,
  photo_url: `https://x/${id}.jpg`,
  caught_at: '2026-12-09T10:00:00Z',
  is_private: false,
  place: null,
  bait: null,
  like_count: 2,
  liked_by_me: false,
  ...(plan === undefined ? {} : { user_plan: plan }),
});

beforeEach(() => {
  mocks.rpc.mockReset();
});

describe('fetchFeed', () => {
  it('CA-1: mapeia user_plan do get_feed para o plano do autor (selo no card)', async () => {
    mocks.rpc.mockResolvedValue({
      data: [feedRow('a', 'pro'), feedRow('b', 'free'), feedRow('c', null)],
      error: null,
    });
    const items = await fetchFeed();
    expect(items.map((i) => [i.id, i.authorPlan])).toEqual([
      ['a', 'pro'],
      ['b', 'free'],
      ['c', 'free'],
    ]);
  });

  it('CA-1: servidor sem a coluna user_plan (antes da release) = Free, sem quebrar o resto', async () => {
    mocks.rpc.mockResolvedValue({ data: [feedRow('a')], error: null });
    const [item] = await fetchFeed({ authorId: 'u-a' });
    expect(item).toMatchObject({ id: 'a', authorName: 'Autor a', authorPlan: 'free', likes: 2 });
    expect(mocks.rpc).toHaveBeenCalledWith('get_feed', {
      p_limit: 30,
      p_before: null,
      p_following: false,
      p_author: 'u-a',
    });
  });
});
