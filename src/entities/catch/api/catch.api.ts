import { AppError, getSupabase, toAppError } from '@/shared/api';

import { toAuthorPlan, type Catch, type CommunityCatch } from '../model/catch';

interface CatchRow {
  id: string;
  user_id: string;
  species_id: string;
  size_cm: number;
  weight_kg: number | null;
  caught_at: string;
  is_private: boolean;
  photo_url: string | null;
  bait: string | null;
  place: string | null;
  fishery_id: string | null;
}

const CATCH_COLUMNS =
  'id, user_id, species_id, size_cm, weight_kg, caught_at, is_private, photo_url, bait, place, fishery_id';

export function toCatch(row: CatchRow): Catch {
  return {
    id: row.id,
    userId: row.user_id,
    speciesId: row.species_id,
    sizeCm: Number(row.size_cm),
    weightKg: row.weight_kg === null ? undefined : Number(row.weight_kg),
    caughtAt: row.caught_at,
    isPrivate: row.is_private,
    photoUrl: row.photo_url,
    bait: row.bait ?? undefined,
    place: row.place ?? undefined,
    fisheryId: row.fishery_id ?? undefined,
  };
}

/** Capturas do usuário logado (RLS: só as próprias), mais recentes primeiro. */
export async function fetchMyCatches(): Promise<Catch[]> {
  const { data, error } = await getSupabase()
    .from('catches')
    .select(CATCH_COLUMNS)
    .order('caught_at', { ascending: false })
    .returns<CatchRow[]>();
  if (error) throw toAppError(error);
  return data.map(toCatch);
}

export interface NewCatch {
  speciesId: string;
  sizeCm: number;
  weightKg?: number;
  photoUrl?: string | null;
  isPrivate: boolean;
  bait?: string;
  place?: string;
  /** Pesqueiro onde pescou (entra no ranking do local; o servidor tira se for privada). */
  fisheryId?: string;
}

/**
 * Registra a captura. O banco valida (teto plausível, cota Free), carimba a data e
 * desbloqueia a espécie na Dex; erros voltam como AppError (size_exceeds_max...).
 */
export async function insertCatch(input: NewCatch): Promise<Catch> {
  const { data, error } = await getSupabase()
    .from('catches')
    .insert({
      species_id: input.speciesId,
      size_cm: input.sizeCm,
      weight_kg: input.weightKg ?? null,
      photo_url: input.photoUrl ?? null,
      is_private: input.isPrivate,
      bait: input.bait ?? null,
      place: input.place ?? null,
      fishery_id: input.fisheryId ?? null,
    })
    .select(CATCH_COLUMNS)
    .single<CatchRow>();
  if (error) throw toAppError(error);
  return toCatch(data);
}

interface FeedRow {
  catch_id: string;
  user_id: string;
  user_name: string;
  user_country: string | null;
  species_id: string;
  size_cm: number;
  weight_kg: number | null;
  photo_url: string | null;
  caught_at: string;
  is_private: boolean;
  place: string | null;
  bait: string | null;
  like_count: number;
  liked_by_me: boolean;
  /** Plano do autor (T-12, no fim). Ausente em servidor sem a migration = Free. */
  user_plan?: string | null;
}

export interface FeedItem extends CommunityCatch {
  liked: boolean;
}

/**
 * Feed da comunidade (Free e Pro, CHG-017). O servidor já esconde banidos, bloqueados, capturas
 * com 3+ denúncias e o lugar dos privados; devolve o plano do autor para o selo Pro (T-22).
 * `following` = só de quem você segue (e as suas); `authorId` = capturas de um pescador.
 */
