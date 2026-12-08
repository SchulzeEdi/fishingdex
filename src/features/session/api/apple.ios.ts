import * as AppleAuthentication from 'expo-apple-authentication';

import { AppError, getSupabase, toAppError } from '@/shared/api';

import { loadUserData } from './session.api';

/** "Entrar com Apple" no iPhone (exigência da App Store quando há login com Google). */
export async function isAppleSignInAvailable(): Promise<boolean> {
  return AppleAuthentication.isAvailableAsync();
}

/** Apple → identity token → sessão do Supabase. "cancelled" = a pessoa fechou a janela. */
export async function signInWithApple(): Promise<'ok' | 'cancelled'> {
  try {
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
    });
    if (!credential.identityToken) throw new AppError('unknown', 'Apple não devolveu o token');
    const { data, error } = await getSupabase().auth.signInWithIdToken({
      provider: 'apple',
      token: credential.identityToken,
    });
    if (error) throw toAppError(error);
    // A Apple só manda o nome na primeira vez: guarda no perfil.
    const name = [credential.fullName?.givenName, credential.fullName?.familyName]
      .filter(Boolean)
      .join(' ');
    if (name && data.user) {
      await getSupabase()
        .from('users')
        .update({ name: name.slice(0, 40) })
        .eq('id', data.user.id);
    }
    await loadUserData(data.session);
    return 'ok';
  } catch (e) {
    if ((e as { code?: string }).code === 'ERR_REQUEST_CANCELED') return 'cancelled';
    throw toAppError(e);
  }
}
