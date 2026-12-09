// Geometria do card de compartilhar. O card é desenhado numa grade de 360 × 450 pontos (a largura
// de um celular, onde os tokens do design system valem 1:1) e sai ampliado 3× em 1080 × 1350 px —
// retrato 4:5, o formato do feed do Instagram (no WhatsApp também abre inteiro).

import type { ShareCardLines } from '../model/share-card';

export const CARD_PIXELS = { width: 1080, height: 1350 } as const;
export const CARD_POINTS = { width: 360, height: 450 } as const;
/** Pontos → pixels da imagem final. */
export const CARD_SCALE = CARD_PIXELS.width / CARD_POINTS.width;

export interface CardTextStyle {
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  letterSpacing?: number;
}

export type CardIconShape =
  | { kind: 'path'; d: string; strokeWidth?: number }
  | { kind: 'circle'; cx: number; cy: number; r: number }
  | { kind: 'rect'; x: number; y: number; width: number; height: number; rx: number };

/** Mesmo formato dos ícones do UI kit (`ICONS` em shared/ui). */
export interface CardIcon {
  viewBox: string;
  paint: 'stroke' | 'fill';
  shapes: readonly CardIconShape[];
}

/**
 * Tudo que o desenho usa do design system, já resolvido (cores, espaços, raios e tipos em pontos).
 * Montado em `ui/card-style.ts` a partir dos tokens; aqui só o formato, para o desenho não depender
 * do React Native.
 */
export interface CardStyle {
  colors: {
    background: string;
    text: string;
    textMuted: string;
    accent: string;
    rankBackground: string;
    rankText: string;
    photoBackground: string;
    silhouette: string;
    divider: string;
    markFish: string;
    markWave: string;
    markPrize: string;
  };
  space: { xs: number; sm: number; md: number; lg: number };
  radius: { photo: number; pill: number };
  text: {
    species: CardTextStyle;
    size: CardTextStyle;
    weight: CardTextStyle;
    meta: CardTextStyle;
    rank: CardTextStyle;
    brand: CardTextStyle;
    site: CardTextStyle;
  };
  /** Lado dos ícones: linha de dados, selo do ranking e marca. */
  iconSize: { meta: number; rank: number; mark: number };
  /** Traço dos ícones na grade 24 do design system. */
  iconStroke: number;
  /** Largura da silhueta no lugar da foto ausente (fração da largura da foto). */
  silhouetteWidth: number;
  icons: { user: CardIcon; pin: CardIcon; trophy: CardIcon; silhouette: CardIcon };
}

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CardLayout {
  photo: Box;
  /** Topo de cada linha do bloco de dados (na ordem em que aparecem). */
  rows: { kind: 'species' | 'size' | 'angler' | 'location'; y: number; height: number }[];
  footer: Box;
}

/**
 * Posições do card (em pontos), as mesmas do `ShareCardView` do app: foto no alto ocupando o que
 * sobra, dados embaixo e o rodapé com a marca. Linha ausente (sem pescador/pesqueiro) devolve o espaço
 * para a foto.
 */
export function cardLayout(lines: ShareCardLines, style: CardStyle): CardLayout {
  const { lg, md, xs } = style.space;
  const { text } = style;
  const footerHeight = md * 2 + Math.max(style.iconSize.mark, text.brand.lineHeight);
  const footer: Box = {
    x: 0,
    y: CARD_POINTS.height - footerHeight,
    width: CARD_POINTS.width,
    height: footerHeight,
  };

  const kinds: CardLayout['rows'][number]['kind'][] = ['species', 'size'];
  if (lines.angler) kinds.push('angler');
  if (lines.location) kinds.push('location');
  const heightOf = (kind: (typeof kinds)[number]) =>
    kind === 'species'
      ? text.species.lineHeight
      : kind === 'size'
        ? text.size.lineHeight
        : Math.max(text.meta.lineHeight, style.iconSize.meta);
  const rowsHeight = kinds.reduce((sum, k) => sum + heightOf(k), 0) + xs * (kinds.length - 1);
  const infoHeight = lg + rowsHeight + lg;

  const photo: Box = {
    x: lg,
    y: lg,
    width: CARD_POINTS.width - lg * 2,
    height: footer.y - infoHeight - lg,
  };

  let y = photo.y + photo.height + lg;
  const rows = kinds.map((kind) => {
    const row = { kind, y, height: heightOf(kind) };
    y += row.height + xs;
    return row;
  });
  return { photo, rows, footer };
}

/** Recorte da imagem que cobre a caixa sem distorcer (o `resizeMode="cover"` do app). */
export function coverCrop(
  imageWidth: number,
  imageHeight: number,
  boxWidth: number,
  boxHeight: number,
): { sx: number; sy: number; sw: number; sh: number } {
  const scale = Math.max(boxWidth / imageWidth, boxHeight / imageHeight);
  const sw = boxWidth / scale;
  const sh = boxHeight / scale;
  return { sx: (imageWidth - sw) / 2, sy: (imageHeight - sh) / 2, sw, sh };
}

/**
 * Cabe o texto na largura: reduz a fonte até `minSize` e, se ainda não couber, corta com "…".
 * `measure(text, size)` devolve a largura desenhada.
 */
export function fitText(
  text: string,
  maxWidth: number,
  size: number,
  minSize: number,
  measure: (text: string, size: number) => number,
): { text: string; size: number } {
  let current = size;
  while (current > minSize && measure(text, current) > maxWidth) current -= 1;
  if (measure(text, current) <= maxWidth) return { text, size: current };
  const chars = Array.from(text);
  while (chars.length > 1 && measure(`${chars.join('').trimEnd()}…`, current) > maxWidth) chars.pop();
  return { text: `${chars.join('').trimEnd()}…`, size: current };
}

/** Forma de ícone do design system em dados de path SVG (o canvas desenha com `Path2D`). */
export function shapeToPath(shape: CardIconShape): string {
  switch (shape.kind) {
    case 'path':
      return shape.d;
    case 'circle': {
      const { cx, cy, r } = shape;
      return `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0z`;
    }
    case 'rect': {
      const { x, y, width: w, height: h } = shape;
      const r = Math.min(shape.rx, w / 2, h / 2);
      return (
        `M${x + r} ${y}h${w - r * 2}a${r} ${r} 0 0 1 ${r} ${r}v${h - r * 2}` +
        `a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - r * 2)}a${r} ${r} 0 0 1 ${-r} ${-r}` +
        `v${-(h - r * 2)}a${r} ${r} 0 0 1 ${r} ${-r}z`
      );
    }
  }
}
