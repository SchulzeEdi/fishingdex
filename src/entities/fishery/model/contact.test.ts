import { describe, expect, it } from 'vitest';

import { formatCoordinates, normalizeInstagram, normalizeWhatsapp, parseCoordinates } from './contact';

describe('normalizeWhatsapp', () => {
  it('BR: DDD + número ganha o 55', () => {
    expect(normalizeWhatsapp('(47) 99999-0000', 'BR')).toBe('5547999990000');
    expect(normalizeWhatsapp('47 3521-0000', 'BR')).toBe('554735210000');
    expect(normalizeWhatsapp('047 99999-0000', 'BR')).toBe('5547999990000');
  });

  it('aceita o número já com DDI (com ou sem +, ou 00)', () => {
    expect(normalizeWhatsapp('+55 47 99999-0000', 'BR')).toBe('5547999990000');
    expect(normalizeWhatsapp('5547999990000', 'BR')).toBe('5547999990000');
    expect(normalizeWhatsapp('0055 47 99999 0000', 'BR')).toBe('5547999990000');
    expect(normalizeWhatsapp('+1 504 555 0100', 'BR')).toBe('15045550100');
  });

  it('US e AR sem DDI', () => {
    expect(normalizeWhatsapp('(504) 555-0100', 'US')).toBe('15045550100');
    expect(normalizeWhatsapp('11 2345-6789', 'AR')).toBe('5491123456789');
  });

  it('recusa curto, vazio ou de outro país sem DDI', () => {
    expect(normalizeWhatsapp('', 'BR')).toBeNull();
    expect(normalizeWhatsapp('99999-0000', 'BR')).toBeNull();
    expect(normalizeWhatsapp('123456789012', 'BR')).toBeNull();
    expect(normalizeWhatsapp('+55 12', 'BR')).toBeNull();
  });
});

describe('normalizeInstagram', () => {
  it('tira @ e link', () => {
    expect(normalizeInstagram('@pesqueiro.do_jorge')).toBe('pesqueiro.do_jorge');
    expect(normalizeInstagram('https://www.instagram.com/pesqueirodojorge/')).toBe('pesqueirodojorge');
    expect(normalizeInstagram('instagram.com/pesqueirodojorge?igsh=x')).toBe('pesqueirodojorge');
    expect(normalizeInstagram('http://instagram.com/lagoa?x=1')).toBe('lagoa');
  });

  it('recusa caracteres inválidos', () => {
    expect(normalizeInstagram('pesqueiro do jorge')).toBeNull();
    expect(normalizeInstagram('@')).toBeNull();
  });
});

describe('parseCoordinates', () => {
  it('lê o par copiado do Google Maps', () => {
    expect(parseCoordinates('-27.2142, -49.6431')).toEqual({ lat: -27.2142, lng: -49.6431 });
    expect(parseCoordinates('-27.2142 -49.6431')).toEqual({ lat: -27.2142, lng: -49.6431 });
    expect(parseCoordinates('-27,2142; -49,6431')).toEqual({ lat: -27.2142, lng: -49.6431 });
  });

  it('lê de links do Google Maps', () => {
    expect(parseCoordinates('https://www.google.com/maps/@-27.2142,-49.6431,15z')).toEqual({ lat: -27.2142, lng: -49.6431 });
    expect(parseCoordinates('https://maps.google.com/?q=-27.2142,-49.6431')).toEqual({ lat: -27.2142, lng: -49.6431 });
    expect(parseCoordinates('https://www.google.com/maps/dir/?api=1&destination=29.95,-90.07')).toEqual({ lat: 29.95, lng: -90.07 });
  });

  it('recusa fora do mapa, 0,0 e lixo', () => {
    expect(parseCoordinates('95, 10')).toBeNull();
    expect(parseCoordinates('10, 190')).toBeNull();
    expect(parseCoordinates('0, 0')).toBeNull();
    expect(parseCoordinates('Rio do Sul')).toBeNull();
    expect(parseCoordinates('https://maps.app.goo.gl/abc')).toBeNull();
  });

  it('formatCoordinates volta no formato aceito', () => {
    const text = formatCoordinates({ lat: -27.2142, lng: -49.6431 });
    expect(text).toBe('-27.21420, -49.64310');
    expect(parseCoordinates(text)).toEqual({ lat: -27.2142, lng: -49.6431 });
  });
});
