// T-23 (PRD-V1-02 D-19, D-23 · RF-8): vitrine do Pro com os 4 benefícios novos e preços mantidos.
// T-28 (CA-5): com a coleta de vara/molinete/linha no registro, as estatísticas voltam a citar
// equipamento.
import { describe, expect, it } from 'vitest';

import { MESSAGES, SUPPORTED_LOCALES, translate, type Messages } from '@/shared/i18n';

import { proPriceLabels } from './prices';
import { PRO_BENEFITS } from './pro-benefits';

// Textos da vitrine (/pro e card do paywall): título, frase e a lista de benefícios.
const showcase = (locale: (typeof SUPPORTED_LOCALES)[number]) => [
  translate(locale, 'paywall.proTitle'),
  translate(locale, 'paywall.proMessage'),
  ...PRO_BENEFITS.map((k) => translate(locale, k)),
];

describe('T-23 — tela /pro e paywall com os 4 benefícios novos', () => {
  it('CA-1: /pro lista sem anúncios, estatísticas, mapa dos meus pontos e selo Pro, nessa ordem e nos 3 idiomas', () => {
    expect(PRO_BENEFITS).toEqual([
      'paywall.perkNoAds',
      'paywall.perkStats',
      'paywall.perkMap',
      'paywall.perkBadge',
    ]);
    expect(PRO_BENEFITS.map((k) => translate('pt', k))).toEqual([
      'Sem anúncios',
      'Estatísticas do pescador: espécie, isca, equipamento, horário e pesqueiro',
      'Mapa dos seus pontos de pesca (só você vê)',
      'Selo Pro ao lado do seu nome',
    ]);
    expect(PRO_BENEFITS.map((k) => translate('es', k))).toEqual([
      'Sin anuncios',
      'Estadísticas del pescador: especie, señuelo, equipo, horario y pesquero',
      'Mapa de tus puntos de pesca (solo tú lo ves)',
      'Insignia Pro junto a tu nombre',
    ]);
    expect(PRO_BENEFITS.map((k) => translate('en', k))).toEqual([
      'No ads',
      'Angler stats: species, lure, gear, time and fishing spot',
      'Map of your catch spots (only you see it)',
      'Pro badge next to your name',
    ]);
    // Cada benefício existe, traduzido, nos 3 idiomas (não cai no texto de outro idioma).
    for (const locale of SUPPORTED_LOCALES) {
      for (const key of PRO_BENEFITS)
        expect(MESSAGES[locale][key], `${locale}.${key}`).toBeTruthy();
    }
    expect(new Set(PRO_BENEFITS.map((k) => translate('es', k))).size).toBe(4);
  });

  it('CA-1: saem "capturas ilimitadas" e "aparecer no feed/ranking" da vitrine do Pro, nos 3 idiomas', () => {
    const removed = [
      'paywall.perkUnlimited',
      'paywall.perkVisible',
      'paywall.perkRanking',
      'paywall.perkFeed',
      'paywall.feedTitle',
      'paywall.feedMessage',
      'paywall.rankingTitle',
      'paywall.rankingMessage',
    ];
    for (const locale of SUPPORTED_LOCALES) {
      const keys = Object.keys(MESSAGES[locale]) as (keyof Messages)[];
      for (const key of removed) expect(keys, `${locale}.${key}`).not.toContain(key);
      for (const text of showcase(locale)) {
        expect(text).not.toMatch(/ilimitad|unlimited|sem limite|sin límite|without limit/i);
        expect(text).not.toMatch(/\bfeed\b|ranking|disputa|competencia|competition/i);
      }
    }
  });

  it('CA-2: preços exibidos do Pro inalterados (D-23) — R$ 19,90/mês e R$ 149/ano; US$ 6,99/mês e US$ 49,99/ano', () => {
    expect(proPriceLabels('BRL', 'pt')).toEqual({ monthly: 'R$ 19,90', yearly: 'R$ 149' });
    expect(proPriceLabels('BRL', 'es')).toEqual({ monthly: 'R$ 19,90', yearly: 'R$ 149' });
    expect(proPriceLabels('BRL', 'en')).toEqual({ monthly: 'R$ 19.90', yearly: 'R$ 149' });
    expect(proPriceLabels('USD', 'pt')).toEqual({ monthly: 'US$ 6,99', yearly: 'US$ 49,99' });
    expect(proPriceLabels('USD', 'es')).toEqual({ monthly: 'US$ 6,99', yearly: 'US$ 49,99' });
    expect(proPriceLabels('USD', 'en')).toEqual({ monthly: 'US$ 6.99', yearly: 'US$ 49.99' });
  });

  it('CA-2: a linha de preço do paywall mostra os mesmos valores nos 3 idiomas', () => {
    expect(translate('pt', 'paywall.price', proPriceLabels('BRL', 'pt'))).toBe(
      'R$ 19,90/mês · ou R$ 149/ano',
    );
    expect(translate('es', 'paywall.price', proPriceLabels('USD', 'es'))).toBe(
      'US$ 6,99/mes · o US$ 49,99/año',
    );
    expect(translate('en', 'paywall.price', proPriceLabels('USD', 'en'))).toBe(
      'US$ 6.99/month · or US$ 49.99/year',
    );
    // Preço da loja (Google Play/RevenueCat) entra como veio, sem conversão.
    expect(translate('pt', 'paywall.perMonth', { price: 'R$ 19,90' })).toBe('R$ 19,90/mês');
    expect(translate('en', 'paywall.perYear', { price: 'US$ 49.99' })).toBe('US$ 49.99/year');
  });
});
