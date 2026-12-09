import { withTimeout } from '@/shared/lib';

import {
  buildShareCard,
  fisheryVisible,
  rankEligible,
  type ShareCard,
  type ShareCardBase,
  type ShareCardExtras,
} from './share-card';

/** Como terminou: folha do sistema aberta, imagem baixada (site), cancelado ou sem suporte. */
export type ShareOutcome = 'shared' | 'downloaded' | 'cancelled' | 'unavailable';

/**
 * Prazo de cada busca extra (posição e pesqueiro). Estourou = o card sai sem ela: o card fica
 * pronto em ≤ 3 s mesmo com sinal fraco (RNF-3).
 */
export const EXTRA_TIMEOUT_MS = 1500;

/** Peças do compartilhamento (injetadas: o aparelho e o site geram e entregam de jeitos diferentes). */
export interface ShareCatchSteps<TImage> {
  /** Conta o toque no servidor (`log_catch_share`). */
  logShare: (catchId: string) => Promise<unknown>;
  /** Posição no ranking geral do mês (só chamada para captura pública com foto). */
  loadMonthRank?: () => Promise<number | null>;
  /** Nome do pesqueiro marcado (só chamada se marcado e com local público). */
  loadFisheryName?: () => Promise<string | null>;
  /** Gera a imagem no próprio aparelho/navegador (sem servidor extra). */
  render: (card: ShareCard) => Promise<TImage>;
  /** Abre a folha de compartilhar do sistema (ou baixa a imagem no site). */
  deliver: (image: TImage, card: ShareCard) => Promise<ShareOutcome>;
}

/** Conta o toque sem esperar e sem deixar a falha atrapalhar (T-19 CA-5). */
function countTap(logShare: (catchId: string) => Promise<unknown>, catchId: string): void {
  Promise.resolve()
    .then(() => logShare(catchId))
    .catch(() => undefined);
}

/** Busca opcional: erro ou demora viram "sem o dado", nunca um compartilhamento que falha. */
async function optional<T>(load: (() => Promise<T | null>) | undefined, ms: number): Promise<T | null> {
  if (!load) return null;
  try {
    return await withTimeout(
      Promise.resolve().then(load),
      ms,
      () => new Error('extra_timeout'),
    );
  } catch {
    return null;
  }
}

/**
 * Um toque em "Compartilhar": conta o toque (CA-5), busca posição/pesqueiro só quando o card pode
 * mostrá-los (CA-2/CA-3), monta os campos com {@link buildShareCard}, gera a imagem e entrega.
 * Erro ao gerar ou entregar sobe para a tela avisar; a contagem nunca impede o resto.
 */
export async function shareCatch<TImage>(
  base: ShareCardBase,
  steps: ShareCatchSteps<TImage>,
  extraTimeoutMs = EXTRA_TIMEOUT_MS,
): Promise<{ outcome: ShareOutcome; card: ShareCard }> {
  const c = base.catch;
  countTap(steps.logShare, c.id);

  const [monthRank, fisheryName] = await Promise.all([
    rankEligible(c) ? optional(steps.loadMonthRank, extraTimeoutMs) : null,
    fisheryVisible(c) ? optional(steps.loadFisheryName, extraTimeoutMs) : null,
  ]);
  const extras: ShareCardExtras = { monthRank, fisheryName };
  const card = buildShareCard(base, extras);
  const image = await steps.render(card);
  const outcome = await steps.deliver(image, card);
  return { outcome, card };
}
