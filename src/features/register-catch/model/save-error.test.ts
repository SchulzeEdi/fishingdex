import { describe, expect, it } from 'vitest';

import { toAppError } from '@/shared/api';
import { SUPPORTED_LOCALES, translate } from '@/shared/i18n';

import { DAILY_CATCH_LIMIT, saveErrorAlert } from './save-error';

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

  it('CA-2: teto diário (daily_limit_reached) vira aviso claro com o máximo de 20 em 24 h', () => {
    expect(DAILY_CATCH_LIMIT).toBe(20);
    expect(saveErrorAlert('daily_limit_reached', false)).toEqual({
      title: 'catch.register',
      message: 'register.dailyLimit',
      params: { max: DAILY_CATCH_LIMIT },
      reloadCatches: false,
    });
  });

  it('CA-2: a mensagem do teto diário existe e é clara em pt, es e en', () => {
    expect(translate('pt', 'register.dailyLimit', { max: DAILY_CATCH_LIMIT })).toBe(
      'Você registrou 20 capturas nas últimas 24 horas, o máximo permitido. Espere um pouco para registrar a próxima.',
    );
    expect(translate('es', 'register.dailyLimit', { max: DAILY_CATCH_LIMIT })).toBe(
      'Registraste 20 capturas en las últimas 24 horas, el máximo permitido. Espera un poco para registrar la próxima.',
    );
    expect(translate('en', 'register.dailyLimit', { max: DAILY_CATCH_LIMIT })).toBe(
      "You've logged 20 catches in the last 24 hours, the most allowed. Wait a bit to log the next one.",
    );
  });

  it('CA-2: o servidor reconhece daily_limit_reached pela mensagem do banco', () => {
    expect(toAppError({ message: 'daily_limit_reached', code: 'P0001' }).code).toBe(
      'daily_limit_reached',
    );
  });

  it('CA-2: cota antiga (free_limit_reached, banco antes da T-16) vira aviso simples, sem paywall de cota', () => {
    const alert = saveErrorAlert('free_limit_reached', false);
    expect(alert).toEqual({
      title: 'catch.register',
      message: 'register.tryLater',
      reloadCatches: false,
    });
    for (const locale of SUPPORTED_LOCALES) {
      const text = translate(locale, alert.message);
      expect(text, locale).toBeTruthy();
      expect(text, locale).not.toMatch(/\bpro\b|limit|límite|grátis|gratis|free/i);
    }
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
