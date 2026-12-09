import type { ReactNode } from 'react';

import type { ShareCard, ShareCardLines } from '../model/share-card';
import type { ShareOutcome } from '../model/share-flow';

/** Prazo total para gerar a imagem; passou disso, a tela avisa e libera o botão. */
export const RENDER_TIMEOUT_MS = 8000;

/** Qualidade do JPEG do card (WhatsApp e Instagram recomprimem; acima disso só pesa mais). */
export const CARD_JPEG_QUALITY = 0.92;

/**
 * Gera e entrega o card. `card-renderer.tsx` (app: react-native-view-shot + expo-sharing) e
 * `card-renderer.web.tsx` (site: canvas + Web Share API) — o Metro escolhe pela plataforma.
 */
export interface CardRenderer<TImage> {
  /** O que precisa estar montado na tela para gerar (o card fora da tela, no app; nada no site). */
  element: ReactNode;
  render: (card: ShareCard, lines: ShareCardLines) => Promise<TImage>;
  deliver: (image: TImage, title: string) => Promise<ShareOutcome>;
}
