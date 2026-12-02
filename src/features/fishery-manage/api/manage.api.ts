import type {
  Amenity,
  FisheryCountry,
  FisheryCurrency,
  FisheryKind,
  FisheryStatus,
} from '@/entities/fishery';
import { sessionStore } from '@/entities/user';
import { AppError, getSupabase, toAppError } from '@/shared/api';
import { createId } from '@/shared/lib';
import { imageContentType, imageExtension, storagePathFromPublicUrl, uploadPublicImage } from '@/shared/storage';

import type { FisheryWrite } from '../model/fishery-form';

const BUCKET = 'fishery-photos';

/** Pesqueiro do próprio dono (lido direto da tabela; RLS só devolve os seus). */
export interface MyFishery {
  id: string;
  name: string;
  kind: FisheryKind;
  country: FisheryCountry;
  city: string | null;
  state: string | null;
  address: string | null;
  lat: number;
  lng: number;
  whatsapp: string | null;
  instagram: string | null;
  camping: boolean;
  entryPrice: number | null;
  pricePerKg: number | null;
  campingPrice: number | null;
  currency: FisheryCurrency;
  amenities: Amenity[];
  openingHours: string | null;
  description: string | null;
  species: string[];
  photos: string[];
  status: FisheryStatus;
  partnerUntil: string | null;
  /** Parceiro ativo agora (calculado ao buscar). */
  isPartner: boolean;
  createdAt: string;
}

interface MyFisheryRow {
  id: string;
  name: string;
  kind: FisheryKind;
  country: FisheryCountry;
  city: string | null;
  state: string | null;
  address: string | null;
  lat: number;
  lng: number;
  whatsapp: string | null;
  instagram: string | null;
  camping: boolean;
  entry_price: number | string | null;
  price_per_kg: number | string | null;
  camping_price: number | string | null;
  currency: FisheryCurrency;
  amenities: Amenity[] | null;
  opening_hours: string | null;
  description: string | null;
  species: string[] | null;
  photos: string[] | null;
  status: FisheryStatus;
  partner_until: string | null;
  created_at: string;
}

const COLUMNS =
  'id, name, kind, country, city, state, address, lat, lng, whatsapp, instagram, camping, entry_price, ' +
  'price_per_kg, camping_price, currency, amenities, opening_hours, description, species, photos, status, ' +
  'partner_until, created_at';

const num = (v: number | string | null): number | null => (v === null ? null : Number(v));

function toMyFishery(r: MyFisheryRow): MyFishery {
  return {
    id: r.id,
    name: r.name,
    kind: r.kind,
    country: r.country,
    city: r.city,
    state: r.state,
    address: r.address,
    lat: Number(r.lat),
    lng: Number(r.lng),
    whatsapp: r.whatsapp,
    instagram: r.instagram,
    camping: r.camping,
    entryPrice: num(r.entry_price),
    pricePerKg: num(r.price_per_kg),
    campingPrice: num(r.camping_price),
    currency: r.currency,
    amenities: r.amenities ?? [],
    openingHours: r.opening_hours,
    description: r.description,
    species: r.species ?? [],
    photos: r.photos ?? [],
    status: r.status,
    partnerUntil: r.partner_until,
    isPartner: r.partner_until !== null && new Date(r.partner_until).getTime() > Date.now(),
    createdAt: r.created_at,
  };
}

function myId(): string {
  const uid = sessionStore.getState().profile?.id;
  if (!uid) throw new AppError('not_authenticated');
  return uid;
}

export async function fetchMyFisheries(): Promise<MyFishery[]> {
  const { data, error } = await getSupabase()
    .from('fisheries')
    .select(COLUMNS)
    .eq('owner_id', myId())
    .order('created_at', { ascending: true });
  if (error) throw toAppError(error);
  return ((data ?? []) as unknown as MyFisheryRow[]).map(toMyFishery);
}

export async function fetchMyFishery(id: string): Promise<MyFishery | null> {
  const { data, error } = await getSupabase().from('fisheries').select(COLUMNS).eq('id', id).maybeSingle();
  if (error) throw toAppError(error);
  return data ? toMyFishery(data as unknown as MyFisheryRow) : null;
}

/** Cria (id null) ou atualiza. Novo cadastro entra em análise; devolve o id. */
export async function saveFishery(id: string | null, value: FisheryWrite): Promise<string> {
  const table = getSupabase().from('fisheries');
  const { data, error } = id
    ? await table.update(value).eq('id', id).select('id').single()
    : await table.insert({ ...value, owner_id: myId() }).select('id').single();
  if (error) throw toAppError(error);
  return (data as { id: string }).id;
}

/** Envia uma foto para a pasta do dono e devolve a URL pública. */
export async function uploadFisheryPhoto(localUri: string): Promise<string> {
  const path = `${myId()}/${createId('f')}.${imageExtension(imageContentType(localUri))}`;
  return uploadPublicImage(BUCKET, path, localUri);
}

/** Apaga arquivos de foto do Storage (melhor esforço: o cadastro é o que importa). */
export async function removeFisheryPhotos(urls: readonly string[]): Promise<void> {
  const paths = urls.map((u) => storagePathFromPublicUrl(BUCKET, u)).filter((p): p is string => !!p);
  if (paths.length === 0) return;
  await getSupabase()
    .storage.from(BUCKET)
    .remove(paths)
    .catch(() => undefined);
}

export async function deleteFishery(fishery: Pick<MyFishery, 'id' | 'photos'>): Promise<void> {
  const { error } = await getSupabase().from('fisheries').delete().eq('id', fishery.id);
  if (error) throw toAppError(error);
  await removeFisheryPhotos(fishery.photos);
}

export interface FisheryStats {
  views: number;
  whatsapp: number;
  directions: number;
  /** Capturas marcadas no pesqueiro (30 dias). */
  catches: number;
}

/** Últimos 30 dias: pessoas que abriram a ficha e clicaram em WhatsApp/Como chegar. */
export async function fetchFisheryStats(id: string): Promise<FisheryStats> {
  const { data, error } = await getSupabase().rpc('my_fishery_stats', { p_id: id });
  if (error) throw toAppError(error);
  const row = ((data ?? []) as { views: number; whatsapp: number; directions: number; catches?: number }[])[0];
  return {
    views: Number(row?.views ?? 0),
    whatsapp: Number(row?.whatsapp ?? 0),
    directions: Number(row?.directions ?? 0),
    catches: Number(row?.catches ?? 0),
  };
}
