/** Filtro de tipo na busca: "both" no pesqueiro atende os dois. */
export type KindFilter = 'all' | 'sport' | 'harvest';

export const RADIUS_OPTIONS = [10, 25, 50, 100, 200] as const;
export type RadiusKm = (typeof RADIUS_OPTIONS)[number];

export interface FisheryFilters {
  kind: KindFilter;
  camping: boolean;
  speciesId: string | null;
  radiusKm: RadiusKm;
  query: string;
}

export const DEFAULT_FILTERS: FisheryFilters = {
  kind: 'all',
  camping: false,
  speciesId: null,
  radiusKm: 50,
  query: '',
};

export interface SearchOrigin {
  lat: number;
  lng: number;
}

/** Parâmetros da RPC search_fisheries. Com posição, o raio manda; sem posição, o país do perfil. */
export function toSearchParams(filters: FisheryFilters, origin: SearchOrigin | null, country: string | null, limit = 50) {
  const query = filters.query.trim();
  return {
    p_lat: origin?.lat ?? null,
    p_lng: origin?.lng ?? null,
    p_radius_km: filters.radiusKm,
    p_kind: filters.kind === 'all' ? null : filters.kind,
    p_camping: filters.camping ? true : null,
    p_species: filters.speciesId,
    p_query: query.length >= 2 ? query : null,
    p_country: origin ? null : country,
    p_limit: limit,
  };
}

/** Chave da consulta (useAsync): posição arredondada (~1 km) para não recarregar à toa. */
export function searchKey(filters: FisheryFilters, origin: SearchOrigin | null, country: string | null): string {
  const pos = origin ? `${origin.lat.toFixed(2)},${origin.lng.toFixed(2)}` : `country:${country ?? 'all'}`;
  const query = filters.query.trim().toLowerCase();
  return [pos, filters.kind, filters.camping, filters.speciesId ?? '', filters.radiusKm, query.length >= 2 ? query : ''].join('|');
}
