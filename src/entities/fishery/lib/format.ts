import type { Locale } from '@/shared/i18n';

import type { FisheryCurrency } from '../model/fishery';

const SYMBOL: Record<FisheryCurrency, string> = { BRL: 'R$', USD: 'US$', ARS: 'ARS' };

/** "R$ 30", "R$ 25,90", "US$ 6.99" — decimal do idioma, sem centavos quando é inteiro. */
export function formatMoney(locale: Locale, currency: FisheryCurrency, value: number): string {
  const fixed = Number.isInteger(value) ? String(value) : value.toFixed(2);
  return `${SYMBOL[currency]} ${locale === 'en' ? fixed : fixed.replace('.', ',')}`;
}

/** "850 m", "1,5 km", "12 km". */
export function formatDistance(locale: Locale, km: number): string {
  if (km < 1) return `${Math.max(Math.round((km * 1000) / 50) * 50, 50)} m`;
  if (km < 10) {
    const text = String(Math.round(km * 10) / 10);
    return `${locale === 'en' ? text : text.replace('.', ',')} km`;
  }
  return `${Math.round(km)} km`;
}

/** "Rio do Sul, SC" (o que tiver). */
export function formatPlace(city: string | null, state: string | null): string {
  return [city, state].filter((p): p is string => !!p && p.trim().length > 0).join(', ');
}
