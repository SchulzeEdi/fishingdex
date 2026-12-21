import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BannerAd, BannerAdSize } from 'react-native-google-mobile-ads';

import { adUnits } from '../api/ads';
import { useAdsReady } from '../model/ads-store';

/**
 * Banner adaptativo dentro do conteúdo (Dex, Perfil). Fica longe da tab bar e do FAB — a política
 * do AdMob proíbe sobrepor anúncio. Some se não houver anúncio.
 */
export function AdBanner() {
  const ready = useAdsReady();
  const [failed, setFailed] = useState(false);
  if (!ready || failed) return null;
  return (
    <View style={styles.wrap}>
      <BannerAd
        unitId={adUnits.banner}
        size={BannerAdSize.INLINE_ADAPTIVE_BANNER}
        // Sem teto, o banner adaptativo pode ter a altura da tela (um vídeo ocupou meia Coleção no teste).
        maxHeight={MAX_HEIGHT}
        onAdFailedToLoad={() => setFailed(true)}
      />
    </View>
  );
}

const MAX_HEIGHT = 150;

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', overflow: 'hidden' },
});
