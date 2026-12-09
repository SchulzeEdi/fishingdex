// Desenho do card num canvas 2D — usado no site, onde não há react-native-view-shot. Sem DOM aqui:
// o contexto, o Path2D e a foto entram por parâmetro (testável em Node com um contexto falso).

import { BRAND_MARK } from '../config/brand-mark';
import type { ShareCardLines } from '../model/share-card';
import {
  CARD_POINTS,
  CARD_SCALE,
  cardLayout,
  coverCrop,
  fitText,
  shapeToPath,
  type CardIcon,
  type CardStyle,
  type CardTextStyle,
} from './card-layout';

/** O que o desenho usa do `CanvasRenderingContext2D`. */
export interface CardCanvas {
  fillStyle: string | CanvasGradient | CanvasPattern;
  strokeStyle: string | CanvasGradient | CanvasPattern;
  lineWidth: number;
  lineCap: CanvasLineCap;
  lineJoin: CanvasLineJoin;
  font: string;
  textAlign: CanvasTextAlign;
  textBaseline: CanvasTextBaseline;
  save(): void;
  restore(): void;
  scale(x: number, y: number): void;
  translate(x: number, y: number): void;
  fillRect(x: number, y: number, width: number, height: number): void;
  fill(path: Path2D, fillRule?: CanvasFillRule): void;
  stroke(path: Path2D): void;
  clip(path: Path2D): void;
  drawImage(
    image: CanvasImageSource,
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    dx: number,
    dy: number,
    dw: number,
    dh: number,
  ): void;
  fillText(text: string, x: number, y: number): void;
  measureText(text: string): { width: number };
}

export interface CardPhoto {
  image: CanvasImageSource;
  width: number;
  height: number;
}

export interface DrawCardDeps {
  /** `new Path2D(d)` no navegador. */
  makePath: (d: string) => Path2D;
  /** Foto já carregada (com CORS); null = silhueta no lugar. */
  photo: CardPhoto | null;
}

/** Fonte menor aceitável antes de cortar o texto com "…". */
const MIN_FONT_RATIO = 0.7;
/** Onde fica a linha de base numa linha de texto (fração da altura da linha). */
const BASELINE_RATIO = 0.8;

const fontOf = (style: CardTextStyle, size = style.fontSize) =>
  `${size}px "${style.fontFamily}", sans-serif`;

function roundedRect(
  deps: DrawCardDeps,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): Path2D {
  return deps.makePath(shapeToPath({ kind: 'rect', x, y, width, height, rx: radius }));
}

function drawIcon(
  ctx: CardCanvas,
  deps: DrawCardDeps,
  icon: CardIcon,
  box: { x: number; y: number; width: number; height: number },
  color: string,
  stroke: number,
): void {
  const [, , viewWidth = 24, viewHeight = 24] = icon.viewBox.split(' ').map(Number);
  ctx.save();
  ctx.translate(box.x, box.y);
  ctx.scale(box.width / viewWidth, box.height / viewHeight);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const shape of icon.shapes) {
    const path = deps.makePath(shapeToPath(shape));
    if (icon.paint === 'stroke') {
      ctx.strokeStyle = color;
      ctx.lineWidth = shape.kind === 'path' && shape.strokeWidth ? shape.strokeWidth : stroke;
      ctx.stroke(path);
    } else {
      ctx.fillStyle = color;
      ctx.fill(path);
    }
  }
  ctx.restore();
}

function drawMark(ctx: CardCanvas, deps: DrawCardDeps, style: CardStyle, x: number, y: number) {
  const { viewBox, fish, waves, waveStroke, prize } = BRAND_MARK;
  const k = style.iconSize.mark / viewBox.size;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  ctx.translate(-viewBox.x, -viewBox.y);
  for (const p of fish) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(p.scale, p.scale);
    ctx.fillStyle = style.colors.markFish;
    ctx.fill(deps.makePath(p.d), p.evenOdd ? 'evenodd' : 'nonzero');
    ctx.restore();
  }
  for (const p of waves) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(p.scale, p.scale);
    ctx.strokeStyle = style.colors.markWave;
    ctx.lineWidth = waveStroke;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke(deps.makePath(p.d));
    ctx.restore();
  }
  ctx.fillStyle = style.colors.markPrize;
  ctx.fill(deps.makePath(shapeToPath({ kind: 'circle', ...prize })));
  ctx.restore();
}

/** Escreve numa linha, cabendo na largura (reduz a fonte e, no limite, corta com "…"). */
function drawFittedText(
  ctx: CardCanvas,
  text: string,
  style: CardTextStyle,
  x: number,
  y: number,
  maxWidth: number,
): number {
  const measure = (value: string, size: number) => {
    ctx.font = fontOf(style, size);
    return ctx.measureText(value).width;
  };
  const fitted = fitText(text, maxWidth, style.fontSize, Math.round(style.fontSize * MIN_FONT_RATIO), measure);
  ctx.font = fontOf(style, fitted.size);
  ctx.fillText(fitted.text, x, y);
  return ctx.measureText(fitted.text).width;
}

/**
 * Desenha o card inteiro em 1080 × 1350 px (o contexto deve ter esse tamanho). Mostra só o que vem
 * em `lines` — os campos já filtrados por `buildShareCard` (local privado nunca chega aqui).
 */
