import { SITE_URL } from '@/shared/config';
import { createPersistedStore, withTimeout, type KeyValueStorage } from '@/shared/lib';

import { parsePlaceFile, type Place, type PlaceCountry } from '../model/place';
import { buildPlaceIndex, type PlaceIndex } from '../model/search';

interface Deps {
  fetchImpl?: typeof fetch;
  storage?: KeyValueStorage;
  now?: () => number;
}

const DAY = 24 * 60 * 60 * 1000;
/** Depois disso tenta baixar de novo (a lista do site pode ter sido atualizada). */
const REFRESH_AFTER = 30 * DAY;
/** Sem rede: não tenta de novo a cada tecla. */
const RETRY_AFTER = 30_000;

const loading = new Map<PlaceCountry, Promise<PlaceIndex>>();
const lastFailure = new Map<PlaceCountry, number>();

/**
 * Cidades do país, para o autocompletar do "Local" (CHG-019). Baixa do site
 * (fishingdex.app/places/BR.json) e guarda no aparelho; lê do aparelho nas próximas vezes e baixa de
 * novo a cada 30 dias (se falhar, segue com a lista salva). Sem lista e sem rede, rejeita — o campo
 * continua aceitando texto livre — e só tenta de novo depois de 30 s.
 */
export function loadPlaces(country: PlaceCountry, deps: Deps = {}): Promise<PlaceIndex> {
  const pending = loading.get(country);
  if (pending) return pending;
  const now = deps.now ?? Date.now;
  const failedAt = lastFailure.get(country);
  if (failedAt !== undefined && now() - failedAt < RETRY_AFTER) {
    return Promise.reject(new Error('places: sem rede, tente mais tarde'));
  }
  const task = fetchOrRead(country, { ...deps, now }).catch((error: unknown) => {
    loading.delete(country);
    lastFailure.set(country, now());
    throw error;
  });
  loading.set(country, task);
  return task;
}

async function fetchOrRead(
  country: PlaceCountry,
  { fetchImpl = fetch, storage, now }: Deps & { now: () => number },
): Promise<PlaceIndex> {
  const store = createPersistedStore<{ places: Place[]; savedAt: number }>({
    key: `places:${country}`,
    version: 2,
    initial: { places: [], savedAt: 0 },
    storage,
  });
  await store.hydrate();
  const saved = store.getState();
  if (saved.places.length > 0 && now() - saved.savedAt < REFRESH_AFTER)
    return buildPlaceIndex(saved.places);

  try {
    // O tempo limite cobre a resposta e o download do arquivo inteiro.
    const places = await withTimeout(
      (async () => {
        const res = await fetchImpl(`${SITE_URL}/places/${country}.json`);
        if (!res.ok) throw new Error(`places: HTTP ${res.status}`);
        return parsePlaceFile(await res.json());
      })(),
      30_000,
      () => new Error('places: tempo esgotado'),
    );
    store.setState(() => ({ places, savedAt: now() }));
    return buildPlaceIndex(places);
  } catch (error) {
    if (saved.places.length > 0) return buildPlaceIndex(saved.places);
    throw error;
  }
}

/** Só para testes: esquece o que já foi carregado e as falhas desta sessão. */
export function resetPlacesCache(): void {
  loading.clear();
  lastFailure.clear();
}
