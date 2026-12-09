import { describe, expect, it } from 'vitest';

import { saveErrorAlert } from './save-error';

describe('saveErrorAlert', () => {
  it('tempo de gravação esgotado: não dá para confirmar, pede para conferir o diário e recarrega', () => {
    expect(saveErrorAlert('save_timeout', false)).toEqual({
      title: 'catch.register',
      message: 'register.saveUnconfirmed',
      reloadCatches: true,
    });
  });

  it('sem conexão: título de conexão, sem recarregar', () => {
    expect(saveErrorAlert('network', false)).toEqual({
      title: 'error.offlineTitle',
      message: 'error.network',
      reloadCatches: false,
    });
  });

  it('foto recusada e conta suspensa têm mensagem própria', () => {
    expect(saveErrorAlert('photo_too_large', false).message).toBe('error.photo_too_large');
    expect(saveErrorAlert('photo_unsupported', false).message).toBe('error.photo_unsupported');
    expect(saveErrorAlert('banned', false).message).toBe('register.banned');
  });

  it('o resto cai no erro genérico, com o título da tela (registrar ou editar)', () => {
    expect(saveErrorAlert('unknown', false)).toEqual({
      title: 'catch.register',
      message: 'error.unknown',
      reloadCatches: false,
    });
    expect(saveErrorAlert('unknown', true).title).toBe('catch.edit');
  });
});
