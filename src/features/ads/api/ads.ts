import mobileAds, {
  AdsConsent,
  AdsConsentPrivacyOptionsRequirementStatus,
  MaxAdContentRating,
  TestIds,
  type AdsConsentInfo,
} from 'react-native-google-mobile-ads';

import { env } from '@/shared/config';

import { setAdsReady, setPrivacyOptionsRequired } from '../model/ads-store';

/**
 * Blocos de anúncio: os do AdMob do build, ou os de TESTE do Google. Sem vídeo recompensado desde a
 * 1.2.0 (D-16, T-17): o bloco "premiado" do AdMob só segue em uso pelos apps 1.0/1.1.
 */
export const adUnits = {
  native: env.admobNativeId || TestIds.NATIVE,
  banner: env.admobBannerId || TestIds.ADAPTIVE_BANNER,
};

let started: Promise<void> | null = null;

/** Com consentimento, liga o SDK; e mostra o botão de privacidade onde o Google exige. */
async function applyConsent(info: AdsConsentInfo): Promise<void> {
  setPrivacyOptionsRequired(
    info.privacyOptionsRequirementStatus === AdsConsentPrivacyOptionsRequirementStatus.REQUIRED,
  );
  if (!info.canRequestAds) return;
  await mobileAds().setRequestConfiguration({
    maxAdContentRating: MaxAdContentRating.T,
    tagForChildDirectedTreatment: false,
  });
  await mobileAds().initialize();
  setAdsReady(true);
}

/**
 * Consentimento (UMP do Google — Europa/Reino Unido e leis estaduais dos EUA) e só depois o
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
    await applyConsent(await AdsConsent.getConsentInfo());
  })().catch(() => setAdsReady(false));
  return started;
}

/** "Privacidade dos anúncios": a pessoa revê ou muda o que consentiu (formulário do Google). */
export async function openAdPrivacyOptions(): Promise<void> {
  await applyConsent(await AdsConsent.showPrivacyOptionsForm());
}
