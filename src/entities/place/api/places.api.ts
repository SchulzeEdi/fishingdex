import { SITE_URL } from '@/shared/config';
import { createPersistedStore, withTimeout, type KeyValueStorage } from '@/shared/lib';

import { parsePlaceFile, type Place, type PlaceCountry } from '../model/place';
import { buildPlaceIndex, type PlaceIndex } from '../model/search';

interface Deps {
  fetchImpl?: typeof fetch;
  storage?: KeyValueStorage;
}

const loading = new Map<PlaceCountry, Promise<PlaceIndex>>();

/**
 * Cidades do país, para o autocompletar do "Local" (CHG-019). Baixa uma vez do site
 * (fishingdex.app/places/BR.json) e guarda no aparelho; nas próximas vezes lê do aparelho.
 * Falha (sem rede) rejeita e deixa tentar de novo — o campo continua aceitando texto livre.
 */
export function loadPlaces(country: PlaceCountry, deps: Deps = {}): Promise<PlaceIndex> {
  const pending = loading.get(country);
  if (pending) return pending;
  const task = fetchOrRead(country, deps).catch((error: unknown) => {
    loading.delete(country);
    throw error;
  });
  loading.set(country, task);
  return task;
}

async function fetchOrRead(
  country: PlaceCountry,
  { fetchImpl = fetch, storage }: Deps,
): Promise<PlaceIndex> {
  const store = createPersistedStore<{ places: Place[] }>({
    key: `places:${country}`,
    version: 1,
    initial: { places: [] },
    storage,
  });
  await store.hydrate();
  const saved = store.getState().places;
  if (saved.length > 0) return buildPlaceIndex(saved);

  const res = await withTimeout(
    fetchImpl(`${SITE_URL}/places/${country}.json`),
    20_000,
    () => new Error('places: tempo esgotado'),
  );
  if (!res.ok) throw new Error(`places: HTTP ${res.status}`);
  const places = parsePlaceFile(await res.json());
  store.setState(() => ({ places }));
  return buildPlaceIndex(places);
}

/** Só para testes: esquece o que já foi carregado nesta sessão. */
export function resetPlacesCache(): void {
  loading.clear();
}
