// Fora do iPhone não há "Entrar com Apple" (o arquivo apple.ios.ts tem a versão do iOS).
export async function isAppleSignInAvailable(): Promise<boolean> {
  return false;
}

export async function signInWithApple(): Promise<'ok' | 'cancelled'> {
  return 'cancelled';
}
