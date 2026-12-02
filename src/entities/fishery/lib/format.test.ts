import { describe, expect, it } from 'vitest';

import { currencyForCountry, matchesKind } from '../model/fishery';
import { formatDistance, formatMoney, formatPlace } from './format';
import { directionsUrl, fisheryShareUrl, instagramUrl, whatsappUrl } from './links';

describe('formatMoney', () => {
  it('decimal do idioma e sem centavos quando inteiro', () => {
    expect(formatMoney('pt', 'BRL', 30)).toBe('R$ 30');
    expect(formatMoney('pt', 'BRL', 25.9)).toBe('R$ 25,90');
    expect(formatMoney('en', 'USD', 6.99)).toBe('US$ 6.99');
    expect(formatMoney('es', 'ARS', 5000)).toBe('ARS 5000');
  });
});

describe('formatDistance', () => {
  it('metros, uma casa até 10 km, inteiro depois', () => {
    expect(formatDistance('pt', 0.84)).toBe('850 m');
    expect(formatDistance('pt', 0.01)).toBe('50 m');
    expect(formatDistance('pt', 1.46)).toBe('1,5 km');
    expect(formatDistance('en', 1.46)).toBe('1.5 km');
    expect(formatDistance('pt', 12.6)).toBe('13 km');
  });
});

describe('formatPlace', () => {
  it('junta o que tiver', () => {
    expect(formatPlace('Rio do Sul', 'SC')).toBe('Rio do Sul, SC');
    expect(formatPlace('Rio do Sul', null)).toBe('Rio do Sul');
    expect(formatPlace(null, ' ')).toBe('');
  });
});

describe('links', () => {
  it('WhatsApp com mensagem codificada', () => {
    expect(whatsappUrl('+55 47 99999-0000', 'Olá, vi o Lagoa & Cia')).toBe(
      'https://wa.me/5547999990000?text=Ol%C3%A1%2C%20vi%20o%20Lagoa%20%26%20Cia',
    );
  });

  it('rota, Instagram e link público', () => {
    expect(directionsUrl(-27.2, -49.6)).toBe('https://www.google.com/maps/dir/?api=1&destination=-27.2,-49.6');
    expect(instagramUrl('@lagoa')).toBe('https://instagram.com/lagoa');
    expect(fisheryShareUrl('abc')).toBe('https://fishingdex.app/fisheries/abc');
  });
});

describe('regras do pesqueiro', () => {
  it('moeda pelo país', () => {
    expect(currencyForCountry('BR')).toBe('BRL');
    expect(currencyForCountry('AR')).toBe('ARS');
    expect(currencyForCountry('US')).toBe('USD');
  });

  it('"both" atende quem procura qualquer tipo', () => {
    expect(matchesKind('both', 'sport')).toBe(true);
    expect(matchesKind('harvest', 'sport')).toBe(false);
    expect(matchesKind('sport', 'sport')).toBe(true);
    expect(matchesKind('harvest', null)).toBe(true);
  });
});
