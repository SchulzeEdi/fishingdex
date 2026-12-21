import { afterEach, describe, expect, it, vi } from 'vitest';

import { memoryStorage } from '@/shared/lib';

import { loadPlaces, resetPlacesCache } from './places.api';

const FILE = {
  v: 1,
  places: [
    ['Lábrea', 'AM'],
    ['Manaus', 'AM'],
  ],
};
const NOW = Date.UTC(2026, 11, 21);
const DAY = 24 * 60 * 60 * 1000;
const ok = (body: unknown) =>
  vi.fn(async () => ({ ok: true, status: 200, json: async () => body }) as unknown as Response);

afterEach(() => resetPlacesCache());

describe('loadPlaces', () => {
  it('baixa a lista do país no site e guarda no aparelho', async () => {
    const storage = memoryStorage();
    const fetchImpl = ok(FILE);
    const index = await loadPlaces('BR', { fetchImpl, storage });

    expect(fetchImpl).toHaveBeenCalledWith('https://fishingdex.app/places/BR.json');
    expect(index.places).toEqual(FILE.places);
    expect(JSON.parse((await storage.getItem('places:BR'))!).state.places).toEqual(FILE.places);
  });

  it('com a lista no aparelho, não baixa de novo', async () => {
    const storage = memoryStorage({
      'places:AR': JSON.stringify({
        v: 2,
        state: { places: [['Esquina', 'Corrientes']], savedAt: NOW - DAY },
      }),
    });
    const fetchImpl = ok(FILE);
    const index = await loadPlaces('AR', { fetchImpl, storage, now: () => NOW });

    expect(fetchImpl).not.toHaveBeenCalled();
    expect(index.names).toEqual(['esquina']);
  });

  it('na mesma sessão, pedidos repetidos usam o mesmo carregamento', async () => {
    const fetchImpl = ok(FILE);
    const deps = { fetchImpl, storage: memoryStorage() };
    const [a, b] = await Promise.all([loadPlaces('US', deps), loadPlaces('US', deps)]);
    expect(a).toBe(b);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('sem rede rejeita, não tenta de novo antes de 30 s e depois tenta', async () => {
    const storage = memoryStorage();
    const down = vi.fn(async () => ({ ok: false, status: 503 }) as unknown as Response);
    await expect(loadPlaces('BR', { fetchImpl: down, storage, now: () => NOW })).rejects.toThrow(
      'HTTP 503',
    );

    const up = ok(FILE);
    await expect(
      loadPlaces('BR', { fetchImpl: up, storage, now: () => NOW + 10_000 }),
    ).rejects.toThrow('mais tarde');
    expect(up).not.toHaveBeenCalled();

    const index = await loadPlaces('BR', { fetchImpl: up, storage, now: () => NOW + 31_000 });
    expect(index.places).toHaveLength(2);
  });

  it('lista com mais de 30 dias: usa a salva na hora e atualiza em segundo plano', async () => {
    const old = JSON.stringify({
      v: 2,
      state: { places: [['Antiga', 'XX']], savedAt: NOW - 40 * DAY },
    });
    const storage = memoryStorage({ 'places:BR': old });
    const fetchImpl = ok(FILE);
    const index = await loadPlaces('BR', { fetchImpl, storage, now: () => NOW });
    expect(index.places).toEqual([['Antiga', 'XX']]);
    await vi.waitFor(async () => {
      expect(JSON.parse((await storage.getItem('places:BR'))!).state.places).toEqual(FILE.places);
    });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('lista vencida e sem rede: segue com a salva, sem erro', async () => {
    const old = JSON.stringify({
      v: 2,
      state: { places: [['Antiga', 'XX']], savedAt: NOW - 40 * DAY },
    });
    const down = vi.fn(async () => {
      throw new Error('offline');
    });
    const index = await loadPlaces('BR', {
      fetchImpl: down,
      storage: memoryStorage({ 'places:BR': old }),
      now: () => NOW,
    });
    expect(index.places).toEqual([['Antiga', 'XX']]);
  });

  it('arquivo em formato inesperado não é guardado', async () => {
    const storage = memoryStorage();
    await expect(loadPlaces('BR', { fetchImpl: ok({ v: 9 }), storage })).rejects.toThrow('formato');
    expect(await storage.getItem('places:BR')).toBeNull();
  });
});
