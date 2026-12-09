import type { Catch } from '@/entities/catch';
import type { LocationResult } from '@/shared/device';
import type { Messages } from '@/shared/i18n';

/** Ponto da captura (T-28). Só o dono vê: vai para o mapa dos meus pontos. */
export interface GeoPoint {
  lat: number;
  lng: number;
}

/** 6 casas (~10 cm): mais que isso é ruído do GPS. */
const COORD_DECIMALS = 6;
const round = (value: number) => Number(value.toFixed(COORD_DECIMALS));

/** Ponto válido (lat em ±90, lng em ±180, números de verdade), arredondado; senão, null. */
export function toGeoPoint(lat: number, lng: number): GeoPoint | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat: round(lat), lng: round(lng) };
}

/**
 * Estado do "Usar minha localização":
 *   - empty: sem ponto (o botão aparece);
 *   - locating: pedindo a posição (botão carregando; o ponto anterior, se havia, fica guardado);
 *   - saved: "ponto salvo", com a opção de remover.
 */
export type LocationStatus = 'empty' | 'locating' | 'saved';

export interface LocationField {
  status: LocationStatus;
  point: GeoPoint | null;
}

export const EMPTY_LOCATION: LocationField = { status: 'empty', point: null };

/**
 * Começo do formulário: na edição, o ponto que a captura já tinha (sem arredondar, para "não mexi"
 * não virar uma mudança); no registro, vazio.
 */
export function initialLocation(original?: Pick<Catch, 'lat' | 'lng'>): LocationField {
  if (original?.lat === undefined || original.lng === undefined) return EMPTY_LOCATION;
  if (toGeoPoint(original.lat, original.lng) === null) return EMPTY_LOCATION;
  return { status: 'saved', point: { lat: original.lat, lng: original.lng } };
}

export function startLocating(field: LocationField): LocationField {
  return { status: 'locating', point: field.point };
}

/** Volta ao que era antes de pedir (ponto anterior, se havia). */
const settle = (point: GeoPoint | null): LocationField =>
  point ? { status: 'saved', point } : EMPTY_LOCATION;

/**
 * Resultado da posição do aparelho. Sem permissão ou erro, a captura segue sem ponto novo e o app
 * avisa (`notice` = chave do texto do aviso).
 */
export function finishLocating(
  field: LocationField,
  result: LocationResult,
): { field: LocationField; notice: keyof Messages | null } {
  if (result.status === 'ok') {
    const point = toGeoPoint(result.lat, result.lng);
    if (point) return { field: { status: 'saved', point }, notice: null };
    return { field: settle(field.point), notice: 'register.locationUnavailable' };
  }
  return {
    field: settle(field.point),
    notice: result.status === 'denied' ? 'register.locationDenied' : 'register.locationUnavailable',
  };
}

export function removeLocation(): LocationField {
  return EMPTY_LOCATION;
}

/** Ponto que vai para o banco: só o salvo (pedindo ainda = o anterior). */
export function locationToSave(field: LocationField): GeoPoint | null {
  return field.point;
}

/** "-23.98765, -46.12346" — para o dono conferir o ponto salvo. */
export function formatGeoPoint(point: GeoPoint): string {
  return `${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}`;
}
