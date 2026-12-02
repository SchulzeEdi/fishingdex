import type { FisheryCountry } from './fishery';

const DDI: Record<FisheryCountry, string> = { BR: '55', AR: '54', US: '1' };

/**
 * WhatsApp só com dígitos e DDI (formato do wa.me). Aceita "(47) 99999-0000", "+55 47 ...".
 * Sem DDI, usa o do país: BR com DDD (10–11 dígitos), US com 10, AR celular com 10 (vira 549...).
 */
export function normalizeWhatsapp(input: string, country: FisheryCountry): string | null {
  const raw = input.trim();
  let digits = raw.replace(/\D/g, '');
  if (!digits) return null;
  const hasPlus = raw.startsWith('+') || raw.startsWith('00');
  if (raw.startsWith('00')) digits = digits.slice(2);
  if (!hasPlus) {
    digits = digits.replace(/^0+/, '');
    if (country === 'BR' && (digits.length === 10 || digits.length === 11)) digits = `55${digits}`;
    else if (country === 'US' && digits.length === 10) digits = `1${digits}`;
    else if (country === 'AR' && digits.length === 10) digits = `549${digits}`;
    else if (!digits.startsWith(DDI[country])) return null;
  }
  return /^[0-9]{10,15}$/.test(digits) ? digits : null;
}

/** "@pesqueirodojorge", "instagram.com/pesqueirodojorge/" → "pesqueirodojorge". */
export function normalizeInstagram(input: string): string | null {
  const handle = input
    .trim()
    .replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, '')
    .replace(/^@/, '')
    .replace(/[/?#].*$/, '');
  return /^[A-Za-z0-9._]{1,30}$/.test(handle) ? handle : null;
}

export interface Coordinates {
  lat: number;
  lng: number;
}

const inRange = (c: Coordinates) => Math.abs(c.lat) <= 90 && Math.abs(c.lng) <= 180;

/**
 * Coordenadas coladas pelo dono: "-27.2142, -49.6431" (o Google Maps copia assim ao tocar e
 * segurar no mapa) ou um link com "@lat,lng" / "q=lat,lng" / "destination=lat,lng".
 */
export function parseCoordinates(input: string): Coordinates | null {
  const text = input.trim();
  const fromUrl = text.match(/(?:@|[?&](?:q|query|ll|destination)=)(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/);
  const plain = text.match(/^(-?\d+(?:[.,]\d+)?)\s*[,;\s]\s*(-?\d+(?:[.,]\d+)?)$/);
  const pair = fromUrl ?? plain;
  if (!pair?.[1] || !pair[2]) return null;
  const coords = { lat: Number(pair[1].replace(',', '.')), lng: Number(pair[2].replace(',', '.')) };
  if (!Number.isFinite(coords.lat) || !Number.isFinite(coords.lng) || !inRange(coords)) return null;
  if (coords.lat === 0 && coords.lng === 0) return null;
  return coords;
}

/** "-27.21420, -49.64310" para mostrar no campo. */
export function formatCoordinates(c: Coordinates): string {
  return `${c.lat.toFixed(5)}, ${c.lng.toFixed(5)}`;
}
