import type { AppErrorCode } from '@/shared/api';
import type { Messages } from '@/shared/i18n';

/** Aviso mostrado quando salvar a captura falha (o que não vira erro de campo nem paywall). */
export interface SaveErrorAlert {
  title: keyof Messages;
  message: keyof Messages;
  /** Recarregar as capturas do usuário: a gravação pode ter acontecido mesmo com o erro. */
  reloadCatches: boolean;
}

const MESSAGE: Partial<Record<AppErrorCode, keyof Messages>> = {
  banned: 'register.banned',
  network: 'error.network',
  save_timeout: 'register.saveUnconfirmed',
  photo_too_large: 'error.photo_too_large',
  photo_unsupported: 'error.photo_unsupported',
};

/**
 * Título, mensagem e recarga para o erro ao salvar (BUG-001). No `save_timeout` o servidor pode ter
 * gravado depois do prazo: a mensagem pede para conferir o diário antes de tentar de novo (evita
 * captura duplicada) e as capturas são recarregadas.
 */
export function saveErrorAlert(code: AppErrorCode, editing: boolean): SaveErrorAlert {
  return {
    title: code === 'network' ? 'error.offlineTitle' : editing ? 'catch.edit' : 'catch.register',
    message: MESSAGE[code] ?? 'error.unknown',
    reloadCatches: code === 'save_timeout',
  };
}
