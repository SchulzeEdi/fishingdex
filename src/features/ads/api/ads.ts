import mobileAds, { AdsConsent, MaxAdContentRating, TestIds } from 'react-native-google-mobile-ads';

import { env } from '@/shared/config';

import { setAdsReady } from '../model/ads-store';

/** Blocos de anúncio: os do AdMob do build, ou os de TESTE do Google. */
export const adUnits = {
  native: env.admobNativeId || TestIds.NATIVE,
  banner: env.admobBannerId || TestIds.ADAPTIVE_BANNER,
  rewarded: env.admobRewardedId || TestIds.REWARDED,
};

let started: Promise<void> | null = null;

/**
 * Consentimento (UMP do Google — exigido para quem está na Europa/Reino Unido) e só depois o
 * SDK, como manda a política do AdMob. Falhar aqui só desliga os anúncios; o app segue.
 */
export function initAds(): Promise<void> {
  started ??= (async () => {
    try {
      await AdsConsent.requestInfoUpdate();
      await AdsConsent.loadAndShowConsentFormIfRequired();
    } catch {
      // Sem rede/formulário: segue com o que o SDK permitir.
    }
    const { canRequestAds } = await AdsConsent.getConsentInfo();
    if (!canRequestAds) return;
    await mobileAds().setRequestConfiguration({
      maxAdContentRating: MaxAdContentRating.T,
      tagForChildDirectedTreatment: false,
    });
    await mobileAds().initialize();
    setAdsReady(true);
  })().catch(() => setAdsReady(false));
  return started;
}
