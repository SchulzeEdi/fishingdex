import { describe, expect, it } from 'vitest';

import { translate } from '@/shared/i18n';

import { buildShareCard, shareCardLines, type ShareCardLines, type ShareCatch } from '../model/share-card';
import {
  CARD_PIXELS,
  CARD_POINTS,
  CARD_SCALE,
  cardLayout,
  coverCrop,
  fitText,
  shapeToPath,
  type CardIcon,
  type CardStyle,
} from './card-layout';
import { drawShareCard, type CardCanvas, type CardPhoto } from './draw-card';

const stroke = (d: string): CardIcon => ({ viewBox: '0 0 24 24', paint: 'stroke', shapes: [{ kind: 'path', d }] });

// Espelho dos tokens usados em ui/card-style.ts (o desenho recebe o estilo pronto).
const style: CardStyle = {
  colors: {
    background: '#0e4d5c',
    text: '#ffffff',
    textMuted: '#9db3b3',
    accent: '#21c0a8',
    rankBackground: '#ff7a1a',
    rankText: '#221200',
    photoBackground: '#13303a',
    silhouette: '#5b8390',
    divider: '#1e3d47',
    markFish: '#f7f5f0',
    markWave: '#21c0a8',
    markPrize: '#ff7a1a',
  },
  space: { xs: 4, sm: 8, md: 12, lg: 16 },
  radius: { photo: 16, pill: 9999 },
  text: {
    species: { fontFamily: 'Sora_700Bold', fontSize: 30, lineHeight: 36 },
    size: { fontFamily: 'Sora_700Bold', fontSize: 48, lineHeight: 52 },
    weight: { fontFamily: 'Sora_700Bold', fontSize: 18, lineHeight: 24 },
    meta: { fontFamily: 'Inter_500Medium', fontSize: 14, lineHeight: 20 },
    rank: { fontFamily: 'Inter_600SemiBold', fontSize: 14, lineHeight: 20 },
    brand: { fontFamily: 'Sora_700Bold', fontSize: 18, lineHeight: 24 },
    site: { fontFamily: 'Inter_600SemiBold', fontSize: 14, lineHeight: 20 },
  },
  iconSize: { meta: 18, rank: 14, mark: 24 },
  iconStroke: 1.75,
  silhouetteWidth: 0.3,
  icons: {
    user: {
      viewBox: '0 0 24 24',
      paint: 'stroke',
      shapes: [{ kind: 'circle', cx: 12, cy: 8, r: 4 }, { kind: 'path', d: 'M4 20c1.5-3.5 4.5-5 8-5s6.5 1.5 8 5' }],
    },
    pin: stroke('M12 21s-6-5.6-6-11a6 6 0 0 1 12 0c0 5.4-6 11-6 11z'),
    trophy: stroke('M8 4h8v5a4 4 0 0 1-8 0z'),
    silhouette: {
      viewBox: '0 0 64 40',
      paint: 'fill',
      shapes: [{ kind: 'path', d: 'M2 21C9 9 28 4 42 13.5L58 4v34l-16-9.5C28 38 9 33 2 21z' }],
    },
  },
};

/** Contexto 2D falso: registra o que foi escrito e desenhado. */
function fakeCanvas() {
  const texts: { text: string; font: string; fill: string }[] = [];
  const images: number[][] = [];
  const fills: string[] = [];
  const ctx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    save() {},
    restore() {},
    scale() {},
    translate() {},
    fillRect() {
      fills.push(String(ctx.fillStyle));
    },
    fill() {
      fills.push(String(ctx.fillStyle));
    },
    stroke() {},
    clip() {},
    drawImage(_img: unknown, ...args: number[]) {
      images.push(args);
    },
    fillText(text: string) {
      texts.push({ text, font: ctx.font, fill: String(ctx.fillStyle) });
    },
    measureText(text: string) {
      const size = Number(/^(\d+)px/.exec(ctx.font)?.[1] ?? 10);
      return { width: text.length * size * 0.55 };
    },
  };
  return { ctx: ctx as unknown as CardCanvas, texts, images, fills };
}

const paths: string[] = [];
const makePath = (d: string) => {
  paths.push(d);
  return { d } as unknown as Path2D;
};

// Com o local digitado (como vem do diário): o desenho nunca pode escrevê-lo.
const entry = {
  id: 'c1',
  speciesId: 'tucunare-azul',
  sizeCm: 62.5,
  weightKg: 3.4,
  isPrivate: false,
  photoUrl: 'https://x/p.jpg',
  place: 'Rio Araguaia, GO',
  fisheryId: 'f1',
};

const linesFor = (c: Partial<ShareCatch>, extras = {}) =>
  shareCardLines(
    buildShareCard(
      { catch: { ...entry, ...c } as ShareCatch, speciesName: 'Tucunaré-azul', anglerName: 'Ederson' },
      extras,
    ),
    'pt',
    (k, p) => translate('pt', k, p),
  );

const photo: CardPhoto = { image: {} as CanvasImageSource, width: 4000, height: 3000 };

