import {
  AMENITIES,
  MAX_FISHERY_PHOTOS,
  currencyForCountry,
  formatCoordinates,
  normalizeInstagram,
  normalizeWhatsapp,
  parseCoordinates,
  type Amenity,
  type FisheryCountry,
  type FisheryCurrency,
  type FisheryKind,
} from '@/entities/fishery';
import { parseDecimal } from '@/shared/i18n';

/** Campos do formulário como o dono digita (texto), antes de validar. */
export interface FisheryFormInput {
  name: string;
  kind: FisheryKind;
  country: FisheryCountry;
  city: string;
  state: string;
  address: string;
  coordinates: string;
  whatsapp: string;
  instagram: string;
  camping: boolean;
  entryPrice: string;
  pricePerKg: string;
  campingPrice: string;
  amenities: Amenity[];
  openingHours: string;
  description: string;
  species: string[];
  photos: string[];
}

/** O que vai para a tabela (só as colunas que o dono pode gravar). */
export interface FisheryWrite {
  name: string;
  kind: FisheryKind;
  country: FisheryCountry;
  city: string;
  state: string | null;
  address: string | null;
  lat: number;
  lng: number;
  whatsapp: string;
  instagram: string | null;
  camping: boolean;
  entry_price: number | null;
  price_per_kg: number | null;
  camping_price: number | null;
  currency: FisheryCurrency;
  amenities: Amenity[];
  opening_hours: string | null;
  description: string | null;
  species: string[];
  photos: string[];
}

export type FisheryFormField =
  | 'name'
  | 'city'
  | 'coordinates'
  | 'whatsapp'
  | 'instagram'
  | 'entryPrice'
  | 'pricePerKg'
  | 'campingPrice';

export type FisheryFormError = 'required' | 'invalid' | 'tooShort';

export type FisheryFormErrors = Partial<Record<FisheryFormField, FisheryFormError>>;

export type FisheryFormResult = { ok: true; value: FisheryWrite } | { ok: false; errors: FisheryFormErrors };

/** Limites de texto (mesmos checks do banco). */
export const FISHERY_LIMITS = {
  name: 80,
  city: 60,
  state: 40,
  address: 120,
  openingHours: 120,
  description: 600,
} as const;

const MAX_PRICE = 99_999;

export function emptyFisheryForm(country: FisheryCountry = 'BR'): FisheryFormInput {
  return {
    name: '',
    kind: 'both',
    country,
    city: '',
    state: '',
    address: '',
    coordinates: '',
    whatsapp: '',
    instagram: '',
    camping: false,
    entryPrice: '',
    pricePerKg: '',
    campingPrice: '',
    amenities: [],
    openingHours: '',
    description: '',
    species: [],
    photos: [],
  };
}

const priceText = (v: number | null) => (v === null ? '' : String(v));

/** Preenche o formulário com o que já está salvo (edição). */
export function formFromFishery(f: {
  name: string;
  kind: FisheryKind;
  country: FisheryCountry;
  city: string | null;
  state: string | null;
  address: string | null;
  lat: number;
  lng: number;
  whatsapp: string | null;
  instagram: string | null;
  camping: boolean;
  entryPrice: number | null;
  pricePerKg: number | null;
  campingPrice: number | null;
  amenities: Amenity[];
  openingHours: string | null;
  description: string | null;
  species: string[];
  photos: string[];
}): FisheryFormInput {
  return {
    name: f.name,
    kind: f.kind,
    country: f.country,
    city: f.city ?? '',
    state: f.state ?? '',
    address: f.address ?? '',
    coordinates: formatCoordinates({ lat: f.lat, lng: f.lng }),
    whatsapp: f.whatsapp ?? '',
    instagram: f.instagram ?? '',
    camping: f.camping,
    entryPrice: priceText(f.entryPrice),
    pricePerKg: priceText(f.pricePerKg),
    campingPrice: priceText(f.campingPrice),
    amenities: f.amenities,
    openingHours: f.openingHours ?? '',
    description: f.description ?? '',
    species: f.species,
    photos: f.photos,
  };
}

const optionalText = (value: string, max: number): string | null => {
  const clean = value.trim().replace(/\s+/g, ' ');
  return clean ? clean.slice(0, max) : null;
};

/** Preço opcional: vazio = null; "25,90" ou "25.90"; inválido = erro. */
function parsePrice(value: string): { ok: true; value: number | null } | { ok: false } {
  if (!value.trim()) return { ok: true, value: null };
  const n = parseDecimal(value);
  if (n === null || n < 0 || n > MAX_PRICE) return { ok: false };
  return { ok: true, value: Math.round(n * 100) / 100 };
}

/** Valida o cadastro do pesqueiro (o banco repete as regras — é a autoridade). */
export function validateFisheryForm(input: FisheryFormInput): FisheryFormResult {
  const errors: FisheryFormErrors = {};

  const name = input.name.trim().replace(/\s+/g, ' ');
  if (!name) errors.name = 'required';
  else if (name.length < 2) errors.name = 'tooShort';

  const city = optionalText(input.city, FISHERY_LIMITS.city);
  if (!city) errors.city = 'required';

  const coords = parseCoordinates(input.coordinates);
  if (!input.coordinates.trim()) errors.coordinates = 'required';
  else if (!coords) errors.coordinates = 'invalid';

  const whatsapp = normalizeWhatsapp(input.whatsapp, input.country);
  if (!input.whatsapp.trim()) errors.whatsapp = 'required';
  else if (!whatsapp) errors.whatsapp = 'invalid';

  let instagram: string | null = null;
  if (input.instagram.trim()) {
    instagram = normalizeInstagram(input.instagram);
    if (!instagram) errors.instagram = 'invalid';
  }

  const entry = parsePrice(input.entryPrice);
  if (!entry.ok) errors.entryPrice = 'invalid';
  const perKg = parsePrice(input.pricePerKg);
  if (!perKg.ok) errors.pricePerKg = 'invalid';
  const camping = parsePrice(input.campingPrice);
  if (!camping.ok) errors.campingPrice = 'invalid';

  if (Object.keys(errors).length > 0 || !coords || !whatsapp || !city || !entry.ok || !perKg.ok || !camping.ok) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      name: name.slice(0, FISHERY_LIMITS.name),
      kind: input.kind,
      country: input.country,
      city,
      state: optionalText(input.state, FISHERY_LIMITS.state),
      address: optionalText(input.address, FISHERY_LIMITS.address),
      lat: coords.lat,
      lng: coords.lng,
      whatsapp,
      instagram,
      camping: input.camping,
      entry_price: entry.value,
      price_per_kg: perKg.value,
      // Preço de camping só faz sentido com camping.
      camping_price: input.camping ? camping.value : null,
      currency: currencyForCountry(input.country),
      amenities: AMENITIES.filter((a) => input.amenities.includes(a)),
      opening_hours: optionalText(input.openingHours, FISHERY_LIMITS.openingHours),
      description: input.description.trim() ? input.description.trim().slice(0, FISHERY_LIMITS.description) : null,
      species: [...new Set(input.species)],
      photos: input.photos.slice(0, MAX_FISHERY_PHOTOS),
    },
  };
}

/** Liga/desliga um item numa lista (comodidades, espécies). */
export function toggleItem<T>(list: readonly T[], item: T): T[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}
