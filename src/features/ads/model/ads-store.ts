import { createPersistedStore, useStore } from '@/shared/lib';

interface AdsState {
  /** SDK iniciado e consentimento resolvido: pode pedir anúncio. */
  ready: boolean;
  /** O Google exige um botão de "privacidade dos anúncios" (Europa, estados dos EUA). */
  privacyOptions: boolean;
}

export const adsStore = createPersistedStore<AdsState>({
  key: 'fishingdex.ads',
  version: 2,
  initial: { ready: false, privacyOptions: false },
  persist: false,
});

export function setAdsReady(ready: boolean): void {
  adsStore.setState((s) => (s.ready === ready ? s : { ...s, ready }));
}

export function setPrivacyOptionsRequired(privacyOptions: boolean): void {
  adsStore.setState((s) => (s.privacyOptions === privacyOptions ? s : { ...s, privacyOptions }));
}

export function useAdsReady(): boolean {
  return useStore(adsStore, (s) => s.ready);
}

export function usePrivacyOptionsRequired(): boolean {
  return useStore(adsStore, (s) => s.privacyOptions);
}
