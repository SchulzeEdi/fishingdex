import type { Place } from './place';

/** Lista pronta para busca: nomes já normalizados, na mesma ordem de `places`. */
export interface PlaceIndex {
  places: readonly Place[];
  names: readonly string[];
  admins: readonly string[];
}

/** Sem acento, minúsculo e só letras, números e espaços ("D'Oeste" e "d oeste" batem). */
export function normalizePlace(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function buildPlaceIndex(places: readonly Place[]): PlaceIndex {
  return {
    places,
    names: places.map((p) => normalizePlace(p[0])),
    admins: places.map((p) => normalizePlace(p[1])),
  };
}

/**
 * Cidades para o que foi digitado. Ordem: começa com o texto, depois uma palavra do nome começa
 * com ele, depois contém; empate pelo nome mais curto. "labrea, am" filtra também o estado.
 * Menos de 2 letras não sugere nada.
 */
export function searchPlaces(index: PlaceIndex, query: string, limit = 5): Place[] {
  const comma = query.indexOf(',');
  const q = normalizePlace(comma < 0 ? query : query.slice(0, comma));
  const admin = comma < 0 ? '' : normalizePlace(query.slice(comma + 1));
  if (q.length < 2) return [];

  const hits: { rank: number; i: number }[] = [];
  for (let i = 0; i < index.names.length; i++) {
    const name = index.names[i]!;
    if (admin && !index.admins[i]!.startsWith(admin)) continue;
    const rank = name.startsWith(q) ? 0 : name.includes(` ${q}`) ? 1 : name.includes(q) ? 2 : -1;
    if (rank >= 0) hits.push({ rank, i });
  }
  hits.sort(
    (a, b) =>
      a.rank - b.rank ||
      index.names[a.i]!.length - index.names[b.i]!.length ||
      index.names[a.i]!.localeCompare(index.names[b.i]!),
  );
  return hits.slice(0, limit).map((h) => index.places[h.i]!);
}
