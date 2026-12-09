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
import { rankWithinPeriod, type FisheryRankingPeriod } from '../model/ranking-period';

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

export interface FisheryRankingRow {
  position: number;
  catchId: string;
  userId: string;
  userName: string;
  userCountry: string | null;
  speciesId: string;
  sizeCm: number;
  photoUrl: string | null;
  caughtAt: string;
  /** Plano do pescador, para o selo Pro (T-22). */
  userPlan: 'free' | 'pro';
}

interface RankingRpcRow {
  rank_position: number;
  catch_id: string;
  user_id: string;
  user_name: string;
  user_country: string | null;
  species_id: string;
  size_cm: number;
  photo_url: string | null;
  caught_at: string;
  /** Plano do autor (T-12, no fim). Ausente em servidor sem a migration = Free. */
  user_plan?: string | null;
}

const toRankingRow = (r: RankingRpcRow): FisheryRankingRow => ({
  position: Number(r.rank_position),
  catchId: r.catch_id,
  userId: r.user_id,
  userName: r.user_name,
  userCountry: r.user_country,
  speciesId: r.species_id,
  sizeCm: Number(r.size_cm),
  photoUrl: r.photo_url,
  caughtAt: r.caught_at,
  // Só 'pro' vira selo; coluna ausente ou outro valor = Free (sem selo, sem quebrar).
  userPlan: r.user_plan === 'pro' ? 'pro' : 'free',
});

/** PostgREST sem função para esses parâmetros: o servidor ainda não tem `p_period` (T-18). */
const FUNCTION_NOT_FOUND = 'PGRST202';
/** Máximo que o servidor devolve; usado para recortar no aparelho no modo de compatibilidade. */
const SERVER_MAX_ROWS = 50;

/**
 * Maiores peixes marcados no pesqueiro aprovado (D-17: todo aprovado, qualquer usuário logado),
 * no recorte pedido (padrão 'all' = sempre, como os apps antigos). Exige login.
 * Se o servidor ainda não tiver o parâmetro de período, busca "de sempre" e recorta aqui.
 */
export async function fetchFisheryRanking(
  id: string,
  opts: { period?: FisheryRankingPeriod; limit?: number } = {},
): Promise<FisheryRankingRow[]> {
  const period = opts.period ?? 'all';
  const limit = opts.limit ?? 10;
  const sb = getSupabase();
  // "Sempre" vai sem p_period: é a chamada de antes, que qualquer versão do servidor entende.
  const args = period === 'all' ? { p_id: id, p_limit: limit } : { p_id: id, p_limit: limit, p_period: period };
  const { data, error } = await sb.rpc('get_fishery_ranking', args);
  if (!error) return ((data ?? []) as RankingRpcRow[]).map(toRankingRow);
  if (period === 'all' || error.code !== FUNCTION_NOT_FOUND) throw toAppError(error);

  const old = await sb.rpc('get_fishery_ranking', { p_id: id, p_limit: SERVER_MAX_ROWS });
  if (old.error) throw toAppError(old.error);
  return rankWithinPeriod(((old.data ?? []) as RankingRpcRow[]).map(toRankingRow), period, limit);
}

/** Denuncia o pesqueiro (informação falsa, golpe, conteúdo impróprio). Repetir não dá erro. */
export async function reportFishery(id: string, reason: string): Promise<void> {
  const { error } = await getSupabase().from('fishery_reports').insert({ fishery_id: id, reason });
  if (error && error.code !== '23505') throw toAppError(error);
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
