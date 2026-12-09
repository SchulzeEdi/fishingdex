import { describe, expect, it } from 'vitest';

import { AppError } from '@/shared/api';
import { translate } from '@/shared/i18n';

import { SAMPLE_TOTAL, lastTwelveMonths, sampleStats } from './sample';
import {
  HOUR_BANDS,
  MIN_CATCHES_FOR_STATS,
  barPercent,
  bestFishLabel,
  canFetchStats,
  catchCountLabel,
  deviceTimeZone,
  isHourBand,
  isProRequired,
  itemLabel,
  maxCount,
  missingCatches,
  missingLabel,
  monthColumnWidth,
  monthLabel,
  monthLabelEvery,
  showsMonthLabel,
  normalizeTimeZone,
  parseCatchStats,
  speciesLabel,
  statSections,
  statsGate,
  summarize,
  withAllHourBands,
  type CatchStats,
  type StatItem,
} from './stats';

const item = (
  key: string,
  count: number,
  bestCm: number | null = null,
  label: string | null = null,
): StatItem => ({
  key,
  label,
  count,
  bestCm,
  bestKg: null,
  bestSpecies: null,
  bestCatchId: null,
});

/** Resposta da RPC my_catch_stats no formato documentado na migration. */
const rpcResponse = {
  total: 6,
  tz: 'America/Sao_Paulo',
  by_species: [
    {
      key: 'tilapia',
      label: null,
      count: 3,
      best_cm: 45,
      best_kg: 1.8,
      best_species: 'tilapia',
      best_catch_id: 'c1',
    },
    {
      key: 'traira',
      label: null,
      count: 2,
      best_cm: 50,
      best_kg: 2.6,
      best_species: 'traira',
      best_catch_id: 'c5',
    },
  ],
  by_bait: [
    {
      key: 'minhoca',
      label: 'Minhoca',
      count: 2,
      best_cm: 45,
      best_kg: 1.8,
      best_species: 'tilapia',
      best_catch_id: 'c1',
    },
  ],
  by_rod: [],
  by_reel: [],
  by_line: [],
  by_hour: [
    {
      key: 'dawn',
      label: null,
      count: 2,
      best_cm: 45,
      best_kg: null,
      best_species: 'tilapia',
      best_catch_id: 'c1',
    },
    {
      key: 'night',
      label: null,
      count: 3,
      best_cm: 80,
      best_kg: 6,
      best_species: 'dourado',
      best_catch_id: 'c6',
    },
  ],
  by_fishery: [
    {
      key: 'f1',
      label: 'Lagoa Azul',
      count: 2,
      best_cm: 45,
      best_kg: 1.8,
      best_species: 'tilapia',
      best_catch_id: 'c1',
    },
  ],
  by_month: [
    { month: '2026-11', count: 2, best_cm: 45 },
    { month: '2026-12', count: 4, best_cm: 80 },
    { month: '2026-10', count: 0, best_cm: null },
  ],
};

describe('statsGate — mínimo de capturas (CA-3)', () => {
  it('CA-3: Pro com 5 capturas vê os números', () => {
    expect(MIN_CATCHES_FOR_STATS).toBe(5);
    expect(statsGate('pro', 5)).toEqual({ kind: 'ready' });
    expect(statsGate('pro', 42)).toEqual({ kind: 'ready' });
  });

  it('CA-3: Pro com 4 capturas vê que falta 1', () => {
    expect(statsGate('pro', 4)).toEqual({ kind: 'needMore', count: 4, missing: 1 });
  });

  it('CA-3: Pro sem capturas vê que faltam 5', () => {
    expect(statsGate('pro', 0)).toEqual({ kind: 'needMore', count: 0, missing: 5 });
  });

  it('CA-3: contagem inválida conta como zero', () => {
    expect(missingCatches(-3)).toBe(5);
    expect(missingCatches(Number.NaN)).toBe(5);
    expect(missingCatches(2.9)).toBe(3);
    expect(statsGate('pro', Number.NaN)).toEqual({ kind: 'needMore', count: 0, missing: 5 });
  });

  it('CA-3: a mensagem diz quantas faltam, no singular e no plural, nos 3 idiomas', () => {
    expect(missingLabel('pt', 1)).toBe('Falta 1 captura');
    expect(missingLabel('pt', 3)).toBe('Faltam 3 capturas');
    expect(missingLabel('es', 2)).toBe('Faltan 2 capturas');
    expect(missingLabel('en', 1)).toBe('1 more catch to go');
    expect(missingLabel('en', 4)).toBe('4 more catches to go');
  });
});

