// Web: sem AdMob (é só para apps). O site poderia usar AdSense numa lateral — fora do escopo.
export const adUnits = { native: '', banner: '', rewarded: '' };

export function initAds(): Promise<void> {
  return Promise.resolve();
}

export function openAdPrivacyOptions(): Promise<void> {
  return Promise.resolve();
}
