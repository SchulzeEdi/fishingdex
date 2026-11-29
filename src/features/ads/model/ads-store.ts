import { createPersistedStore, useStore } from '@/shared/lib';

interface AdsState {
  /** SDK iniciado e consentimento resolvido: pode pedir anúncio. */
  ready: boolean;
}

export const adsStore = createPersistedStore<AdsState>({
  key: 'fishingdex.ads',
  version: 1,
  initial: { ready: false },
  persist: false,
});

export function setAdsReady(ready: boolean): void {
  adsStore.setState((s) => (s.ready === ready ? s : { ready }));
}

export function useAdsReady(): boolean {
  return useStore(adsStore, (s) => s.ready);
}
