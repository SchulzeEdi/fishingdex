import type { Catch, CatchExtrasPatch, NewCatch } from '@/entities/catch';

import type { FieldError } from './catch-form';
import type { GeoPoint } from './catch-location';

/**
 * Limite de vara, molinete/carretilha e linha (T-28). O banco tem o mesmo teto
 * (constraints catches_rod_len, catches_reel_len, catches_line_len).
 */
export const GEAR_MAX_LENGTH = 60;

export type GearField = 'rod' | 'reel' | 'line';
export const GEAR_FIELDS: readonly GearField[] = ['rod', 'reel', 'line'];

/** Texto digitado nos três campos. */
export type GearInput = Record<GearField, string>;
/** Equipamento pronto para gravar: sem espaços nas pontas; campo vazio fica de fora. */
export type Gear = Partial<Record<GearField, string>>;
export type GearErrors = Partial<Record<GearField, FieldError>>;

export type GearResult = { ok: true; gear: Gear } | { ok: false; errors: GearErrors };

/** Campos do formulário a partir da captura (edição) ou vazios (registro). */
export function gearInputFrom(source?: Pick<Catch, GearField>): GearInput {
  return { rod: source?.rod ?? '', reel: source?.reel ?? '', line: source?.line ?? '' };
}

/** Vara, molinete/carretilha e linha: opcionais, texto curto (até GEAR_MAX_LENGTH). */
export function validateGear(input: GearInput): GearResult {
  const gear: Gear = {};
  const errors: GearErrors = {};
  for (const field of GEAR_FIELDS) {
    const value = input[field].trim();
    if (!value) continue;
    if (value.length > GEAR_MAX_LENGTH) {
      errors[field] = { key: 'register.gearTooLong', params: { max: GEAR_MAX_LENGTH } };
    } else {
      gear[field] = value;
    }
  }
  return Object.keys(errors).length > 0 ? { ok: false, errors } : { ok: true, gear };
}

/** Ponto e equipamento escolhidos no formulário. */
export interface CatchExtras {
  point: GeoPoint | null;
  gear: Gear;
}

type ExtraColumns = Pick<NewCatch, 'lat' | 'lng' | GearField>;

/** Registro: só vai o que foi preenchido (sem ponto = sem lat/lng). */
export function newCatchExtras({ point, gear }: CatchExtras): ExtraColumns {
  const out: ExtraColumns = {};
  if (point) {
    out.lat = point.lat;
    out.lng = point.lng;
  }
  for (const field of GEAR_FIELDS) {
    const value = gear[field];
    if (value) out[field] = value;
  }
  return out;
}

/**
 * Edição: só o que mudou em relação à captura original; `null` apaga. lat e lng vão sempre juntos
 * (o banco recusa um sem o outro). Nada mudou = objeto vazio (o update não mexe nessas colunas).
 */
export function extrasPatch(
  original: Pick<Catch, 'lat' | 'lng' | GearField>,
  { point, gear }: CatchExtras,
): CatchExtrasPatch {
  const patch: CatchExtrasPatch = {};
  const hadPoint = original.lat !== undefined && original.lng !== undefined;
  if (point) {
    if (!hadPoint || original.lat !== point.lat || original.lng !== point.lng) {
      patch.lat = point.lat;
      patch.lng = point.lng;
    }
  } else if (hadPoint) {
    patch.lat = null;
    patch.lng = null;
  }
  for (const field of GEAR_FIELDS) {
    const before = original[field]?.trim() || undefined;
    const after = gear[field] || undefined;
    if (before !== after) patch[field] = after ?? null;
  }
  return patch;
}
