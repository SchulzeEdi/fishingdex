/**
 * Gate de admin do painel de tração (mesmo padrão de `admin-catches`/`admin-fisheries`): quem
 * não está em `admins` não vê a entrada no Perfil e, se abrir a rota pelo endereço, vê "Área
 * restrita" sem que os números sejam buscados. O servidor também recusa (`forbidden`).
 */
import type { SessionStatus } from '@/entities/user';
import type { AsyncStatus } from '@/shared/lib';

/** Resultado de `fetchIsAdmin` como a tela o recebe (`useAsync`). */
export interface AdminCheck {
  status: AsyncStatus;
  data: boolean | null;
}

/**
 * - `signIn`: sem sessão → vai para o login;
 * - `checking`: sessão ou checagem de admin ainda carregando;
 * - `denied`: não é admin (inclusive se a checagem falhar: `fetchIsAdmin` devolve `false`);
 * - `allowed`: admin confirmado → busca e mostra os números.
 */
export type AdminGate = 'signIn' | 'checking' | 'denied' | 'allowed';

export function adminGate(session: SessionStatus, check: AdminCheck): AdminGate {
  if (session === 'signedOut') return 'signIn';
  if (session === 'loading' || check.status !== 'ready') {
    return check.status === 'error' ? 'denied' : 'checking';
  }
  return check.data === true ? 'allowed' : 'denied';
}

/** Os números só são pedidos ao servidor depois do admin confirmado. */
export function canLoadTraction(gate: AdminGate): boolean {
  return gate === 'allowed';
}

/** Perfil: as entradas de admin (pesqueiros, capturas e painel) só aparecem para admin. */
export function showsAdminEntries(isAdmin: boolean | null | undefined): boolean {
  return isAdmin === true;
}