describe('statsGate — plano (CA-4)', () => {
  it('CA-4: Free vê a prévia com o convite, mesmo com 5 ou mais capturas', () => {
    expect(statsGate('free', 5)).toEqual({ kind: 'locked' });
    expect(statsGate('free', 120)).toEqual({ kind: 'locked' });
  });

  it('CA-4: Free com poucas capturas também vê a prévia (o convite vem antes do mínimo)', () => {
    expect(statsGate('free', 0)).toEqual({ kind: 'locked' });
    expect(statsGate('free', 4)).toEqual({ kind: 'locked' });
  });

  it('CA-4: só o Pro busca os números; o Free nunca chama a RPC', () => {
    expect(canFetchStats('pro')).toBe(true);
    expect(canFetchStats('free')).toBe(false);
  });

  it('CA-4: se o servidor responder pro_required, a tela volta para a prévia', () => {
    expect(isProRequired(new AppError('pro_required'))).toBe(true);
    expect(isProRequired(new AppError('network'))).toBe(false);
    expect(isProRequired(new Error('pro_required'))).toBe(false);
    expect(isProRequired(null)).toBe(false);
  });

  it('CA-4: a prévia usa dados de exemplo coerentes, nunca os do usuário', () => {
    const now = new Date(Date.UTC(2026, 11, 9));
    const sample = sampleStats('pt', now);
    const sum = (items: readonly { count: number }[]) => items.reduce((n, i) => n + i.count, 0);
    expect(sample.total).toBe(SAMPLE_TOTAL);
    expect(sum(sample.bySpecies)).toBe(SAMPLE_TOTAL);
    expect(sum(sample.byBait)).toBe(SAMPLE_TOTAL);
    expect(sum(sample.byHour)).toBe(SAMPLE_TOTAL);
    expect(sum(sample.byMonth)).toBe(SAMPLE_TOTAL);
    expect(sample.byMonth).toHaveLength(12);
    expect(sample.byMonth.at(-1)?.month).toBe('2026-12');
    // Nenhum id de captura real: a prévia não abre captura nenhuma.
    const all = [...sample.bySpecies, ...sample.byBait, ...sample.byHour, ...sample.byFishery];
    expect(all.every((i) => i.bestCatchId === null)).toBe(true);
    expect(sample.byMonth.filter((m) => m.count === 0).every((m) => m.bestCm === null)).toBe(true);
  });

  it('CA-4: a prévia sai no idioma do app', () => {
    expect(sampleStats('pt').byBait.map((b) => b.label)).toEqual([
      'Isca artificial',
      'Minhoca',
      'Camarão',
    ]);
    expect(sampleStats('en').byFishery[0]?.label).toBe('Sample fishing spot');
    expect(sampleStats('es').byBait[1]?.label).toBe('Lombriz');
  });
});

