import {
  GoogleSignin,
  isErrorWithCode,
  statusCodes,
} from '@react-native-google-signin/google-signin';

import { AppError, getSupabase, toAppError } from '@/shared/api';
import { env } from '@/shared/config';

import { loadUserData } from './session.api';

let configured = false;

/** "Continuar com Google" só aparece com o Client ID configurado no build (CHG-012). */
export function isGoogleSignInEnabled(): boolean {
  return env.googleWebClientId.length > 0;
}

/**
 * Login com Google no Android: seletor de contas nativo → ID token → sessão do Supabase.
 * "cancelled" = a pessoa fechou o seletor (não é erro).
 */
export async function signInWithGoogle(): Promise<'ok' | 'cancelled'> {
  if (!configured) {
    GoogleSignin.configure({ webClientId: env.googleWebClientId });
    configured = true;
  }
  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const result = await GoogleSignin.signIn();
    if (result.type !== 'success') return 'cancelled';
    const token = result.data.idToken;
    if (!token) throw new AppError('unknown', 'Google não devolveu o ID token');
    const { data, error } = await getSupabase().auth.signInWithIdToken({
      provider: 'google',
      token,
    });
    if (error) throw toAppError(error);
    await loadUserData(data.session);
    return 'ok';
  } catch (e) {
    if (
      isErrorWithCode(e) &&
      (e.code === statusCodes.SIGN_IN_CANCELLED || e.code === statusCodes.IN_PROGRESS)
    ) {
      return 'cancelled';
    }
    throw toAppError(e);
  }
}

/** Sai também da conta Google do app (o próximo login mostra o seletor de novo). */
export async function signOutGoogle(): Promise<void> {
  if (!configured) return;
  await GoogleSignin.signOut().catch(() => undefined);
}
