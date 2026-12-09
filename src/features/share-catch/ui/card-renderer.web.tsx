import { useCallback } from 'react';

import { withTimeout } from '@/shared/lib';

import { CARD_PIXELS, type CardStyle } from '../lib/card-layout';
import { drawShareCard, type CardPhoto } from '../lib/draw-card';
import { deliverWebImage, type WebShareEnv } from '../lib/web-share';
import { shareFileName, type ShareCard, type ShareCardLines } from '../model/share-card';
import type { ShareOutcome } from '../model/share-flow';
import { CARD_STYLE } from './card-style';
import { CARD_JPEG_QUALITY, RENDER_TIMEOUT_MS, type CardRenderer } from './renderer-types';

/** Foto que não carrega nesse prazo vira a silhueta (RNF-3). */
const PHOTO_TIMEOUT_MS = 2500;
/** As fontes já foram carregadas pelo app (expo-font); aqui só se garante que o canvas as tem. */
const FONTS_TIMEOUT_MS = 1000;
/** Tempo para o navegador começar o download antes de liberar o arquivo da memória. */
const REVOKE_AFTER_MS = 30_000;

function loadImage(url: string): Promise<CardPhoto> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    // Com CORS a foto não "suja" o canvas (senão o toBlob falha). Sem CORS, dá erro aqui.
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve({ image: img, width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => reject(new Error('photo_failed'));
    img.src = url;
  });
}

/**
 * Foto da captura para o canvas. A `<img>` da tela foi baixada sem CORS e o cache dela pode não
 * servir para o canvas: na falha, tenta de novo com um parâmetro que fura o cache. Sem foto, o card
 * sai com a silhueta.
 */
async function loadPhoto(url: string): Promise<CardPhoto | null> {
  const attempt = (src: string) =>
    withTimeout(loadImage(src), PHOTO_TIMEOUT_MS, () => new Error('photo_timeout'));
  try {
    return await attempt(url);
  } catch {
    try {
      return await attempt(`${url}${url.includes('?') ? '&' : '?'}card=1`);
    } catch {
      return null;
    }
  }
}

async function loadFonts(style: CardStyle): Promise<void> {
  const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
  if (!fonts) return;
  const families = new Set(Object.values(style.text).map((t) => t.fontFamily));
  await withTimeout(
    Promise.all([...families].map((family) => fonts.load(`16px "${family}"`))),
    FONTS_TIMEOUT_MS,
    () => new Error('fonts_timeout'),
  ).catch(() => undefined);
}

function toJpeg(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('encode_failed'))),
      'image/jpeg',
      CARD_JPEG_QUALITY,
    );
  });
}

async function renderCard(card: ShareCard, lines: ShareCardLines): Promise<File> {
  await loadFonts(CARD_STYLE);
  const photo = card.photoUrl ? await loadPhoto(card.photoUrl) : null;
  const canvas = document.createElement('canvas');
  canvas.width = CARD_PIXELS.width;
  canvas.height = CARD_PIXELS.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas_unavailable');
  ctx.imageSmoothingQuality = 'high';
  drawShareCard(ctx, lines, CARD_STYLE, { makePath: (d) => new Path2D(d), photo });
  const blob = await toJpeg(canvas);
  return new File([blob], shareFileName(card), { type: 'image/jpeg' });
}

function downloadFile(file: File): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), REVOKE_AFTER_MS);
}

function browserShareEnv(): WebShareEnv {
  const nav = globalThis.navigator as Navigator | undefined;
  return {
    canShare: nav?.canShare ? (data) => nav.canShare(data) : undefined,
    share: nav?.share ? (data) => nav.share(data) : undefined,
    download: downloadFile,
  };
}

/**
 * Site (T-19 CA-4): desenha o card num canvas no próprio navegador (sem servidor e sem biblioteca
 * nova) e abre a folha de compartilhar do sistema com o arquivo (Web Share API); onde o navegador
 * não compartilha arquivo, baixa a imagem.
 */
export function useCardRenderer(): CardRenderer<File> {
  const render = useCallback(
    (card: ShareCard, lines: ShareCardLines) =>
      withTimeout(renderCard(card, lines), RENDER_TIMEOUT_MS, () => new Error('render_timeout')),
    [],
  );
  const deliver = useCallback(
    (file: File, title: string): Promise<ShareOutcome> =>
      deliverWebImage(file, browserShareEnv(), title),
    [],
  );
  return { element: null, render, deliver };
}