describe('parseCatchStats (borda da RPC, Zod)', () => {
  it('converte o JSON da RPC para o modelo do app', () => {
    const stats = parseCatchStats(rpcResponse);
    expect(stats?.total).toBe(6);
    expect(stats?.tz).toBe('America/Sao_Paulo');
    expect(stats?.bySpecies[0]).toEqual({
      key: 'tilapia',
      label: null,
      count: 3,
      bestCm: 45,
      bestKg: 1.8,
      bestSpecies: 'tilapia',
      bestCatchId: 'c1',
    });
    expect(stats?.byBait[0]?.label).toBe('Minhoca');
    expect(stats?.byFishery[0]?.label).toBe('Lagoa Azul');
    expect(stats?.byMonth[0]).toEqual({ month: '2026-11', count: 2, bestCm: 45 });
  });

  it('listas ausentes ou nulas viram vazias; campos opcionais viram null', () => {
    const stats = parseCatchStats({
      total: 0,
      tz: 'UTC',
      by_species: null,
      by_hour: [{ key: 'dawn', count: 1 }],
    });
    expect(stats?.bySpecies).toEqual([]);
    expect(stats?.byBait).toEqual([]);
    expect(stats?.byMonth).toEqual([]);
    expect(stats?.byHour[0]).toEqual({
      key: 'dawn',
      label: null,
      count: 1,
      bestCm: null,
      bestKg: null,
      bestSpecies: null,
      bestCatchId: null,
    });
  });

  it('formato inesperado devolve null', () => {
    expect(parseCatchStats(null)).toBeNull();
    expect(parseCatchStats('oops')).toBeNull();
    expect(parseCatchStats({ total: -1, tz: 'UTC' })).toBeNull();
    expect(parseCatchStats({ total: 1.5, tz: 'UTC' })).toBeNull();
    expect(parseCatchStats({ ...rpcResponse, by_bait: [{ key: '', count: 1 }] })).toBeNull();
    expect(parseCatchStats({ ...rpcResponse, by_month: [{ month: 'nov', count: 1 }] })).toBeNull();
  });
});

describe('agregações', () => {
  it('as 6 faixas de horário saem na ordem do dia, com zero nas vazias', () => {
    const bands = withAllHourBands([item('night', 3, 80), item('dawn', 2, 45)]);
    expect(bands.map((b) => b.key)).toEqual([...HOUR_BANDS]);
    expect(bands.map((b) => b.count)).toEqual([0, 2, 0, 0, 0, 3]);
    expect(bands[0]?.bestCm).toBeNull();
  });

  it('isHourBand reconhece só as faixas da RPC', () => {
    expect(isHourBand('dusk')).toBe(true);
    expect(isHourBand('noon')).toBe(false);
  });

  it('barras proporcionais ao maior valor, sem sumir quando há captura', () => {
    expect(maxCount([item('a', 2), item('b', 8), item('c', 0)])).toBe(8);
    expect(maxCount([])).toBe(0);
    expect(barPercent(8, 8)).toBe(100);
    expect(barPercent(4, 8)).toBe(50);
    expect(barPercent(1, 100)).toBe(4);
    expect(barPercent(0, 8)).toBe(0);
    expect(barPercent(3, 0)).toBe(0);
    expect(barPercent(12, 8)).toBe(100);
  });

  it('resumo: maior peixe, isca que mais deu e melhor horário', () => {
    const stats = parseCatchStats(rpcResponse) as CatchStats;
    const summary = summarize(stats);
    expect(summary.total).toBe(6);
    expect(summary.species).toBe(2);
    expect(summary.biggest?.key).toBe('traira');
    expect(summary.topBait?.key).toBe('minhoca');
    expect(summary.bestHour?.key).toBe('night');
  });

  it('resumo de quem ainda não tem dados', () => {
    const empty = parseCatchStats({ total: 0, tz: 'UTC' }) as CatchStats;
    expect(summarize(empty)).toEqual({
      total: 0,
      species: 0,
      biggest: null,
      topBait: null,
      bestHour: null,
    });
  });

  it('empate na quantidade: o grupo do maior peixe vem primeiro no destaque', () => {
    const stats = parseCatchStats({
      total: 4,
      tz: 'UTC',
      by_bait: [
        { key: 'milho', label: 'Milho', count: 2, best_cm: 30 },
        { key: 'massa', label: 'Massa', count: 2, best_cm: 41 },
      ],
    }) as CatchStats;
    expect(summarize(stats).topBait?.key).toBe('massa');
  });
});

