/**
 * Largura de cada célula da grade da Coleção, em pixels. Largura explícita em vez de flex + % porque
 * as células encolheram a quase zero num celular real (BUG-005). Usa a largura medida da lista e,
 * antes da primeira medição, a da tela; nunca passa da coluna de conteúdo.
 */
export function dexCellWidth({
  listWidth,
  windowWidth,
  contentMax,
  horizontalPadding,
  columns,
}: {
  listWidth: number;
  windowWidth: number;
  contentMax: number;
  horizontalPadding: number;
  columns: number;
}): number {
  const available =
    Math.min(listWidth > 0 ? listWidth : windowWidth, contentMax) - 2 * horizontalPadding;
  return Math.max(0, Math.floor(available / Math.max(1, columns)));
}
