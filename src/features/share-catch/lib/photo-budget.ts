/**
 * Quanto tempo dar a uma tentativa de baixar a foto, dentro do orçamento do preparo (RNF-3).
 * A primeira usa o que sobra; a nova tentativa (foto que falhou rápido, ex.: cache sem CORS no
 * site) só acontece se ainda sobrar pelo menos `minRetryMs` — senão o card sai com a silhueta e o
 * gesto do toque não expira antes de abrir a folha de compartilhar.
 * Devolve 0 para "não tentar".
 */
export function photoAttemptMs(remainingMs: number, minRetryMs: number, isRetry: boolean): number {
  if (remainingMs <= 0) return 0;
  if (isRetry && remainingMs < minRetryMs) return 0;
  return remainingMs;
}
