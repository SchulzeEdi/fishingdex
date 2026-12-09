import type { MapMarker } from '@/shared/map';

import { placeLabel, type CatchPoint } from './catch-point';

/** Filtros do mapa dos meus pontos (RF-6): espécie e isca. null = todas. */
export interface PointFilters {
  speciesId: string | null;
  /** Chave normalizada da isca (ver `baitKey`). */
  bait: string | null;
}

export const NO_FILTERS: PointFilters = { speciesId: null, bait: null };

/**
 * Isca é texto livre: "Minhoca", "minhoca " e "MINHOCA" são a mesma. Sem acento, caixa nem
 * espaço sobrando ("camarao" = "Camarão").
 */
export function baitKey(bait: string | null | undefined): string | null {
  if (!bait) return null;
  const key = bait.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  return key || null;
}

/** Pontos que passam nos filtros (mantém a ordem: mais recentes primeiro). */
export function filterPoints(points: readonly CatchPoint[], filters: PointFilters): CatchPoint[] {
  return points.filter(
    (p) =>
      (filters.speciesId === null || p.speciesId === filters.speciesId) &&
      (filters.bait === null || baitKey(p.bait) === filters.bait),
  );
}

export function hasActiveFilters(filters: PointFilters): boolean {
  return filters.speciesId !== null || filters.bait !== null;
}

/** Toque no filtro: escolhe o valor; tocar no que já está escolhido volta para "todas". */
export function toggleFilter(
  filters: PointFilters,
  key: keyof PointFilters,
  value: string | null,
): PointFilters {
  return { ...filters, [key]: value === null || filters[key] === value ? null : value };
}

export interface FilterOption {
  /** Id da espécie ou chave da isca. */
  value: string;
  /** Isca: a grafia mais usada pelo pescador. Espécie: o id (a tela traduz o nome). */
  label: string;
  count: number;
}

const byCountThenLabel = (a: FilterOption, b: FilterOption) =>
  b.count - a.count || a.label.localeCompare(b.label);

/** Espécies presentes nos pontos, da mais pescada para a menos. */
export function speciesOptions(points: readonly CatchPoint[]): FilterOption[] {
  const counts = new Map<string, number>();
  for (const p of points) counts.set(p.speciesId, (counts.get(p.speciesId) ?? 0) + 1);
  return [...counts]
    .map(([value, count]) => ({ value, label: value, count }))
    .sort(byCountThenLabel);
}

/** Iscas presentes nos pontos (agrupadas pela chave), da mais usada para a menos. */
export function baitOptions(points: readonly CatchPoint[]): FilterOption[] {
  const groups = new Map<string, { count: number; spellings: Map<string, number> }>();
  for (const p of points) {
    const key = baitKey(p.bait);
    if (key === null || p.bait === null) continue;
    const group = groups.get(key) ?? { count: 0, spellings: new Map<string, number>() };
    group.count += 1;
    group.spellings.set(p.bait, (group.spellings.get(p.bait) ?? 0) + 1);
    groups.set(key, group);
  }
  return [...groups]
    .map(([value, { count, spellings }]) => {
      // Empate: fica a primeira grafia vista (a da captura mais recente).
      let label = value;
      let best = 0;
      for (const [spelling, n] of spellings) {
        if (n > best) {
          label = spelling;
          best = n;
        }
      }
      return { value, label, count };
    })
    .sort(byCountThenLabel);
}

/** Capturas no mesmo lugar (ex.: o mesmo pesqueiro) viram um pino só. */
export interface PointGroup {
  id: string;
  lat: number;
  lng: number;
  /** Nome do lugar (pesqueiro ou o que o pescador escreveu), se houver. */
  label: string | null;
  /** Mais recentes primeiro. */
  points: CatchPoint[];
}

/** ~1 m: pontos mais perto que isso são o mesmo lugar. */
const placeKey = (p: CatchPoint) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`;

/** Agrupa os pontos por lugar, na ordem da captura mais recente de cada um. */
export function groupByPlace(points: readonly CatchPoint[]): PointGroup[] {
  const groups = new Map<string, PointGroup>();
  for (const p of points) {
    const id = placeKey(p);
    const group = groups.get(id);
    if (group) {
      group.points.push(p);
      group.label ??= placeLabel(p);
    } else {
      groups.set(id, { id, lat: p.lat, lng: p.lng, label: placeLabel(p), points: [p] });
    }
  }
  return [...groups.values()];
}

/** Muda quando os pinos mudam (o mapa reenquadra); selecionar um pino não muda. */
export function groupsFitKey(groups: readonly PointGroup[]): string {
  return groups.map((g) => g.id).join('|');
}

/** Pinos do mapa (`shared/map`); o título é só para leitor de tela. */
export function toMarkers(
  groups: readonly PointGroup[],
  title: (group: PointGroup) => string,
): MapMarker[] {
  return groups.map((g) => ({ id: g.id, lat: g.lat, lng: g.lng, title: title(g) }));
}
