import { describe, expect, it } from 'vitest';

import { adminGate, canLoadTraction, showsAdminEntries } from './access';

describe('gate de admin do painel de tração', () => {
  it('CA-2: não-admin não vê a entrada no Perfil (nem enquanto a checagem carrega)', () => {
    expect(showsAdminEntries(false)).toBe(false);
    expect(showsAdminEntries(null)).toBe(false);
    expect(showsAdminEntries(undefined)).toBe(false);
    expect(showsAdminEntries(true)).toBe(true);
  });

  it('CA-2: não-admin que abre a rota vê "Área restrita" e os números não são buscados', () => {
    const gate = adminGate('signedIn', { status: 'ready', data: false });
    expect(gate).toBe('denied');
    expect(canLoadTraction(gate)).toBe(false);
  });

  it('CA-2: checagem que falha nega o acesso (nunca libera por engano)', () => {
    expect(adminGate('signedIn', { status: 'error', data: null })).toBe('denied');
    expect(adminGate('signedIn', { status: 'ready', data: null })).toBe('denied');
  });

  it('CA-2: sem sessão vai para o login; carregando não mostra nem nega', () => {
    expect(adminGate('signedOut', { status: 'idle', data: null })).toBe('signIn');
    expect(adminGate('loading', { status: 'idle', data: null })).toBe('checking');
    expect(adminGate('signedIn', { status: 'loading', data: null })).toBe('checking');
    expect(canLoadTraction('checking')).toBe(false);
    expect(canLoadTraction('signIn')).toBe(false);
  });

  it('CA-2: só o admin confirmado abre o painel', () => {
    const gate = adminGate('signedIn', { status: 'ready', data: true });
    expect(gate).toBe('allowed');
    expect(canLoadTraction(gate)).toBe(true);
  });
});
