import { AppError, getSupabase, toAppError } from '@/shared/api';

import { sessionStore, toCountry, type Country } from '../model/session-store';
import type { Plan } from '../model/user';

/** Perfil de um pescador visto pelos outros (CHG-011). */
export interface PublicProfile {
  id: string;
  name: string;
  country: Country | null;
  plan: Plan;
  catches: number;
  species: number;
  /** Maior captura pública com foto (cm). */
  recordCm: number | null;
  followers: number;
  following: number;
  iFollow: boolean;
  iBlocked: boolean;
  isMe: boolean;
}

interface PublicProfileRow {
  user_id: string;
  name: string;
  country: string | null;
  plan: string;
  catches: number;
  species: number;
  record_cm: number | null;
  followers: number;
  following: number;
  i_follow: boolean;
  i_blocked: boolean;
  is_me: boolean;
}

/** null = perfil indisponível (Free, banido, ou quem bloqueou você). */
export async function fetchPublicProfile(userId: string): Promise<PublicProfile | null> {
  const { data, error } = await getSupabase().rpc('get_public_profile', { p_user: userId });
  if (error) throw toAppError(error);
  const row = ((data ?? []) as PublicProfileRow[])[0];
  if (!row) return null;
  return {
    id: row.user_id,
    name: row.name,
    country: toCountry(row.country),
    plan: row.plan === 'pro' ? 'pro' : 'free',
    catches: Number(row.catches),
    species: Number(row.species),
    recordCm: row.record_cm === null ? null : Number(row.record_cm),
    followers: Number(row.followers),
    following: Number(row.following),
    iFollow: row.i_follow,
    iBlocked: row.i_blocked,
    isMe: row.is_me,
  };
}

function myId(): string {
  const id = sessionStore.getState().profile?.id;
  if (!id) throw new AppError('not_authenticated');
  return id;
}

/** Seguir / deixar de seguir (idempotente). */
export async function setFollowing(userId: string, follow: boolean): Promise<void> {
  const follows = getSupabase().from('follows');
  const { error } = follow
    ? await follows.upsert(
        { follower_id: myId(), followee_id: userId },
        { onConflict: 'follower_id,followee_id', ignoreDuplicates: true },
      )
    : await follows.delete().eq('follower_id', myId()).eq('followee_id', userId);
  if (error) throw toAppError(error);
}

/** Bloquear / desbloquear: quem bloqueia para de ver o outro (e vice-versa). */
export async function setBlocked(userId: string, blocked: boolean): Promise<void> {
  const blocks = getSupabase().from('user_blocks');
  const { error } = blocked
    ? await blocks.upsert(
        { blocker_id: myId(), blocked_id: userId },
        { onConflict: 'blocker_id,blocked_id', ignoreDuplicates: true },
      )
    : await blocks.delete().eq('blocker_id', myId()).eq('blocked_id', userId);
  if (error) throw toAppError(error);
}
