import { describe, expect, it, vi } from 'vitest';

import type { ShareCard, ShareCatch } from './share-card';
import { shareCatch, type ShareCatchSteps } from './share-flow';

const PHOTO = 'https://x.supabase.co/storage/v1/object/public/catch-photos/u/p.jpg';

const entry: ShareCatch = {
  id: 'c1',
  speciesId: 'tilapia',
  sizeCm: 40,
  isPrivate: false,
  photoUrl: PHOTO,
  fisheryId: 'f1',
};

const base = (c: Partial<ShareCatch> = {}) => ({
  catch: { ...entry, ...c },
  speciesName: 'Tilápia',
  anglerName: 'Ana',
});

type Prep = { photo: string | null };

function steps(over: Partial<ShareCatchSteps<string, Prep>> = {}) {
  const s = {
    logShare: vi.fn(async () => true),
    loadMonthRank: vi.fn(async () => 2 as number | null),
    loadFisheryName: vi.fn(async () => 'Pesqueiro da Ana' as string | null),
    prepare: vi.fn(async (c: ShareCatch) => ({ photo: c.photoUrl ?? null }) as Prep | null),
    render: vi.fn(async (card: ShareCard, _prepared: Prep | null) => `file:///card-${card.catchId}.jpg`),
    deliver: vi.fn(async () => 'shared' as const),
    ...over,
  };
  return s;
}

/** Deixa as microtarefas (a contagem em segundo plano) rodarem. */
const flush = () => new Promise((r) => setTimeout(r, 0));

