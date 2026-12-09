/** Linha da RPC `my_catch_points` (T-21): só capturas do próprio usuário com local. */
export interface CatchPointRow {
  catch_id: string;
  species_id: string;
  bait: string | null;
  size_cm: number | string;
  weight_kg: number | string | null;
  photo_url: string | null;
  caught_at: string;
  is_private: boolean;
  place: string | null;
  fishery_name: string | null;
  lat: number | string;
  lng: number | string;
}

/** Um ponto no mapa dos meus pontos: uma captura minha com local (inclusive privada). */
export interface CatchPoint {
  id: string;
  speciesId: string;
  bait: string | null;
  sizeCm: number;
  weightKg: number | null;
  photoUrl: string | null;
  /** ISO 8601. */
  caughtAt: string;
  /** Local privado: só o dono vê este ponto (RNF-4). */
  isPrivate: boolean;
  /** Nome que o pescador deu ao lugar. */
  place: string | null;
  /** Pesqueiro aprovado em que a captura foi marcada. */
  fisheryName: string | null;
  lat: number;
  lng: number;
}

/** Coordenada que o MapLibre aceita (fora disso o mapa inteiro quebra). */
export function isValidCoordinate(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180
  );
}

const text = (value: string | null | undefined): string | null => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
};

/** Linhas do servidor viram pontos; coordenada inválida fica de fora. */
export function toCatchPoints(rows: readonly CatchPointRow[]): CatchPoint[] {
  return rows.flatMap((row) => {
    const lat = Number(row.lat);
    const lng = Number(row.lng);
    if (!isValidCoordinate(lat, lng)) return [];
    return [
      {
        id: row.catch_id,
        speciesId: row.species_id,
        bait: text(row.bait),
        sizeCm: Number(row.size_cm),
        weightKg: row.weight_kg === null ? null : Number(row.weight_kg),
        photoUrl: row.photo_url,
        caughtAt: row.caught_at,
        isPrivate: row.is_private,
        place: text(row.place),
        fisheryName: text(row.fishery_name),
        lat,
        lng,
      },
    ];
  });
}

/** Nome do lugar para o dono: o pesqueiro marcado ou o nome que ele mesmo deu. */
export function placeLabel(point: Pick<CatchPoint, 'fisheryName' | 'place'>): string | null {
  return point.fisheryName ?? point.place;
}
