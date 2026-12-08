import { getSupabase, toAppError } from '@/shared/api';
import { storagePathFromPublicUrl } from '@/shared/storage';

const BUCKET = 'catch-photos';

/** Captura denunciada na fila de moderação (CHG-011). */
export interface ReportedCatch {
  id: string;
  userId: string;
  userName: string;
  userBanned: boolean;
  speciesId: string;
  sizeCm: number;
  photoUrl: string | null;
  caughtAt: string;
  reportCount: number;
  /** Motivos das denúncias, separados por " · ". */
  reasons: string;
  lastReportAt: string;
}

interface ReportedRow {
  catch_id: string;
  user_id: string;
  user_name: string;
  user_banned: boolean;
  species_id: string;
  size_cm: number;
  photo_url: string | null;
  caught_at: string;
  report_count: number;
  reasons: string | null;
  last_report_at: string;
}

/** Capturas com denúncia, as mais denunciadas primeiro (só admin). */
export async function fetchReportedCatches(): Promise<ReportedCatch[]> {
  const { data, error } = await getSupabase().rpc('admin_list_reported_catches');
  if (error) throw toAppError(error);
  return ((data ?? []) as ReportedRow[]).map((r) => ({
    id: r.catch_id,
    userId: r.user_id,
    userName: r.user_name,
    userBanned: r.user_banned,
    speciesId: r.species_id,
    sizeCm: Number(r.size_cm),
    photoUrl: r.photo_url,
    caughtAt: r.caught_at,
    reportCount: Number(r.report_count),
    reasons: r.reasons ?? '',
    lastReportAt: r.last_report_at,
  }));
}

/** Apaga a captura e o arquivo da foto (a política do Storage deixa o admin apagar). */
export async function deleteReportedCatch(catchId: string): Promise<void> {
  const { data, error } = await getSupabase().rpc('admin_delete_catch', { p_id: catchId });
  if (error) throw toAppError(error);
  const path = typeof data === 'string' ? storagePathFromPublicUrl(BUCKET, data) : null;
  if (path) {
    await getSupabase()
      .storage.from(BUCKET)
      .remove([path])
      .catch(() => undefined);
  }
}

/** Denúncia sem fundamento: a captura volta ao feed e ao ranking. */
export async function dismissCatchReports(catchId: string): Promise<void> {
  const { error } = await getSupabase().rpc('admin_dismiss_catch_reports', { p_id: catchId });
  if (error) throw toAppError(error);
}

/** Bane (some do feed/ranking e não registra mais) ou readmite um pescador. */
export async function setUserBanned(userId: string, banned: boolean): Promise<void> {
  const { error } = await getSupabase().rpc('admin_set_user_banned', {
    p_user: userId,
    p_banned: banned,
  });
  if (error) throw toAppError(error);
}