describe('formatadores', () => {
  it('rótulo do grupo: espécie e horário traduzidos; isca e pesqueiro como vieram', () => {
    expect(itemLabel('species', item('tilapia', 1), 'pt')).toBe('Tilápia');
    expect(itemLabel('species', item('tilapia', 1), 'en')).toBe('Nile tilapia');
    expect(itemLabel('hour', item('dawn', 1), 'pt')).toBe('Amanhecer (4–8h)');
    expect(itemLabel('hour', item('dusk', 1), 'en')).toBe('Evening (4–8 pm)');
    expect(itemLabel('hour', item('noon', 1), 'pt')).toBe('noon');
    expect(itemLabel('bait', item('minhoca', 1, null, 'Minhoca'), 'en')).toBe('Minhoca');
    expect(itemLabel('fishery', item('f1', 1, null, 'Lagoa Azul'), 'es')).toBe('Lagoa Azul');
    expect(itemLabel('reel', item('molinete 2000', 1), 'pt')).toBe('molinete 2000');
    expect(speciesLabel('peixe-inventado', 'pt')).toBe('peixe-inventado');
  });

  it('maior peixe com e sem peso, na notação do idioma', () => {
    expect(bestFishLabel('pt', { bestCm: 45.5, bestKg: 1.8 })).toBe('45,5 cm · 1,8 kg');
    expect(bestFishLabel('en', { bestCm: 45.5, bestKg: 1.8 })).toBe('45.5 cm · 1.8 kg');
    expect(bestFishLabel('pt', { bestCm: 30, bestKg: null })).toBe('30 cm');
    expect(bestFishLabel('pt', { bestCm: null, bestKg: null })).toBeNull();
  });

  it('quantidade no singular e no plural', () => {
    expect(catchCountLabel('pt', 1)).toBe('1 captura');
    expect(catchCountLabel('pt', 0)).toBe('0 capturas');
    expect(catchCountLabel('en', 7)).toBe('7 catches');
  });

  it('mês abreviado no idioma do app', () => {
    expect(monthLabel('pt', '2026-02')).toBe('fev');
    expect(monthLabel('es', '2026-01')).toBe('ene');
    expect(monthLabel('en', '2026-12')).toBe('Dec');
    expect(monthLabel('pt', '2026-13')).toBe('2026-13');
  });

  it('12 meses até hoje, virando o ano', () => {
    const months = lastTwelveMonths(new Date(Date.UTC(2026, 1, 15)));
    expect(months).toHaveLength(12);
    expect(months[0]).toBe('2025-03');
    expect(months[11]).toBe('2026-02');
  });
});

describe('gráfico por mês em telas estreitas', () => {
  // Largura do gráfico = tela − margens da tela (2×16) − padding e borda do card (2×17).
  const chart = (screen: number) => screen - 32 - 34;
  const GAP = 4;
  const MIN = 24;

  it('em 320–360 pt o rótulo sai a cada 2 meses; em telas largas, em todos', () => {
    expect(monthLabelEvery(chart(320), 12, GAP, MIN)).toBe(2);
    expect(monthLabelEvery(chart(360), 12, GAP, MIN)).toBe(2);
    expect(monthLabelEvery(chart(480), 12, GAP, MIN)).toBe(1);
  });

  it('antes de medir (largura 0) mostra todos', () => {
    expect(monthLabelEvery(0, 12, GAP, MIN)).toBe(1);
    expect(monthColumnWidth(0, 12, GAP)).toBe(0);
    expect(monthColumnWidth(100, 0, GAP)).toBe(0);
  });

  it('largura da coluna desconta os espaços entre colunas', () => {
    expect(monthColumnWidth(chart(320), 12, GAP)).toBeCloseTo(17.5);
    expect(monthColumnWidth(10, 12, GAP)).toBe(0);
  });

  it('a cada 2 meses, conta a partir do mês atual (a última coluna sempre tem rótulo)', () => {
    const shown = Array.from({ length: 12 }, (_, i) => showsMonthLabel(i, 12, 2));
    expect(shown.at(-1)).toBe(true);
    expect(shown.filter(Boolean)).toHaveLength(6);
    expect(shown[0]).toBe(false);
    expect(Array.from({ length: 12 }, (_, i) => showsMonthLabel(i, 12, 1)).every(Boolean)).toBe(
      true,
    );
  });
});

