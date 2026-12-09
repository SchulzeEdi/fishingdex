// T-28 — equipamento (CA-2) e montagem do que vai para o banco no registro e na edição (CA-1/CA-2).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

import { translate } from '@/shared/i18n';

import {
  GEAR_MAX_LENGTH,
  extrasPatch,
  gearInputFrom,
  newCatchExtras,
  validateGear,
} from './catch-extras';

const MIGRATION = fileURLToPath(
  new URL(
    '../../../../supabase/migrations/20261212121000_local_e_equipamento.sql',
    import.meta.url,
  ),
);

describe('validateGear', () => {
  it('CA-2: vara, molinete e linha são opcionais (tudo vazio passa, sem nada para gravar)', () => {
    expect(validateGear({ rod: '', reel: '   ', line: '' })).toEqual({ ok: true, gear: {} });
  });

  it('CA-2: grava sem os espaços das pontas', () => {
    expect(
      validateGear({ rod: ' Vara 1,80 m ', reel: 'Molinete 2500', line: ' multi 0,23 mm' }),
    ).toEqual({
      ok: true,
      gear: { rod: 'Vara 1,80 m', reel: 'Molinete 2500', line: 'multi 0,23 mm' },
    });
  });

  it(`CA-2: até ${GEAR_MAX_LENGTH} caracteres passa; acima, erro no campo com o limite`, () => {
    const max = 'x'.repeat(GEAR_MAX_LENGTH);
    expect(validateGear({ rod: max, reel: max, line: max }).ok).toBe(true);
    const result = validateGear({ rod: `${max}x`, reel: 'ok', line: `${max}y` });
    expect(result).toEqual({
      ok: false,
      errors: {
        rod: { key: 'register.gearTooLong', params: { max: GEAR_MAX_LENGTH } },
        line: { key: 'register.gearTooLong', params: { max: GEAR_MAX_LENGTH } },
      },
    });
    expect(translate('pt', 'register.gearTooLong', { max: GEAR_MAX_LENGTH })).toBe(
      'Use até 60 caracteres',
    );
  });

  it('CA-2: o limite do app é o mesmo do servidor (constraints da migration)', () => {
    const sql = readFileSync(MIGRATION, 'utf8');
    for (const column of ['rod', 'reel', 'line']) {
      expect(sql).toContain(`check (char_length(${column}) <= ${GEAR_MAX_LENGTH})`);
    }
  });

  it('CA-2: na edição os campos vêm preenchidos com o que a captura já tem', () => {
    expect(gearInputFrom({ rod: 'Vara', line: 'Linha' })).toEqual({
      rod: 'Vara',
      reel: '',
      line: 'Linha',
    });
    expect(gearInputFrom()).toEqual({ rod: '', reel: '', line: '' });
  });
});

describe('newCatchExtras (registro)', () => {
  it('CA-1/CA-2: sem ponto e sem equipamento não manda nada a mais', () => {
    expect(newCatchExtras({ point: null, gear: {} })).toEqual({});
  });

  it('CA-1/CA-2: manda lat/lng do ponto salvo e só os campos de equipamento preenchidos', () => {
    expect(
      newCatchExtras({ point: { lat: -23.5, lng: -46.6 }, gear: { rod: 'Vara', line: 'Linha' } }),
    ).toEqual({ lat: -23.5, lng: -46.6, rod: 'Vara', line: 'Linha' });
  });
});

describe('extrasPatch (edição)', () => {
  const original = { lat: -23.5, lng: -46.6, rod: 'Vara', reel: 'Molinete' };

  it('CA-1/CA-2: nada mudou = nada a mais no update', () => {
    expect(
      extrasPatch(original, {
        point: { lat: -23.5, lng: -46.6 },
        gear: { rod: 'Vara', reel: 'Molinete' },
      }),
    ).toEqual({});
  });

  it('CA-1: ponto novo vai com lat e lng juntos', () => {
    expect(extrasPatch({}, { point: { lat: -1, lng: -2 }, gear: {} })).toEqual({
      lat: -1,
      lng: -2,
    });
    expect(
      extrasPatch(original, {
        point: { lat: -23.5, lng: -46.7 },
        gear: { rod: 'Vara', reel: 'Molinete' },
      }),
    ).toEqual({ lat: -23.5, lng: -46.7 });
  });

  it('CA-1: "Remover ponto" apaga lat e lng', () => {
    expect(extrasPatch(original, { point: null, gear: { rod: 'Vara', reel: 'Molinete' } })).toEqual(
      { lat: null, lng: null },
    );
  });

  it('CA-1: sem ponto antes e depois, não mexe no ponto', () => {
    expect(extrasPatch({ rod: 'Vara' }, { point: null, gear: { rod: 'Vara' } })).toEqual({});
  });

  it('CA-2: equipamento trocado vai com o valor novo; apagado vai como null', () => {
    expect(
      extrasPatch(original, {
        point: { lat: -23.5, lng: -46.6 },
        gear: { rod: 'Vara nova', line: 'Linha 0,30' },
      }),
    ).toEqual({ rod: 'Vara nova', reel: null, line: 'Linha 0,30' });
  });
});
