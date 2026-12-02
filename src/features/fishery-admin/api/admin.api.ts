import type { FisheryCountry, FisheryKind, FisheryStatus } from '@/entities/fishery';
import { getSupabase, toAppError } from '@/shared/api';

/** Quem está na tabela `admins` (o fundador) vê a moderação no Perfil. */
export async function fetchIsAdmin(): Promise<boolean> {
  const { data, error } = await getSupabase().rpc('is_admin');
  if (error) return false;
  return data === true;
}

export interface ReviewFishery {
  id: string;
  name: string;
  kind: FisheryKind;
  city: string | null;
  state: string | null;
  country: FisheryCountry;
  whatsapp: string | null;
  ownerName: string;
  ownerEmail: string | null;
  status: FisheryStatus;
  partnerUntil: string | null;
  /** Parceiro ativo agora (calculado ao buscar). */
  isPartner: boolean;
  createdAt: string;
  updatedAt: string;
  reportCount: number;
}

interface ReviewRow {
  id: string;
  name: string;
  kind: FisheryKind;
  city: string | null;
  state: string | null;
  country: FisheryCountry;
  whatsapp: string | null;
  owner_name: string;
  owner_email: string | null;
  status: FisheryStatus;
  partner_until: string | null;
  created_at: string;
  updated_at: string;
  report_count?: number;
}

export async function fetchFisheriesForReview(status: FisheryStatus): Promise<ReviewFishery[]> {
  const { data, error } = await getSupabase().rpc('admin_list_fisheries', { p_status: status });
  if (error) throw toAppError(error);
  return ((data ?? []) as ReviewRow[]).map((r) => ({
    id: r.id,
    name: r.name,
    kind: r.kind,
    city: r.city,
    state: r.state,
    country: r.country,
    whatsapp: r.whatsapp,
    ownerName: r.owner_name,
    ownerEmail: r.owner_email,
    status: r.status,
    partnerUntil: r.partner_until,
    isPartner: r.partner_until !== null && new Date(r.partner_until).getTime() > Date.now(),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    reportCount: Number(r.report_count ?? 0),
  }));
}

export async function setFisheryStatus(id: string, status: FisheryStatus): Promise<void> {
  const { error } = await getSupabase().rpc('admin_set_fishery_status', { p_id: id, p_status: status });
  if (error) throw toAppError(error);
}

/** Ativa/estende o Parceiro por N meses (0 encerra). Devolve até quando vale. */
export async function setFisheryPartner(id: string, months: number): Promise<string | null> {
  const { data, error } = await getSupabase().rpc('admin_set_fishery_partner', { p_id: id, p_months: months });
  if (error) throw toAppError(error);
  return (data as string | null) ?? null;
}
