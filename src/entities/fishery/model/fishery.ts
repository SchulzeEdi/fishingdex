// Pesqueiro (CHG-006): pesque-pague, pesca esportiva e camping. Plano Básico (grátis) ou
// Parceiro (pago): os campos do Parceiro chegam vazios do servidor quando o plano não está ativo.

/** sport = pesca esportiva/pesque-solte · harvest = pesque-pague (leva o peixe) · both = os dois. */
export type FisheryKind = 'sport' | 'harvest' | 'both';
export const FISHERY_KINDS: readonly FisheryKind[] = ['sport', 'harvest', 'both'];

export type FisheryStatus = 'pending' | 'approved' | 'rejected';

export type FisheryCurrency = 'BRL' | 'USD' | 'ARS';

export type FisheryCountry = 'BR' | 'AR' | 'US';

/** Mesma lista do check `fisheries_amenities_known` no banco. */
export const AMENITIES = [
  'restaurant',
  'snack_bar',
  'restroom',
  'parking',
  'equipment_rental',
  'bait_shop',
  'lodging',
  'night_fishing',
  'kids_area',
  'accessible',
] as const;
export type Amenity = (typeof AMENITIES)[number];

export const MAX_FISHERY_PHOTOS = 6;
export const MAX_FISHERIES_PER_OWNER = 5;

/** Item da busca (lista). */
export interface FisherySummary {
  id: string;
  name: string;
  kind: FisheryKind;
  city: string | null;
  state: string | null;
  country: FisheryCountry;
  lat: number;
  lng: number;
  /** Só quando a busca tem a posição do pescador. */
  distanceKm: number | null;
  camping: boolean;
  isPartner: boolean;
  coverPhoto: string | null;
  entryPrice: number | null;
  pricePerKg: number | null;
  currency: FisheryCurrency;
  species: string[];
}

/** Ficha pública (get_fishery). Status e plano só vêm preenchidos para o dono/admin. */
export interface FisheryDetail {
  id: string;
  name: string;
  kind: FisheryKind;
  city: string | null;
  state: string | null;
  country: FisheryCountry;
  lat: number;
  lng: number;
  camping: boolean;
  whatsapp: string | null;
  isPartner: boolean;
  partnerUntil: string | null;
  status: FisheryStatus;
  isMine: boolean;
  address: string | null;
  instagram: string | null;
  description: string | null;
  openingHours: string | null;
  amenities: Amenity[];
  photos: string[];
  species: string[];
  entryPrice: number | null;
  pricePerKg: number | null;
  campingPrice: number | null;
  currency: FisheryCurrency;
}

/** Moeda padrão do país do pesqueiro. */
export function currencyForCountry(country: FisheryCountry): FisheryCurrency {
  if (country === 'BR') return 'BRL';
  if (country === 'AR') return 'ARS';
  return 'USD';
}

/** O pesqueiro atende a quem procura este tipo? ("both" atende os dois.) */
export function matchesKind(kind: FisheryKind, wanted: Exclude<FisheryKind, 'both'> | null): boolean {
  return wanted === null || kind === wanted || kind === 'both';
}
