import { getSupabase, toAppError } from '@/shared/api';
import { env } from '@/shared/config';

/** "Continuar com Google" só aparece com o Client ID configurado no build (CHG-012). */
export function isGoogleSignInEnabled(): boolean {
  return env.googleWebClientId.length > 0;
}

/**
 * Login com Google no site: vai para a página do Google e volta em /auth com ?code=... — o
 * cliente do Supabase troca pela sessão (detectSessionInUrl + PKCE) ao recarregar.
 */
export async function signInWithGoogle(): Promise<'ok' | 'cancelled'> {
  const { error } = await getSupabase().auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: `${window.location.origin}/auth` },
  });
  if (error) throw toAppError(error);
  return 'ok';
}

export async function signOutGoogle(): Promise<void> {}
