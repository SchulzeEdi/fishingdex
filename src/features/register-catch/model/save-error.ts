import type { AppErrorCode } from '@/shared/api';
import type { Messages } from '@/shared/i18n';

/**
 * Anti-spam do servidor (RNF-1, T-13): no máximo 20 capturas nas últimas 24 h, Free ou Pro. Não é
 * cota de plano (D-16); o número só aparece no aviso de `daily_limit_reached`.
 */
export const DAILY_CATCH_LIMIT = 20;

/** Aviso mostrado quando salvar a captura falha (o que não vira erro de campo). */
export interface SaveErrorAlert {
  title: keyof Messages;
  message: keyof Messages;
  /** Parâmetros da mensagem (ex.: `{max}` do teto diário). */
  params?: Record<string, number>;
  /** Recarregar as capturas do usuário: a gravação pode ter acontecido mesmo com o erro. */
  reloadCatches: boolean;
}

const MESSAGE: Partial<Record<AppErrorCode, keyof Messages>> = {
  banned: 'register.banned',
  network: 'error.network',
  save_timeout: 'register.saveUnconfirmed',
  photo_too_large: 'error.photo_too_large',
  photo_unsupported: 'error.photo_unsupported',
  daily_limit_reached: 'register.dailyLimit',
  // Banco ainda com a cota antiga (até a release da Fase A, T-16): aviso simples, sem paywall.
  free_limit_reached: 'register.tryLater',
};

const PARAMS: Partial<Record<AppErrorCode, Record<string, number>>> = {
  daily_limit_reached: { max: DAILY_CATCH_LIMIT },
};

/**
 * Título, mensagem e recarga para o erro ao salvar (BUG-001). No `save_timeout` o servidor pode ter
 * gravado depois do prazo: a mensagem pede para conferir o diário antes de tentar de novo (evita
 * captura duplicada) e as capturas são recarregadas.
 */
export function saveErrorAlert(code: AppErrorCode, editing: boolean): SaveErrorAlert {
  const params = PARAMS[code];
  return {
    title: code === 'network' ? 'error.offlineTitle' : editing ? 'catch.edit' : 'catch.register',
    message: MESSAGE[code] ?? 'error.unknown',
    ...(params ? { params } : {}),
    reloadCatches: code === 'save_timeout',
  };
}
