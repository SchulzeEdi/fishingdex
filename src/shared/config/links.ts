// Documentos legais públicos (exigidos pela Google Play: privacidade, termos e exclusão de conta).
export const SITE_URL = 'https://fishingdex.app';

export const links = {
  privacyPolicy: `${SITE_URL}/privacy.html`,
  terms: `${SITE_URL}/terms.html`,
  /** Ficha do app na Google Play (o Pro é assinado no app Android). */
  playStore: 'https://play.google.com/store/apps/details?id=com.schulzeedi.fishingdex',
  /** Créditos das fotos das espécies (CHG-009) e das listas de cidades do "Local" (CHG-019). */
  photoCredits: `${SITE_URL}/creditos-fotos.html`,
} as const;
