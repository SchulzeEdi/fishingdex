import type { Catch } from '@/entities/catch';
import { formatSize, formatWeight, type Locale, type Translate } from '@/shared/i18n';

/** Até que posição o card mostra o ranking do mês (PRD-V1-02 RF-4). */
export const MONTH_RANK_TOP = 10;

/** Endereço impresso no card (a imagem não tem link clicável; leva à landing e à Play). */
export const SHARE_SITE = 'fishingdex.app';

/** Marca escrita no card (design system: "fishingdex" em Sora 700, minúsculo). */
export const SHARE_BRAND = 'fishingdex';

/** O que o card usa da captura. */
export type ShareCatch = Pick<
  Catch,
  'id' | 'speciesId' | 'sizeCm' | 'weightKg' | 'isPrivate' | 'photoUrl' | 'place' | 'fisheryId'
>;

/** Dados que não estão na captura: nome da espécie (no idioma) e do pescador. */
export interface ShareCardBase {
  catch: ShareCatch;
  speciesName: string;
  anglerName?: string | null;
}

/** Buscados na hora de compartilhar (podem faltar: sem rede, fora do top 10). */
export interface ShareCardExtras {
  /** Posição no ranking geral do mês (1 = maior peixe do mês). */
  monthRank?: number | null;
  /** Nome do pesqueiro marcado na captura. */
  fisheryName?: string | null;
}

/** Os campos que vão para a imagem — já filtrados pelas regras de privacidade. */
export interface ShareCard {
  catchId: string;
  photoUrl: string | null;
  speciesName: string;
  sizeCm: number;
  weightKg: number | null;
  anglerName: string | null;
  /** Pesqueiro: só se marcado e com local público. */
  fisheryName: string | null;
  /** Local digitado: só com local público e sem pesqueiro (o pesqueiro tem a preferência). */
  placeName: string | null;
  /** 1..10, só para captura pública com foto (as que entram no ranking). */
  monthRank: number | null;
  brand: typeof SHARE_BRAND;
  site: typeof SHARE_SITE;
}

const clean = (text: string | null | undefined): string | null => {
  const value = text?.trim();
  return value ? value : null;
};

/** A captura tem o que o ranking do mês exige? (pública e com foto — D-6, RNF-4). */
export function rankEligible(c: Pick<ShareCatch, 'isPrivate' | 'photoUrl'>): boolean {
  return !c.isPrivate && !!c.photoUrl;
}

/** Vale a pena buscar o nome do pesqueiro? (marcado e local público). */
export function fisheryVisible(c: Pick<ShareCatch, 'isPrivate' | 'fisheryId'>): boolean {
  return !c.isPrivate && !!c.fisheryId;
}

/**
 * Decide os campos do card a partir da captura (T-19 CA-2/CA-3). Função pura: as telas e os dois
 * desenhos do card (aparelho e site) só mostram o que sai daqui.
 *   - sempre: foto, espécie, tamanho, peso (se houver), nome do pescador, marca e site;
 *   - pesqueiro só se a captura estiver marcada E o local não for privado;
 *   - local privado nunca mostra local nem pesqueiro (nem a posição: captura privada não entra
 *     no ranking);
 *   - posição no ranking do mês só se estiver entre os 10 primeiros.
 */
export function buildShareCard(base: ShareCardBase, extras: ShareCardExtras = {}): ShareCard {
  const c = base.catch;
  const isPublic = !c.isPrivate;
  const fisheryName = fisheryVisible(c) ? clean(extras.fisheryName) : null;
  const rank = extras.monthRank;
  const monthRank =
    rankEligible(c) && typeof rank === 'number' && Number.isInteger(rank) && rank >= 1
      ? rank <= MONTH_RANK_TOP
        ? rank
        : null
      : null;

  return {
    catchId: c.id,
    photoUrl: clean(c.photoUrl),
    speciesName: clean(base.speciesName) ?? c.speciesId,
    sizeCm: c.sizeCm,
    weightKg: typeof c.weightKg === 'number' && c.weightKg > 0 ? c.weightKg : null,
    anglerName: clean(base.anglerName),
    fisheryName,
    placeName: isPublic && !fisheryName ? clean(c.place) : null,
    monthRank,
    brand: SHARE_BRAND,
    site: SHARE_SITE,
  };
}

/** Posição de uma captura numa lista do ranking (null se não estiver nela ou passar do top 10). */
export function rankPositionOf(
  rows: readonly { catchId: string; position: number }[],
  catchId: string,
): number | null {
  const row = rows.find((r) => r.catchId === catchId);
  if (!row || !Number.isInteger(row.position) || row.position < 1) return null;
  return row.position <= MONTH_RANK_TOP ? row.position : null;
}

/** Textos prontos do card, no idioma do app (os dois desenhos usam os mesmos). */
export interface ShareCardLines {
  species: string;
  size: string;
  weight: string | null;
  angler: string | null;
  /** Pesqueiro ou local (um só, já filtrado). */
  location: string | null;
  rank: string | null;
  brand: string;
  site: string;
}

export function shareCardLines(card: ShareCard, locale: Locale, t: Translate): ShareCardLines {
  return {
    species: card.speciesName,
    size: formatSize(locale, card.sizeCm),
    weight: card.weightKg === null ? null : formatWeight(locale, card.weightKg),
    angler: card.anglerName,
    location: card.fisheryName ?? card.placeName,
    rank: card.monthRank === null ? null : t('share.monthRank', { position: card.monthRank }),
    brand: card.brand,
    site: card.site,
  };
}

/** Nome do arquivo da imagem (download no site e anexo no compartilhamento). */
export function shareFileName(card: Pick<ShareCard, 'catchId'>): string {
  const id = card.catchId.replace(/[^a-zA-Z0-9]/g, '').slice(0, 8) || 'card';
  return `fishingdex-${id}.jpg`;
}