export async function fetchFeed(
  opts: { before?: string; limit?: number; following?: boolean; authorId?: string } = {},
): Promise<FeedItem[]> {
  const { data, error } = await getSupabase().rpc('get_feed', {
    p_limit: opts.limit ?? 30,
    p_before: opts.before ?? null,
    p_following: opts.following ?? false,
    p_author: opts.authorId ?? null,
  });
  if (error) throw toAppError(error);
  return ((data ?? []) as FeedRow[]).map((r) => ({
    id: r.catch_id,
    userId: r.user_id,
    authorName: r.user_name,
    authorCountry: r.user_country ?? '',
    authorPlan: toAuthorPlan(r.user_plan),
    speciesId: r.species_id,
    sizeCm: Number(r.size_cm),
    weightKg: r.weight_kg === null ? undefined : Number(r.weight_kg),
    photoUrl: r.photo_url,
    caughtAt: r.caught_at,
    isPrivate: r.is_private,
    place: r.place ?? undefined,
    bait: r.bait ?? undefined,
    likes: Number(r.like_count),
    liked: r.liked_by_me,
  }));
}

/** Denuncia uma captura (foto imprópria, tamanho falso). Some do feed de quem denunciou. */
export async function reportCatch(catchId: string, reason: string): Promise<void> {
  const { error } = await getSupabase().from('reports').insert({ catch_id: catchId, reason });
  if (error && error.code !== '23505') throw toAppError(error);
}

/** Curtir/descurtir (idempotente). */
export async function setLike(catchId: string, liked: boolean): Promise<void> {
  const likes = getSupabase().from('likes');
  const { error } = liked
    ? await likes.upsert(
        { catch_id: catchId },
        { onConflict: 'user_id,catch_id', ignoreDuplicates: true },
      )
    : await likes.delete().eq('catch_id', catchId);
  if (error) throw toAppError(error);
}

/** Capas escolhidas na Coleção (CHG-009): espécie → captura. Sem linha = foto da espécie. */
export async function fetchDexCovers(): Promise<Record<string, string>> {
  const { data, error } = await getSupabase()
    .from('dex_unlocks')
    .select('species_id, cover_catch_id')
    .not('cover_catch_id', 'is', null)
    .returns<{ species_id: string; cover_catch_id: string }[]>();
  if (error) throw toAppError(error);
  return Object.fromEntries(data.map((r) => [r.species_id, r.cover_catch_id]));
}

/** Troca a capa da espécie (null = foto da espécie). O servidor só aceita captura própria com foto. */
export async function saveDexCover(speciesId: string, catchId: string | null): Promise<void> {
  const { error } = await getSupabase().rpc('set_dex_cover', {
    p_species_id: speciesId,
    p_catch_id: catchId,
  });
  if (error) throw toAppError(error);
}

/** O que o pescador pode mudar numa captura já registrada (CHG-010). Data e pesqueiro ficam. */
export interface CatchPatch {
  speciesId: string;
  sizeCm: number;
  weightKg?: number;
  photoUrl: string | null;
  isPrivate: boolean;
  bait?: string;
  place?: string;
}

/** Edita a própria captura. O banco repete as regras do registro (teto plausível etc.). */
export async function updateCatch(id: string, patch: CatchPatch): Promise<Catch> {
  const { data, error } = await getSupabase()
    .from('catches')
    .update({
      species_id: patch.speciesId,
      size_cm: patch.sizeCm,
      weight_kg: patch.weightKg ?? null,
      photo_url: patch.photoUrl,
      is_private: patch.isPrivate,
      bait: patch.bait ?? null,
      place: patch.place ?? null,
    })
    .eq('id', id)
    .select(CATCH_COLUMNS)
    .single<CatchRow>();
  if (error) throw toAppError(error);
  return toCatch(data);
}

/** Exclui a própria captura (curtidas e denúncias vão junto no banco). */
export async function deleteCatch(id: string): Promise<void> {
  const { error, count } = await getSupabase()
    .from('catches')
    .delete({ count: 'exact' })
    .eq('id', id);
  if (error) throw toAppError(error);
  if (count === 0) throw new AppError('unknown', 'captura não encontrada');
}
