import { beforeEach, describe, expect, it } from 'vitest';

import {
  dayZeroStore,
  dayZeroToSince,
  daysSinceDayZero,
  formatDayZero,
  loadDayZero,
  parseDayZero,
  setDayZero,
} from './day-zero';

// Datas locais (o dia 0 é o dia do calendário do admin).
const now = new Date(2026, 11, 20, 15, 30);

describe('dia 0 do painel', () => {
  it('CA-1: vazio = desde sempre', () => {
    expect(parseDayZero('', 'pt', now)).toEqual({ ok: true, day: null });
    expect(parseDayZero('   ', 'en', now)).toEqual({ ok: true, day: null });
    expect(dayZeroToSince(null)).toBeNull();
  });

  it('CA-1: lê dd/mm/aaaa em pt/es, mm/dd/aaaa em en e aaaa-mm-dd em qualquer idioma', () => {
    expect(parseDayZero('15/12/2026', 'pt', now)).toEqual({ ok: true, day: '2026-12-15' });
    expect(parseDayZero('5.12.2026', 'es', now)).toEqual({ ok: true, day: '2026-12-05' });
    expect(parseDayZero('12/15/2026', 'en', now)).toEqual({ ok: true, day: '2026-12-15' });
    expect(parseDayZero('2026-12-15', 'en', now)).toEqual({ ok: true, day: '2026-12-15' });
    expect(parseDayZero('2026-12-15', 'pt', now)).toEqual({ ok: true, day: '2026-12-15' });
  });

  it('recusa data que não existe, texto solto e data no futuro', () => {
    expect(parseDayZero('31/02/2026', 'pt', now)).toEqual({ ok: false, error: 'invalid' });
    expect(parseDayZero('15/12/2026', 'en', now)).toEqual({ ok: false, error: 'invalid' });
    expect(parseDayZero('ontem', 'pt', now)).toEqual({ ok: false, error: 'invalid' });
    expect(parseDayZero('21/12/2026', 'pt', now)).toEqual({ ok: false, error: 'future' });
    // O próprio dia de hoje vale.
    expect(parseDayZero('20/12/2026', 'pt', now)).toEqual({ ok: true, day: '2026-12-20' });
  });

  it('mostra o dia salvo no formato do idioma', () => {
    expect(formatDayZero('2026-12-05', 'pt')).toBe('05/12/2026');
    expect(formatDayZero('2026-12-05', 'es')).toBe('05/12/2026');
    expect(formatDayZero('2026-12-05', 'en')).toBe('12/05/2026');
    expect(formatDayZero(null, 'pt')).toBe('');
    expect(formatDayZero('lixo', 'pt')).toBe('');
  });

  it('CA-1: p_since = meia-noite do dia 0 no fuso do aparelho; valor salvo inválido = sempre', () => {
    expect(dayZeroToSince('2026-12-15')).toBe(new Date(2026, 11, 15).toISOString());
    expect(dayZeroToSince('2026-13-01')).toBeNull();
  });

  it('conta os dias desde o dia 0 (o próprio dia 0 = 0)', () => {
    expect(daysSinceDayZero('2026-12-20', now)).toBe(0);
    expect(daysSinceDayZero('2026-12-15', now)).toBe(5);
    expect(daysSinceDayZero('2026-10-21', now)).toBe(60);
    expect(daysSinceDayZero(null, now)).toBeNull();
  });
});

describe('dia 0 salvo no aparelho', () => {
  beforeEach(async () => {
    await dayZeroStore.reset();
  });

  it('guarda a escolha e ignora valor inválido', async () => {
    await loadDayZero();
    expect(dayZeroStore.isHydrated()).toBe(true);
    setDayZero('2026-12-15');
    expect(dayZeroStore.getState().day).toBe('2026-12-15');
    setDayZero('2026-12-15');
    expect(dayZeroStore.getState().day).toBe('2026-12-15');
    setDayZero('15/12/2026');
    expect(dayZeroStore.getState().day).toBeNull();
    setDayZero('2026-12-01');
    setDayZero(null);
    expect(dayZeroStore.getState().day).toBeNull();
    await loadDayZero();
  });
});
