import { describe, expect, it } from 'vitest';

import { MESSAGES, type Messages } from '@/shared/i18n';

import {
  DEFAULT_FISHERY_RANKING_PERIOD,
  FISHERY_EMPTY_TITLE,
  FISHERY_LEADER_LABEL,
  FISHERY_RANKING_PERIODS,
  fisheryBoard,
  hasFisheryRanking,
} from './fishery-board';

const row = (position: number) => ({ position, catchId: `c${position}` });

describe('hasFisheryRanking', () => {
  it('CA-1: todo pesqueiro aprovado tem ranking, Básico ou Parceiro, do dono ou não', () => {
    const basicOfOthers = { status: 'approved', isPartner: false, isMine: false };
    const partnerOfOthers = { status: 'approved', isPartner: true, isMine: false };
    const basicOfMine = { status: 'approved', isPartner: false, isMine: true };
    expect(hasFisheryRanking(basicOfOthers)).toBe(true);
    expect(hasFisheryRanking(partnerOfOthers)).toBe(true);
    expect(hasFisheryRanking(basicOfMine)).toBe(true);
  });

  it('CA-1: em análise ou recusado continua sem ranking (nem para o dono)', () => {
    const pendingOfMine = { status: 'pending', isPartner: true, isMine: true };
    const rejectedOfMine = { status: 'rejected', isPartner: false, isMine: true };
    expect(hasFisheryRanking(pendingOfMine)).toBe(false);
    expect(hasFisheryRanking(rejectedOfMine)).toBe(false);
  });
});

describe('recortes do ranking do pesqueiro', () => {
  it('CA-3: mês é o padrão, com ano e sempre no seletor, nessa ordem', () => {
    expect(DEFAULT_FISHERY_RANKING_PERIOD).toBe('month');
    expect(FISHERY_RANKING_PERIODS).toEqual(['month', 'year', 'all']);
  });

  it('CA-3: "Maior do mês" no destaque do padrão, nos 3 idiomas', () => {
    expect(MESSAGES.pt[FISHERY_LEADER_LABEL.month]).toBe('Maior do mês');
    expect(MESSAGES.es[FISHERY_LEADER_LABEL.month]).toBe('El más grande del mes');
    expect(MESSAGES.en[FISHERY_LEADER_LABEL.month]).toBe('Biggest this month');
  });

  it('CA-3: todo recorte tem rótulo de destaque e título de vazio em pt/es/en', () => {
    for (const period of FISHERY_RANKING_PERIODS) {
      for (const locale of ['pt', 'es', 'en'] as const) {
        expect(MESSAGES[locale][FISHERY_LEADER_LABEL[period] as keyof Messages]).toBeTruthy();
        expect(MESSAGES[locale][FISHERY_EMPTY_TITLE[period] as keyof Messages]).toBeTruthy();
      }
    }
  });
});

describe('textos do Parceiro', () => {
  it('CA-4: a oferta do Parceiro não cita mais o ranking como benefício (pt/es/en)', () => {
    for (const locale of ['pt', 'es', 'en'] as const) {
      expect(MESSAGES[locale]['partner.offer']).not.toMatch(/ranking/i);
    }
  });

  it('CA-4: sai o aviso de "prévia do ranking só no Parceiro"', () => {
    for (const locale of ['pt', 'es', 'en'] as const) {
      expect(Object.keys(MESSAGES[locale])).not.toContain('fishery.rankingPreview');
    }
  });
});

describe('fisheryBoard', () => {
  const base = { signedIn: true, period: 'month' as const, status: 'ready' as const };

  it('CA-1: quem não entrou é convidado a entrar (o ranking exige login)', () => {
    expect(fisheryBoard({ ...base, signedIn: false, status: 'idle', data: null })).toEqual({
      kind: 'signIn',
    });
  });

  it('CA-3: o 1º do recorte fica em destaque no topo e o resto segue na ordem', () => {
    const board = fisheryBoard({
      ...base,
      data: { period: 'month', rows: [row(2), row(1), row(3)] },
    });
    expect(board).toEqual({
      kind: 'ranked',
      period: 'month',
      leader: row(1),
      others: [row(2), row(3)],
    });
  });

  it('CA-3: um só colocado = só o destaque', () => {
    expect(fisheryBoard({ ...base, data: { period: 'month', rows: [row(1)] } })).toEqual({
      kind: 'ranked',
      period: 'month',
      leader: row(1),
      others: [],
    });
  });

  it('CA-3: lista vazia vira o convite para registrar, com o recorte', () => {
    expect(fisheryBoard({ ...base, period: 'year', data: { period: 'year', rows: [] } })).toEqual({
      kind: 'empty',
      period: 'year',
    });
  });

  it('CA-3: ao trocar de recorte, o resultado antigo não aparece com o rótulo novo', () => {
    const stale = { period: 'month' as const, rows: [row(1)] };
    expect(fisheryBoard({ ...base, period: 'year', status: 'loading', data: stale })).toEqual({
      kind: 'loading',
    });
  });

  it('carregando sem dado = esqueleto; erro sem dado = erro; erro com dado mostra o último', () => {
    expect(fisheryBoard({ ...base, status: 'loading', data: null })).toEqual({ kind: 'loading' });
    expect(fisheryBoard({ ...base, status: 'error', data: null })).toEqual({ kind: 'error' });
    expect(
      fisheryBoard({ ...base, status: 'error', data: { period: 'month', rows: [row(1)] } }).kind,
    ).toBe('ranked');
  });
});
