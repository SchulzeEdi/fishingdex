import { formatPlace, type Place } from './place';

/** Lista pronta para busca: nomes já normalizados, na mesma ordem de `places`. */
export interface PlaceIndex {
  places: readonly Place[];
  names: readonly string[];
  admins: readonly string[];
}

const ASCII = /^[\x20-\x7e]*$/;

/** Sem acento, minúsculo e só letras, números e espaços ("D'Oeste" e "d oeste" batem). */
export function normalizePlace(text: string): string {
  // Atalho para texto já ASCII (a maioria dos nomes dos EUA): evita o normalize, caro no Hermes.
  const base = ASCII.test(text) ? text : text.normalize('NFD').replace(/[̀-ͯ]/g, '');
  return base
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function buildPlaceIndex(places: readonly Place[]): PlaceIndex {
  const adminCache = new Map<string, string>();
  return {
    places,
    names: places.map((p) => normalizePlace(p[0])),
    admins: places.map((p) => {
      let a = adminCache.get(p[1]);
      if (a === undefined) adminCache.set(p[1], (a = normalizePlace(p[1])));
      return a;
    }),
  };
}

interface Hit {
  rank: number;
  name: string;
  i: number;
}

/** Ordem: rank menor, nome mais curto, ordem alfabética (comparação simples: nomes já em ASCII). */
function better(a: Hit, b: Hit): boolean {
  if (a.rank !== b.rank) return a.rank < b.rank;
  if (a.name.length !== b.name.length) return a.name.length < b.name.length;
  return a.name < b.name;
}

/**
 * Cidades para o que foi digitado. Ordem: começa com o texto, depois uma palavra do nome começa
 * com ele, depois contém; empate pelo nome mais curto. "labrea, am" filtra também o estado.
 * Menos de 2 letras não sugere nada. Guarda só as `limit` melhores (roda a cada tecla).
 */
export function searchPlaces(index: PlaceIndex, query: string, limit = 5): Place[] {
  const comma = query.indexOf(',');
  const q = normalizePlace(comma < 0 ? query : query.slice(0, comma));
  const admin = comma < 0 ? '' : normalizePlace(query.slice(comma + 1));
  if (q.length < 2 || limit < 1) return [];

  const best: Hit[] = [];
  for (let i = 0; i < index.names.length; i++) {
    const name = index.names[i]!;
    if (admin && !index.admins[i]!.startsWith(admin)) continue;
    const rank = name.startsWith(q) ? 0 : name.includes(` ${q}`) ? 1 : name.includes(q) ? 2 : -1;
    if (rank < 0) continue;
    const hit = { rank, name, i };
    if (best.length === limit && !better(hit, best[limit - 1]!)) continue;
    let at = best.length < limit ? best.length : limit - 1;
    while (at > 0 && better(hit, best[at - 1]!)) {
      if (at < limit) best[at] = best[at - 1]!;
      at--;
    }
    best[at] = hit;
    if (best.length > limit) best.length = limit;
  }
  return best.map((h) => index.places[h.i]!);
}

/** O que mostrar embaixo do campo: as sugestões, menos quando a única já é o texto escolhido. */
export function placeSuggestions(index: PlaceIndex, value: string, limit = 4): Place[] {
  const found = searchPlaces(index, value, limit);
  return found.length === 1 && formatPlace(found[0]!) === value.trim() ? [] : found;
}
