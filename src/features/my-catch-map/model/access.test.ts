import { describe, expect, it } from 'vitest';

import { myMapAccess, shouldLoadPoints } from './access';

describe('myMapAccess (@receita)', () => {
  it('CA-4: Free vê o convite para o Pro no lugar do mapa', () => {
    expect(myMapAccess('free')).toBe('locked');
  });

  it('CA-4: Pro vê o mapa', () => {
    expect(myMapAccess('pro')).toBe('map');
  });
});

describe('shouldLoadPoints', () => {
  it('CA-4: o Free não busca os pontos (só vê o convite)', () => {
    expect(shouldLoadPoints('free', true)).toBe(false);
  });

  it('CA-4: o Pro logado busca os pontos; sem login, ninguém busca', () => {
    expect(shouldLoadPoints('pro', true)).toBe(true);
    expect(shouldLoadPoints('pro', false)).toBe(false);
  });
});
