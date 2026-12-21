/** Países com lista de cidades (os mesmos do cadastro do pescador). */
export type PlaceCountry = 'BR' | 'AR' | 'US';

/** Cidade e estado/província: ["Lábrea", "AM"]. Formato dos arquivos em public/places. */
export type Place = readonly [name: string, admin: string];

/** Texto que vai para o campo "Local": "Lábrea, AM". */
export function formatPlace([name, admin]: Place): string {
  return `${name}, ${admin}`;
}

/** Confere o arquivo baixado do site antes de guardar ({ v: 1, places: [[cidade, estado], ...] }). */
export function parsePlaceFile(body: unknown): Place[] {
  const places = (body as { v?: unknown; places?: unknown } | null)?.places;
  if ((body as { v?: unknown } | null)?.v !== 1 || !Array.isArray(places)) {
    throw new Error('places: arquivo em formato inesperado');
  }
  return places.filter(
    (p): p is Place =>
      Array.isArray(p) &&
      p.length === 2 &&
      typeof p[0] === 'string' &&
      typeof p[1] === 'string' &&
      !!p[0],
  );
}