describe('drawShareCard', () => {
  it('CA-2: escreve espécie, tamanho, peso, pescador, pesqueiro, posição, marca e fishingdex.app', () => {
    const { ctx, texts, images, fills } = fakeCanvas();
    const lines = linesFor({}, { monthRank: 3, fisheryName: 'Pesqueiro do Jorge' });
    drawShareCard(ctx, lines, style, { makePath, photo });
    const written = texts.map((t) => t.text);
    expect(written).toEqual(
      expect.arrayContaining([
        'Tucunaré-azul',
        '62,5 cm',
        '3,4 kg',
        'Ederson',
        'Pesqueiro do Jorge',
        '3º no ranking do mês',
        'fishingdex',
        'fishingdex.app',
      ]),
    );
    // O local digitado nunca é escrito (só o pesqueiro marcado).
    expect(written.join('|')).not.toContain('Araguaia');
    // A foto entra no card, e o laranja do ranking aparece só no selo.
    expect(images).toHaveLength(1);
    expect(fills).toContain('#ff7a1a');
    // Marca escrita em Sora (fonte do design system).
    expect(texts.find((t) => t.text === 'fishingdex')?.font).toContain('Sora_700Bold');
  });

  it('CA-3: card de local privado não escreve local nem pesqueiro (nem posição)', () => {
    const { ctx, texts } = fakeCanvas();
    const lines = linesFor({ isPrivate: true }, { monthRank: 1, fisheryName: 'Pesqueiro do Jorge' });
    drawShareCard(ctx, lines, style, { makePath, photo });
    const all = texts.map((t) => t.text).join('|');
    expect(all).not.toContain('Jorge');
    expect(all).not.toContain('Araguaia');
    expect(all).not.toContain('ranking');
    expect(all).toContain('fishingdex.app');
  });

  it('sem foto desenha a silhueta no lugar; sem posição não há selo laranja', () => {
    const { ctx, images, fills } = fakeCanvas();
    paths.length = 0;
    drawShareCard(ctx, linesFor({ photoUrl: null }), style, { makePath, photo: null });
    expect(images).toHaveLength(0);
    expect(paths).toContain('M2 21C9 9 28 4 42 13.5L58 4v34l-16-9.5C28 38 9 33 2 21z');
    expect(fills.filter((f) => f === style.colors.rankBackground)).toHaveLength(1); // só o prêmio da marca
  });

  it('texto longo cabe: reduz a fonte e corta com reticências', () => {
    const { ctx, texts } = fakeCanvas();
    const long: ShareCardLines = {
      ...linesFor({}),
      species: 'Tucunaré-açu-de-três-listras-do-rio-Negro-e-afluentes',
    };
    drawShareCard(ctx, long, style, { makePath, photo });
    const species = texts.find((t) => t.text.startsWith('Tucunaré'));
    expect(species?.text.endsWith('…')).toBe(true);
    expect(species?.font).toMatch(/^21px/); // 70% de 30
  });
});

describe('cardLayout', () => {
  it('ocupa os 360 × 450 pontos: foto no alto, dados, rodapé de 48 pontos no fim', () => {
    const layout = cardLayout(linesFor({}, { fisheryName: 'P' }), style);
    expect(layout.footer).toEqual({ x: 0, y: 402, width: 360, height: 48 });
    expect(layout.photo.x).toBe(16);
    expect(layout.photo.width).toBe(328);
    expect(layout.rows.map((r) => r.kind)).toEqual(['species', 'size', 'angler', 'location']);
    const last = layout.rows[layout.rows.length - 1]!;
    expect(last.y + last.height + style.space.lg).toBe(layout.footer.y);
  });

  it('linha ausente devolve o espaço para a foto', () => {
    const full = cardLayout(linesFor({}, { fisheryName: 'P' }), style);
    const lean = cardLayout(linesFor({ fisheryId: undefined }), style);
    expect(lean.rows.map((r) => r.kind)).toEqual(['species', 'size', 'angler']);
    expect(lean.photo.height).toBe(full.photo.height + 20 + 4);
  });

  it('a imagem final tem 1080 × 1350 px (4:5)', () => {
    expect(CARD_PIXELS).toEqual({ width: 1080, height: 1350 });
    expect(CARD_POINTS.width * CARD_SCALE).toBe(1080);
    expect(CARD_POINTS.height * CARD_SCALE).toBe(1350);
  });
});

describe('coverCrop', () => {
  it('corta as sobras sem distorcer (paisagem e retrato)', () => {
    expect(coverCrop(4000, 3000, 328, 164)).toEqual({ sx: 0, sy: 500, sw: 4000, sh: 2000 });
    expect(coverCrop(3000, 4000, 300, 300)).toEqual({ sx: 0, sy: 500, sw: 3000, sh: 3000 });
  });
});

describe('fitText', () => {
  const measure = (text: string, size: number) => text.length * size;

  it('mantém o que cabe', () => {
    expect(fitText('abc', 100, 10, 7, measure)).toEqual({ text: 'abc', size: 10 });
  });

  it('reduz a fonte antes de cortar', () => {
    expect(fitText('abcdefghij', 80, 10, 7, measure)).toEqual({ text: 'abcdefghij', size: 8 });
  });

  it('no tamanho mínimo, corta com reticências', () => {
    expect(fitText('abcdefghijklmnop', 70, 10, 7, measure)).toEqual({ text: 'abcdefghi…', size: 7 });
  });
});

describe('shapeToPath', () => {
  it('converte círculo e retângulo arredondado em path', () => {
    expect(shapeToPath({ kind: 'path', d: 'M0 0' })).toBe('M0 0');
    expect(shapeToPath({ kind: 'circle', cx: 12, cy: 8, r: 4 })).toBe('M8 8a4 4 0 1 0 8 0a4 4 0 1 0 -8 0z');
    expect(shapeToPath({ kind: 'rect', x: 0, y: 0, width: 10, height: 4, rx: 9999 })).toBe(
      'M2 0h6a2 2 0 0 1 2 2v0a2 2 0 0 1 -2 2h-6a2 2 0 0 1 -2 -2v0a2 2 0 0 1 2 -2z',
    );
  });
});
