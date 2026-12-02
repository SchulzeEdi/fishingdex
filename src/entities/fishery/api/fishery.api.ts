import { getSupabase, toAppError } from '@/shared/api';

import type {
  Amenity,
  FisheryCountry,
  FisheryCurrency,
  FisheryDetail,
  FisheryKind,
  FisheryStatus,
  FisherySummary,
} from '../model/fishery';

/** Linha de search_fisheries (snake_case do Postgres; numeric chega como string ou número). */
export interface FisherySummaryRow {
  id: string;
  name: string;
  kind: FisheryKind;
  city: string | null;
  state: string | null;
  country: FisheryCountry;
  lat: number;
  lng: number;
  distance_km: number | null;
  camping: boolean;
  is_partner: boolean;
  cover_photo: string | null;
  entry_price: number | string | null;
  price_per_kg: number | string | null;
  currency: FisheryCurrency;
  species: string[] | null;
}

interface FisheryDetailRow {
  id: string;
  name: string;
  kind: FisheryKind;
  city: string | null;
  state: string | null;
  country: FisheryCountry;
  lat: number;
  lng: number;
  camping: boolean;
  whatsapp: string | null;
  is_partner: boolean;
  partner_until: string | null;
  status: FisheryStatus;
  is_mine: boolean;
  address: string | null;
  instagram: string | null;
  description: string | null;
  opening_hours: string | null;
  amenities: Amenity[] | null;
  photos: string[] | null;
  species: string[] | null;
  entry_price: number | string | null;
  price_per_kg: number | string | null;
  camping_price: number | string | null;
  currency: FisheryCurrency;
}

const num = (v: number | string | null): number | null => (v === null ? null : Number(v));

export function toFisherySummary(r: FisherySummaryRow): FisherySummary {
  return {
    id: r.id,
    name: r.name,
    kind: r.kind,
    city: r.city,
    state: r.state,
    country: r.country,
    lat: Number(r.lat),
    lng: Number(r.lng),
    distanceKm: r.distance_km === null ? null : Number(r.distance_km),
    camping: r.camping,
    isPartner: r.is_partner,
    coverPhoto: r.cover_photo,
    entryPrice: num(r.entry_price),
    pricePerKg: num(r.price_per_kg),
    currency: r.currency,
    species: r.species ?? [],
  };
}

function toFisheryDetail(r: FisheryDetailRow): FisheryDetail {
  return {
    id: r.id,
    name: r.name,
    kind: r.kind,
    city: r.city,
    state: r.state,
    country: r.country,
    lat: Number(r.lat),
    lng: Number(r.lng),
    camping: r.camping,
    whatsapp: r.whatsapp,
    isPartner: r.is_partner,
    partnerUntil: r.partner_until,
    status: r.status,
    isMine: r.is_mine,
    address: r.address,
    instagram: r.instagram,
    description: r.description,
    openingHours: r.opening_hours,
    amenities: r.amenities ?? [],
    photos: r.photos ?? [],
    species: r.species ?? [],
    entryPrice: num(r.entry_price),
    pricePerKg: num(r.price_per_kg),
    campingPrice: num(r.camping_price),
    currency: r.currency,
  };
}

/** Ficha pública (aprovado; o dono vê o seu em análise). null = não existe ou não pode ver. */
export async function fetchFishery(id: string): Promise<FisheryDetail | null> {
  const { data, error } = await getSupabase().rpc('get_fishery', { p_id: id });
  if (error) throw toAppError(error);
  const row = ((data ?? []) as FisheryDetailRow[])[0];
  return row ? toFisheryDetail(row) : null;
}

export type FisheryEvent = 'view' | 'whatsapp' | 'directions';

/** Conta visita/clique para os números do dono. Melhor esforço: nunca atrapalha o pescador. */
export function trackFisheryEvent(id: string, kind: FisheryEvent): void {
  getSupabase()
    .rpc('track_fishery_event', { p_id: id, p_kind: kind })
    .then(
      () => undefined,
      () => undefined,
    );
}