describe('shareCatch', () => {
  it('CA-5: cada toque chama log_catch_share com a captura', async () => {
    const s = steps();
    await shareCatch(base(), s);
    await shareCatch(base(), s);
    await flush();
    expect(s.logShare).toHaveBeenCalledTimes(2);
    expect(s.logShare).toHaveBeenCalledWith('c1');
  });

  it('CA-5: contagem que falha (rejeita) não impede compartilhar', async () => {
    const s = steps({ logShare: vi.fn(async () => Promise.reject(new Error('offline'))) });
    const result = await shareCatch(base(), s);
    await flush();
    expect(result.outcome).toBe('shared');
    expect(s.deliver).toHaveBeenCalledTimes(1);
  });

  it('CA-5: contagem que lança na hora ou devolve false (teto anti-abuso) também não impede', async () => {
    const throwing = steps({
      logShare: vi.fn(() => {
        throw new Error('boom');
      }),
    });
    await expect(shareCatch(base(), throwing)).resolves.toMatchObject({ outcome: 'shared' });
    const refused = steps({ logShare: vi.fn(async () => false) });
    await expect(shareCatch(base(), refused)).resolves.toMatchObject({ outcome: 'shared' });
  });

  it('CA-5: compartilhar não espera a contagem terminar', async () => {
    let finish: (v: boolean) => void = () => undefined;
    const s = steps({ logShare: vi.fn(() => new Promise<boolean>((r) => (finish = r))) });
    const result = await shareCatch(base(), s);
    expect(result.outcome).toBe('shared');
    finish(true);
  });

  it('CA-5: o toque conta mesmo se gerar a imagem falhar (o erro sobe para a tela)', async () => {
    const s = steps({ render: vi.fn(async () => Promise.reject(new Error('capture_failed'))) });
    await expect(shareCatch(base(), s)).rejects.toThrow('capture_failed');
    await flush();
    expect(s.logShare).toHaveBeenCalledWith('c1');
    expect(s.deliver).not.toHaveBeenCalled();
  });

  it('CA-2: o card gerado leva posição e pesqueiro quando a captura pode mostrá-los', async () => {
    const s = steps();
    const { card } = await shareCatch(base(), s);
    expect(card.monthRank).toBe(2);
    expect(card.fisheryName).toBe('Pesqueiro da Ana');
    expect(s.render).toHaveBeenCalledWith(card, { photo: PHOTO });
    expect(s.deliver).toHaveBeenCalledWith('file:///card-c1.jpg', card);
  });

  it('CA-3: local privado nem busca o pesqueiro nem a posição', async () => {
    const s = steps();
    const { card } = await shareCatch(base({ isPrivate: true }), s);
    expect(s.loadFisheryName).not.toHaveBeenCalled();
    expect(s.loadMonthRank).not.toHaveBeenCalled();
    expect(card.fisheryName).toBeNull();
    expect(card.monthRank).toBeNull();
  });

  it('CA-2: sem marcação não busca pesqueiro; sem foto não busca posição', async () => {
    const s = steps();
    await shareCatch(base({ fisheryId: undefined, photoUrl: null }), s);
    expect(s.loadFisheryName).not.toHaveBeenCalled();
    expect(s.loadMonthRank).not.toHaveBeenCalled();
  });

  it('busca extra que falha ou demora: o card sai sem ela e compartilha', async () => {
    const s = steps({
      loadMonthRank: vi.fn(async () => Promise.reject(new Error('offline'))),
      loadFisheryName: vi.fn(() => new Promise<string | null>(() => undefined)),
    });
    const { card, outcome } = await shareCatch(base(), s, { extraMs: 10, prepareMs: 10 });
    expect(outcome).toBe('shared');
    expect(card.monthRank).toBeNull();
    expect(card.fisheryName).toBeNull();
  });

  it('RNF-3: a foto começa a carregar no toque, junto com as buscas extras (não depois delas)', async () => {
    let releaseRank: (v: number | null) => void = () => undefined;
    let releaseFishery: (v: string | null) => void = () => undefined;
    const s = steps({
      loadMonthRank: vi.fn(() => new Promise<number | null>((r) => (releaseRank = r))),
      loadFisheryName: vi.fn(() => new Promise<string | null>((r) => (releaseFishery = r))),
    });
    const running = shareCatch(base(), s);
    await flush();
    // As buscas ainda não voltaram e o preparo da foto já começou.
    expect(s.prepare).toHaveBeenCalledWith(base().catch);
    expect(s.loadMonthRank).toHaveBeenCalled();
    expect(s.render).not.toHaveBeenCalled();
    releaseRank(1);
    releaseFishery('Pesqueiro da Ana');
    const { card } = await running;
    expect(card.monthRank).toBe(1);
    expect(s.render).toHaveBeenCalledWith(card, { photo: PHOTO });
  });

  it('RNF-3: preparo que falha ou estoura o prazo gera mesmo assim (silhueta: prepared = null)', async () => {
    const failing = steps({ prepare: vi.fn(async () => Promise.reject(new Error('offline'))) });
    await expect(shareCatch(base(), failing)).resolves.toMatchObject({ outcome: 'shared' });
    expect(failing.render).toHaveBeenCalledWith(expect.anything(), null);

    const hanging = steps({ prepare: vi.fn(() => new Promise<Prep | null>(() => undefined)) });
    const started = Date.now();
    await shareCatch(base(), hanging, { extraMs: 10, prepareMs: 20 });
    expect(Date.now() - started).toBeLessThan(1000);
    expect(hanging.render).toHaveBeenCalledWith(expect.anything(), null);
  });

  it('sem preparo nem buscadores extras, compartilha só com os dados da captura', async () => {
    const s = steps({ prepare: undefined, loadMonthRank: undefined, loadFisheryName: undefined });
    const { card } = await shareCatch(base(), s);
    expect(card.monthRank).toBeNull();
    expect(card.fisheryName).toBeNull();
    expect(s.render).toHaveBeenCalledWith(card, null);
  });

  it('sem buscadores extras, compartilha só com os dados da captura', async () => {
    const s = steps({ loadMonthRank: undefined, loadFisheryName: undefined });
    const { card } = await shareCatch(base(), s);
    expect(card.monthRank).toBeNull();
    expect(card.fisheryName).toBeNull();
  });

  it('devolve o resultado da entrega (cancelado, baixado, sem suporte)', async () => {
    for (const outcome of ['cancelled', 'downloaded', 'unavailable'] as const) {
      const s = steps({ deliver: vi.fn(async () => outcome) });
      await expect(shareCatch(base(), s)).resolves.toMatchObject({ outcome });
    }
  });
});
