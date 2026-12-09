import { withTimeout } from '@/shared/lib';

import {
  buildShareCard,
  fisheryVisible,
  rankEligible,
  type ShareCard,
  type ShareCardBase,
  type ShareCardExtras,
  type ShareCatch,
} from './share-card';

/** Como terminou: folha do sistema aberta, imagem baixada (site), cancelado ou sem suporte. */
export type ShareOutcome = 'shared' | 'downloaded' | 'cancelled' | 'unavailable';

/**
 * Orçamento de cada busca extra (posição e pesqueiro). Estourou = o card sai sem ela.
 */
export const EXTRA_TIMEOUT_MS = 1500;

/**
 * Orçamento do preparo da imagem (baixar a foto e, no site, garantir as fontes). Corre junto com as
 * buscas extras, então o card começa a ser desenhado em no máximo 2,5 s depois do toque e fica
 * pronto em ≤ 3 s mesmo com sinal fraco (RNF-3). Estourou = card com a silhueta no lugar da foto.
 */
export const PREPARE_TIMEOUT_MS = 2500;

export interface ShareTimeouts {
  extraMs: number;
  prepareMs: number;
}

const DEFAULT_TIMEOUTS: ShareTimeouts = {
  extraMs: EXTRA_TIMEOUT_MS,
  prepareMs: PREPARE_TIMEOUT_MS,
};

/** Peças do compartilhamento (injetadas: o aparelho e o site geram e entregam de jeitos diferentes). */
export interface ShareCatchSteps<TImage, TPrep = unknown> {
  /** Conta o toque no servidor (`log_catch_share`). */
  logShare: (catchId: string) => Promise<unknown>;
  /** Posição no ranking geral do mês (só chamada para captura pública com foto). */
  loadMonthRank?: () => Promise<number | null>;
  /** Nome do pesqueiro marcado (só chamada se marcado e com local público). */
  loadFisheryName?: () => Promise<string | null>;
  /**
   * Prepara o que a imagem precisa (baixar a foto, fontes), começando no toque, em paralelo com as
   * buscas extras. null (erro ou prazo estourado) = gerar mesmo assim, com a silhueta.
   */
  prepare?: (c: ShareCatch) => Promise<TPrep | null>;
  /** Gera a imagem no próprio aparelho/navegador (sem servidor extra). */
  render: (card: ShareCard, prepared: TPrep | null) => Promise<TImage>;
  /** Abre a folha de compartilhar do sistema (ou baixa a imagem no site). */
  deliver: (image: TImage, card: ShareCard) => Promise<ShareOutcome>;
}

/** Conta o toque sem esperar e sem deixar a falha atrapalhar (T-19 CA-5). */
function countTap(logShare: (catchId: string) => Promise<unknown>, catchId: string): void {
  Promise.resolve()
    .then(() => logShare(catchId))
    .catch(() => undefined);
}

/** Passo opcional: erro ou demora viram null, nunca um compartilhamento que falha. */
async function optional<T>(load: (() => Promise<T | null>) | undefined, ms: number): Promise<T | null> {
  if (!load) return null;
  try {
    return await withTimeout(
      Promise.resolve().then(load),
      ms,
      () => new Error('step_timeout'),
    );
  } catch {
    return null;
  }
}

/**
 * Um toque em "Compartilhar": conta o toque (CA-5) e, ao mesmo tempo, prepara a foto e busca
 * posição/pesqueiro só quando o card pode mostrá-los (CA-2/CA-3); depois monta os campos com
 * {@link buildShareCard}, gera a imagem e entrega. Erro ao gerar ou entregar sobe para a tela
 * avisar; a contagem nunca impede o resto.
 */
export async function shareCatch<TImage, TPrep = unknown>(
  base: ShareCardBase,
  steps: ShareCatchSteps<TImage, TPrep>,
  timeouts: ShareTimeouts = DEFAULT_TIMEOUTS,
): Promise<{ outcome: ShareOutcome; card: ShareCard }> {
  const c = base.catch;
  countTap(steps.logShare, c.id);

  const prepare = steps.prepare;
  const [prepared, monthRank, fisheryName] = await Promise.all([
    optional(prepare ? () => prepare(c) : undefined, timeouts.prepareMs),
    rankEligible(c) ? optional(steps.loadMonthRank, timeouts.extraMs) : null,
    fisheryVisible(c) ? optional(steps.loadFisheryName, timeouts.extraMs) : null,
  ]);
  const extras: ShareCardExtras = { monthRank, fisheryName };
  const card = buildShareCard(base, extras);
  const image = await steps.render(card, prepared);
  const outcome = await steps.deliver(image, card);
  return { outcome, card };
}