export function drawShareCard(
  ctx: CardCanvas,
  lines: ShareCardLines,
  style: CardStyle,
  deps: DrawCardDeps,
): void {
  const { colors, space, text } = style;
  const layout = cardLayout(lines, style);
  const { photo, footer } = layout;
  const contentWidth = photo.width;

  ctx.save();
  ctx.scale(CARD_SCALE, CARD_SCALE);
  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, CARD_POINTS.width, CARD_POINTS.height);

  // Foto (a estrela): cobre a caixa com cantos arredondados; sem foto, a silhueta do design system.
  ctx.save();
  ctx.clip(roundedRect(deps, photo.x, photo.y, photo.width, photo.height, style.radius.photo));
  ctx.fillStyle = colors.photoBackground;
  ctx.fillRect(photo.x, photo.y, photo.width, photo.height);
  if (deps.photo) {
    const crop = coverCrop(deps.photo.width, deps.photo.height, photo.width, photo.height);
    ctx.drawImage(deps.photo.image, crop.sx, crop.sy, crop.sw, crop.sh, photo.x, photo.y, photo.width, photo.height);
  } else {
    const [, , vw = 64, vh = 40] = style.icons.silhouette.viewBox.split(' ').map(Number);
    const width = photo.width * style.silhouetteWidth;
    const height = (width * vh) / vw;
    drawIcon(
      ctx,
      deps,
      style.icons.silhouette,
      { x: photo.x + (photo.width - width) / 2, y: photo.y + (photo.height - height) / 2, width, height },
      colors.silhouette,
      style.iconStroke,
    );
  }
  ctx.restore();

  // Selo do ranking do mês (laranja = competição, só aqui).
  if (lines.rank) {
    const height = text.rank.lineHeight + space.xs * 2;
    ctx.font = fontOf(text.rank);
    const labelWidth = ctx.measureText(lines.rank).width;
    const width = space.md + style.iconSize.rank + space.xs + labelWidth + space.md;
    const x = photo.x + space.md;
    const y = photo.y + space.md;
    ctx.fillStyle = colors.rankBackground;
    ctx.fill(roundedRect(deps, x, y, width, height, Math.min(style.radius.pill, height / 2)));
    const iconY = y + (height - style.iconSize.rank) / 2;
    drawIcon(
      ctx,
      deps,
      style.icons.trophy,
      { x: x + space.md, y: iconY, width: style.iconSize.rank, height: style.iconSize.rank },
      colors.rankText,
      style.iconStroke,
    );
    ctx.fillStyle = colors.rankText;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = fontOf(text.rank);
    ctx.fillText(lines.rank, x + space.md + style.iconSize.rank + space.xs, y + height / 2);
  }

  // Dados: espécie, tamanho (+ peso), pescador e pesqueiro/local.
  ctx.textAlign = 'left';
  for (const row of layout.rows) {
    const middle = row.y + row.height / 2;
    if (row.kind === 'species') {
      ctx.fillStyle = colors.text;
      ctx.textBaseline = 'middle';
      drawFittedText(ctx, lines.species, text.species, photo.x, middle, contentWidth);
    } else if (row.kind === 'size') {
      const baseline = row.y + row.height * BASELINE_RATIO;
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = colors.text;
      const sizeWidth = drawFittedText(ctx, lines.size, text.size, photo.x, baseline, contentWidth);
      if (lines.weight) {
        ctx.fillStyle = colors.textMuted;
        const x = photo.x + sizeWidth + space.sm;
        drawFittedText(ctx, lines.weight, text.weight, x, baseline, contentWidth - sizeWidth - space.sm);
      }
    } else {
      const value = row.kind === 'angler' ? lines.angler : lines.location;
      if (!value) continue;
      const icon = row.kind === 'angler' ? style.icons.user : style.icons.pin;
      const size = style.iconSize.meta;
      drawIcon(ctx, deps, icon, { x: photo.x, y: middle - size / 2, width: size, height: size }, colors.accent, style.iconStroke);
      ctx.fillStyle = colors.textMuted;
      ctx.textBaseline = 'middle';
      const x = photo.x + size + space.sm;
      drawFittedText(ctx, value, text.meta, x, middle, contentWidth - size - space.sm);
    }
  }

  // Rodapé: marca + "fishingdex" à esquerda, "fishingdex.app" à direita.
  ctx.fillStyle = colors.divider;
  ctx.fillRect(footer.x, footer.y, footer.width, 1);
  const middle = footer.y + footer.height / 2;
  const mark = style.iconSize.mark;
  drawMark(ctx, deps, style, space.lg, middle - mark / 2);
  ctx.textBaseline = 'middle';
  ctx.fillStyle = colors.text;
  ctx.textAlign = 'left';
  ctx.font = fontOf(text.brand);
  ctx.fillText(lines.brand, space.lg + mark + space.sm, middle);
  ctx.fillStyle = colors.accent;
  ctx.textAlign = 'right';
  ctx.font = fontOf(text.site);
  ctx.fillText(lines.site, CARD_POINTS.width - space.lg, middle);

  ctx.restore();
}
