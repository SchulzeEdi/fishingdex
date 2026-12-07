import type { Locale } from '@/shared/i18n';

/** O que fazer com a foto ao salvar a edição (CHG-010). */
export type PhotoEdit = { kind: 'keep' } | { kind: 'remove' } | { kind: 'new'; localUri: string };

/** Compara a foto original (URL pública) com a do formulário (null = tirou; outra = escolheu nova). */
export function resolvePhotoEdit(
  originalUrl: string | null | undefined,
  current: string | null,
): PhotoEdit {
  if (current === (originalUrl ?? null)) return { kind: 'keep' };
  if (current === null) return { kind: 'remove' };
  return { kind: 'new', localUri: current };
}

/** Número para o campo do formulário, com a vírgula do idioma ("45,5" em pt/es). */
export function decimalText(value: number | undefined, locale: Locale): string {
  if (value === undefined) return '';
  const text = String(value);
  return locale === 'en' ? text : text.replace('.', ',');
}