describe('fuso do aparelho', () => {
  it('aceita só nome IANA (mesma regra da RPC)', () => {
    expect(normalizeTimeZone('America/Sao_Paulo')).toBe('America/Sao_Paulo');
    expect(normalizeTimeZone(' America/Argentina/Buenos_Aires ')).toBe(
      'America/Argentina/Buenos_Aires',
    );
    expect(normalizeTimeZone('UTC')).toBe('UTC');
    expect(normalizeTimeZone('Etc/GMT+3')).toBe('Etc/GMT+3');
    expect(normalizeTimeZone('+03')).toBeNull();
    expect(normalizeTimeZone('UTC+3')).toBeNull();
    expect(normalizeTimeZone('')).toBeNull();
    expect(normalizeTimeZone(undefined)).toBeNull();
    expect(normalizeTimeZone(`America/${'x'.repeat(70)}`)).toBeNull();
  });

  it('lê o fuso do motor JS (ou null)', () => {
    const tz = deviceTimeZone();
    expect(tz === null || normalizeTimeZone(tz) === tz).toBe(true);
  });
});

// T-28: com a vara, o molinete e a linha anotados no registro, os cards de equipamento aparecem.
describe('T-28 — cards de equipamento nas estatísticas (CA-5)', () => {
  const withGear = {
    ...rpcResponse,
    by_rod: [
      {
        key: 'vara 1,80 m',
        label: 'Vara 1,80 m',
        count: 2,
        best_cm: 45,
        best_kg: 1.8,
        best_species: 'tilapia',
        best_catch_id: 'c1',
      },
    ],
    by_reel: [
      {
        key: 'molinete 2000',
        label: 'Molinete 2000',
        count: 2,
        best_cm: 45,
        best_kg: null,
        best_species: 'tilapia',
        best_catch_id: 'c1',
      },
    ],
    by_line: [
      {
        key: '0,30 mm',
        label: '0,30 mm',
        count: 1,
        best_cm: 45,
        best_kg: null,
        best_species: 'tilapia',
        best_catch_id: 'c1',
      },
    ],
  };

  it('CA-5: com dados de equipamento, mostra os cards de vara, molinete/carretilha e linha', () => {
    const stats = parseCatchStats(withGear)!;
    const sections = statSections(stats);
    expect(sections.map((s) => s.dimension)).toEqual([
      'species',
      'bait',
      'hour',
      'fishery',
      'rod',
      'reel',
      'line',
    ]);
    const rod = sections.find((s) => s.dimension === 'rod')!;
    expect(rod.title).toBe('stats.byRod');
    expect(itemLabel('rod', rod.items[0]!, 'pt')).toBe('Vara 1,80 m');
    expect(sections.find((s) => s.dimension === 'reel')!.title).toBe('stats.byReel');
    expect(sections.find((s) => s.dimension === 'line')!.title).toBe('stats.byLine');
  });

  it('CA-5: sem equipamento anotado, os cards de equipamento não aparecem (nem vazios)', () => {
    const sections = statSections(parseCatchStats(rpcResponse)!);
    expect(sections.map((s) => s.dimension)).toEqual(['species', 'bait', 'hour', 'fishery']);
  });

  it('CA-5: a prévia do Free continua curta (isca e horário)', () => {
    const sections = statSections(parseCatchStats(withGear)!, true);
    expect(sections.map((s) => s.dimension)).toEqual(['bait', 'hour']);
  });

  it('CA-5: o convite do Pro volta a citar equipamento, nos 3 idiomas', () => {
    expect(translate('pt', 'stats.lockedMessage')).toMatch(/equipamento/);
    expect(translate('es', 'stats.lockedMessage')).toMatch(/equipo/);
    expect(translate('en', 'stats.lockedMessage')).toMatch(/gear/);
  });
});
