// Configuração pública do app (embutida no build). EXPO_PUBLIC_* é visível no app por design:
// a chave publicável do Supabase só dá o que o RLS permite. Valores em eas.json (builds) e
// .env (desenvolvimento local).
export const env = {
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL ?? '',
  supabaseKey: process.env.EXPO_PUBLIC_SUPABASE_KEY ?? '',
  /** Chave pública do SDK do RevenueCat para Android (goog_...). Vazia = compra de demonstração. */
  revenueCatAndroidKey: process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY ?? '',
  /** Chave pública do RevenueCat para iOS (appl_...). Vazia = Pro só pelo app Android. */
  revenueCatIosKey: process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY ?? '',
  /** Blocos de anúncio do AdMob (ca-app-pub-.../...). Vazios = blocos de TESTE do Google. */
  admobNativeId: process.env.EXPO_PUBLIC_ADMOB_NATIVE_ID ?? '',
  admobBannerId: process.env.EXPO_PUBLIC_ADMOB_BANNER_ID ?? '',
  admobRewardedId: process.env.EXPO_PUBLIC_ADMOB_REWARDED_ID ?? '',
  /** Client ID "Web" do OAuth do Google (CHG-012). Vazio = botão "Continuar com Google" escondido. */
  googleWebClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '',
  /**
   * Push no aparelho (CHG-014). Só "true" depois do Firebase configurado (google-services.json no
   * app + chave FCM no EAS); senão o app nem pede a permissão nem mostra a chave no Perfil.
   */
  pushEnabled: process.env.EXPO_PUBLIC_PUSH_ENABLED === 'true',
  /** DSN do Sentry (relatório de travamentos, CHG-013). Vazio = desligado. */
  sentryDsn: process.env.EXPO_PUBLIC_SENTRY_DSN ?? '',
  /** Links de pagamento do plano Parceiro no Stripe (CHG-015) e portal do cliente. Vazios = sem botão. */
  partnerMonthlyUrl: process.env.EXPO_PUBLIC_PARTNER_MONTHLY_URL ?? '',
  partnerYearlyUrl: process.env.EXPO_PUBLIC_PARTNER_YEARLY_URL ?? '',
  partnerPortalUrl: process.env.EXPO_PUBLIC_PARTNER_PORTAL_URL ?? '',
};

export function isBackendConfigured(): boolean {
  return env.supabaseUrl.startsWith('https://') && env.supabaseKey.length > 20;
}
