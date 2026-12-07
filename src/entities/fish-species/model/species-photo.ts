import { SITE_URL } from '@/shared/config';

import { SPECIES_PHOTOS } from './species-photos.data';

/** Crédito da foto de referência (só licenças livres para uso comercial — ADR-0010). */
export interface SpeciesPhotoCredit {
  author: string;
  /** CC0, CC BY, CC BY-SA ou Domínio público. */
  license: string;
  source: string;
  /** Página de origem da foto (iNaturalist ou Wikimedia Commons). */
  page: string;
}

/**
 * Foto real da espécie servida pelo site: colorida (desbloqueada) ou cinza (bloqueada). O cinza é
 * um arquivo à parte porque o filtro de cor do Android só existe a partir do Android 12.
 * null = espécie sem foto (o app mostra a silhueta).
 */
export function speciesPhotoUrl(
  speciesId: string,
  variant: 'color' | 'gray' = 'color',
): string | null {
  if (!SPECIES_PHOTOS[speciesId]) return null;
  return `${SITE_URL}/species-photos/${speciesId}${variant === 'gray' ? '-gray' : ''}.webp`;
}

export function speciesPhotoCredit(speciesId: string): SpeciesPhotoCredit | null {
  return SPECIES_PHOTOS[speciesId] ?? null;
}
