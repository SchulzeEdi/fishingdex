import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fetchFeed, insertCatch, toCatch, updateCatch } from './catch.api';

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn() }));

vi.mock('@/shared/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/api')>()),
  getSupabase: () => ({
    rpc: (...args: unknown[]) => mocks.rpc(...args),
    from: (...args: unknown[]) => mocks.from(...args),
  }),
}));

/** Linha de `catches` como o banco devolve para o dono (RLS: só as próprias). */
const catchRow = (extra: Record<string, unknown> = {}) => ({
  id: 'c1',
  user_id: 'u1',
  species_id: 'tilapia',
  size_cm: 40,
  weight_kg: null,
  caught_at: '2026-12-09T10:00:00Z',
  is_private: false,
  photo_url: null,
  bait: null,
  place: null,
  fishery_id: null,
  ...extra,
});

/** Encadeamento do PostgREST (from → insert/update → eq → select → single) que guarda o payload. */
function mockTable(row: Record<string, unknown>) {
  const sent: { insert?: Record<string, unknown>; update?: Record<string, unknown> } = {};
  const chain = {
    insert: (values: Record<string, unknown>) => ((sent.insert = values), chain),
    update: (values: Record<string, unknown>) => ((sent.update = values), chain),
    eq: () => chain,
    select: () => chain,
    single: () => Promise.resolve({ data: row, error: null }),
  };
  mocks.from.mockReturnValue(chain);
  return sent;
}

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
  mocks.from.mockReset();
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

describe('T-28 — ponto e equipamento da captura (só do dono)', () => {
  it('CA-1: lê o ponto (lat/lng, inclusive como texto do numeric) e CA-2: vara, molinete e linha', () => {
    const entry = toCatch(
      catchRow({ lat: '-23.5', lng: -46.6, rod: ' Vara 1,80 m ', reel: 'Molinete', line: '' }),
    );
    expect(entry).toMatchObject({ lat: -23.5, lng: -46.6, rod: 'Vara 1,80 m', reel: 'Molinete' });
    expect(entry).not.toHaveProperty('line');
  });

  it('CA-1: sem ponto, ponto pela metade ou fora do globo = captura sem ponto', () => {
    for (const extra of [
      {},
      { lat: null, lng: null },
      { lat: -23.5, lng: null },
      { lat: 91, lng: 0 },
    ]) {
      const entry = toCatch(catchRow(extra));
      expect(entry).not.toHaveProperty('lat');
      expect(entry).not.toHaveProperty('lng');
    }
  });

  it('CA-1/CA-2: o registro manda lat/lng e vara/molinete/linha (vazios como null)', async () => {
    const sent = mockTable(catchRow({ lat: -23.5, lng: -46.6, rod: 'Vara' }));
    const created = await insertCatch({
      speciesId: 'tilapia',
      sizeCm: 40,
      isPrivate: true,
      lat: -23.5,
      lng: -46.6,
      rod: 'Vara',
    });
    expect(sent.insert).toMatchObject({
      is_private: true,
      lat: -23.5,
      lng: -46.6,
      rod: 'Vara',
      reel: null,
      line: null,
    });
    expect(created).toMatchObject({ lat: -23.5, lng: -46.6, rod: 'Vara' });
    expect(mocks.from).toHaveBeenCalledWith('catches');
  });

  it('CA-3: a edição só manda as colunas de ponto/equipamento que mudaram (null apaga)', async () => {
    const base = { speciesId: 'tilapia', sizeCm: 40, photoUrl: null, isPrivate: false };

    let sent = mockTable(catchRow());
    await updateCatch('c1', base);
    expect(sent.update).toMatchObject({ species_id: 'tilapia', size_cm: 40 });
    for (const column of ['lat', 'lng', 'rod', 'reel', 'line']) {
      expect(sent.update).not.toHaveProperty(column);
    }

    sent = mockTable(catchRow());
    await updateCatch('c1', { ...base, extras: { lat: null, lng: null, reel: 'Carretilha' } });
    expect(sent.update).toMatchObject({ lat: null, lng: null, reel: 'Carretilha' });
    expect(sent.update).not.toHaveProperty('rod');
    expect(sent.update).not.toHaveProperty('line');
  });
});
