// T-28 — "Usar minha localização" no registro e na edição (CA-1): estado do ponto da captura.
import { describe, expect, it } from 'vitest';

import { MESSAGES, SUPPORTED_LOCALES } from '@/shared/i18n';

import {
  EMPTY_LOCATION,
  finishLocating,
  formatGeoPoint,
  initialLocation,
  locationToSave,
  removeLocation,
  startLocating,
  toGeoPoint,
  type LocationField,
} from './catch-location';

const saved = (lat: number, lng: number): LocationField => ({
  status: 'saved',
  point: { lat, lng },
});

describe('toGeoPoint', () => {
  it('CA-1: guarda 6 casas decimais (o resto é ruído do GPS)', () => {
    expect(toGeoPoint(-23.98765432, -46.12345678)).toEqual({ lat: -23.987654, lng: -46.123457 });
  });

  it('CA-1: coordenada fora do globo ou que não é número vira "sem ponto" (o banco recusaria)', () => {
    expect(toGeoPoint(90.0001, 0)).toBeNull();
    expect(toGeoPoint(0, -180.0001)).toBeNull();
    expect(toGeoPoint(Number.NaN, 0)).toBeNull();
    expect(toGeoPoint(0, Number.POSITIVE_INFINITY)).toBeNull();
    expect(toGeoPoint(90, -180)).toEqual({ lat: 90, lng: -180 });
  });
});

describe('initialLocation', () => {
  it('CA-1: no registro começa sem ponto (o botão "Usar minha localização" aparece)', () => {
    expect(initialLocation()).toEqual(EMPTY_LOCATION);
    expect(initialLocation({})).toEqual({ status: 'empty', point: null });
  });

  it('CA-1: na edição já mostra "ponto salvo", com o valor exato da captura (não vira mudança)', () => {
    expect(initialLocation({ lat: -23.123456789, lng: -46.5 })).toEqual(
      saved(-23.123456789, -46.5),
    );
  });

  it('CA-1: ponto inválido ou pela metade na captura conta como sem ponto', () => {
    expect(initialLocation({ lat: -23.5 })).toEqual(EMPTY_LOCATION);
    expect(initialLocation({ lat: 120, lng: -47 })).toEqual(EMPTY_LOCATION);
  });
});

describe('pedir a localização', () => {
  it('CA-1: enquanto pede, o botão carrega e o ponto anterior (se havia) fica guardado', () => {
    expect(startLocating(EMPTY_LOCATION)).toEqual({ status: 'locating', point: null });
    expect(startLocating(saved(-1, -2))).toEqual({
      status: 'locating',
      point: { lat: -1, lng: -2 },
    });
  });

  it('CA-1: com a posição, vira "ponto salvo" e sem aviso', () => {
    const { field, notice } = finishLocating(startLocating(EMPTY_LOCATION), {
      status: 'ok',
      lat: -27.2142012345,
      lng: -49.6431098765,
    });
    expect(field).toEqual(saved(-27.214201, -49.64311));
    expect(notice).toBeNull();
  });

  it('CA-1: sem permissão, segue sem ponto e avisa como liberar', () => {
    const { field, notice } = finishLocating(startLocating(EMPTY_LOCATION), { status: 'denied' });
    expect(field).toEqual(EMPTY_LOCATION);
    expect(notice).toBe('register.locationDenied');
  });

  it('CA-1: erro ou tempo esgotado (navegador que ignora o pedido), segue sem ponto e avisa', () => {
    const { field, notice } = finishLocating(startLocating(EMPTY_LOCATION), {
      status: 'unavailable',
    });
    expect(field).toEqual(EMPTY_LOCATION);
    expect(notice).toBe('register.locationUnavailable');
  });

  it('CA-1: posição inválida do aparelho não vira ponto e avisa', () => {
    const { field, notice } = finishLocating(EMPTY_LOCATION, { status: 'ok', lat: 200, lng: 0 });
    expect(field).toEqual(EMPTY_LOCATION);
    expect(notice).toBe('register.locationUnavailable');
  });

  it('CA-1: se falhar quando já havia ponto, o ponto anterior continua salvo', () => {
    const { field } = finishLocating(startLocating(saved(-1, -2)), { status: 'denied' });
    expect(field).toEqual(saved(-1, -2));
  });

  it('CA-1: os avisos existem, traduzidos, nos 3 idiomas', () => {
    for (const locale of SUPPORTED_LOCALES) {
      expect(MESSAGES[locale]['register.locationDenied'], locale).toBeTruthy();
      expect(MESSAGES[locale]['register.locationUnavailable'], locale).toBeTruthy();
    }
    expect(MESSAGES.es['register.locationDenied']).not.toBe(MESSAGES.pt['register.locationDenied']);
    expect(MESSAGES.en['register.locationDenied']).not.toBe(MESSAGES.pt['register.locationDenied']);
  });
});

describe('remover e salvar', () => {
  it('CA-1: "Remover ponto" volta para sem ponto', () => {
    expect(removeLocation()).toEqual(EMPTY_LOCATION);
  });

  it('CA-1: salva só o ponto confirmado (pedindo ainda = o anterior)', () => {
    expect(locationToSave(saved(-1, -2))).toEqual({ lat: -1, lng: -2 });
    expect(locationToSave(EMPTY_LOCATION)).toBeNull();
    expect(locationToSave({ status: 'locating', point: null })).toBeNull();
  });

  it('CA-1: o dono confere o ponto salvo com 5 casas', () => {
    expect(formatGeoPoint({ lat: -23.987654, lng: -46.1 })).toBe('-23.98765, -46.10000');
  });
});
