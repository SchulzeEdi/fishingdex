import type { ReactNode } from 'react';

import type { ShareCard, ShareCardLines, ShareCatch } from '../model/share-card';
import type { ShareOutcome } from '../model/share-flow';

/** Prazo total para gerar a imagem; passou disso, a tela avisa e libera o botão. */
export const RENDER_TIMEOUT_MS = 8000;

/** Qualidade do JPEG do card (WhatsApp e Instagram recomprimem; acima disso só pesa mais). */
export const CARD_JPEG_QUALITY = 0.92;

/**
 * Gera e entrega o card. `card-renderer.tsx` (app: react-native-view-shot + expo-sharing) e
 * `card-renderer.web.tsx` (site: canvas + Web Share API) — o Metro escolhe pela plataforma.
 */
export interface CardRenderer<TImage, TPrep> {
  /** O que precisa estar montado na tela para gerar (o card fora da tela, no app; nada no site). */
  element: ReactNode;
  /** Começa no toque, junto com as buscas extras: baixa a foto (e as fontes, no site). */
  prepare: (c: ShareCatch) => Promise<TPrep | null>;
  /** `prepared` null = preparo falhou ou estourou o prazo: gera com a silhueta. */
  render: (card: ShareCard, lines: ShareCardLines, prepared: TPrep | null) => Promise<TImage>;
  deliver: (image: TImage, title: string) => Promise<ShareOutcome>;
}
