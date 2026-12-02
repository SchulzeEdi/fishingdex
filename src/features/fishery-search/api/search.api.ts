import { toFisherySummary, type FisherySummary, type FisherySummaryRow } from '@/entities/fishery';
import { getSupabase, toAppError } from '@/shared/api';

import { toSearchParams, type FisheryFilters, type SearchOrigin } from '../model/filters';

/** Pesqueiros aprovados (Parceiro no topo, depois o mais perto). Aberto a quem não tem login. */
export async function searchFisheries(
  filters: FisheryFilters,
  origin: SearchOrigin | null,
  country: string | null,
  limit = 50,
): Promise<FisherySummary[]> {
  const { data, error } = await getSupabase().rpc('search_fisheries', toSearchParams(filters, origin, country, limit));
  if (error) throw toAppError(error);
  return ((data ?? []) as FisherySummaryRow[]).map(toFisherySummary);
}
