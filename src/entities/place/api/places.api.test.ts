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
      'places:AR': JSON.stringify({ v: 1, state: { places: [['Esquina', 'Corrientes']] } }),
    });
    const fetchImpl = ok(FILE);
    const index = await loadPlaces('AR', { fetchImpl, storage });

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

  it('sem rede ou com erro do site rejeita e deixa tentar de novo', async () => {
    const storage = memoryStorage();
    const down = vi.fn(async () => ({ ok: false, status: 503 }) as unknown as Response);
    await expect(loadPlaces('BR', { fetchImpl: down, storage })).rejects.toThrow('HTTP 503');

    const index = await loadPlaces('BR', { fetchImpl: ok(FILE), storage });
    expect(index.places).toHaveLength(2);
  });

  it('arquivo em formato inesperado não é guardado', async () => {
    const storage = memoryStorage();
    await expect(loadPlaces('BR', { fetchImpl: ok({ v: 9 }), storage })).rejects.toThrow('formato');
    expect(await storage.getItem('places:BR')).toBeNull();
  });
});
