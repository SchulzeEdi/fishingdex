import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  NativeAdView,
  NativeAsset,
  NativeAssetType,
  NativeMediaView,
  useNativeAd,
} from 'react-native-google-mobile-ads';

import { useI18n } from '@/shared/i18n';
import { AppText, fonts, radius, spacing, textStyles, useTheme } from '@/shared/ui';

import { adUnits } from '../api/ads';
import { useAdsReady } from '../model/ads-store';

interface NativeAdCardProps {
  /** Leva ao Pro ("Remover anúncios"). */
  onRemoveAds?: () => void;
}

/**
 * Anúncio nativo no formato do card de captura, sempre com o selo "Patrocinado" (a política do
 * AdMob exige o aviso visível). Sem anúncio disponível, não ocupa espaço.
 */
export function NativeAdCard({ onRemoveAds }: NativeAdCardProps) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const ready = useAdsReady();
  const { status, nativeAd } = useNativeAd({ adUnitId: adUnits.native, autoLoad: ready });

  if (status !== 'loaded' || !nativeAd) return null;

  return (
    <NativeAdView
      nativeAd={nativeAd}
      style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
    >
      <View style={styles.head}>
        {nativeAd.icon ? (
          <NativeAsset assetType={NativeAssetType.ICON}>
            <Image source={{ uri: nativeAd.icon.url }} style={[styles.icon, { backgroundColor: colors.surfaceMuted }]} />
          </NativeAsset>
        ) : null}
        <View style={styles.who}>
          <NativeAsset assetType={NativeAssetType.HEADLINE}>
            <Text numberOfLines={1} style={[styles.headline, { color: colors.text }]}>
              {nativeAd.headline}
            </Text>
          </NativeAsset>
          {nativeAd.advertiser ? (
            <NativeAsset assetType={NativeAssetType.ADVERTISER}>
              <Text numberOfLines={1} style={[styles.meta, { color: colors.textMuted }]}>
                {nativeAd.advertiser}
              </Text>
            </NativeAsset>
          ) : null}
        </View>
        <View style={[styles.badge, { borderColor: colors.borderStrong }]}>
          <AppText variant="overline" style={{ color: colors.textMuted }}>
            {t('ads.sponsored')}
          </AppText>
        </View>
      </View>

      <NativeMediaView resizeMode="cover" style={[styles.media, { backgroundColor: colors.surfaceMuted }]} />

      <View style={styles.body}>
        <NativeAsset assetType={NativeAssetType.BODY}>
          <Text numberOfLines={3} style={[styles.bodyText, { color: colors.textMuted }]}>
            {nativeAd.body}
          </Text>
        </NativeAsset>
        <NativeAsset assetType={NativeAssetType.CALL_TO_ACTION}>
          <Text style={[styles.cta, { color: colors.text, borderColor: colors.borderStrong, backgroundColor: colors.surface }]}>
            {nativeAd.callToAction}
          </Text>
        </NativeAsset>
      </View>

      {onRemoveAds ? (
        <Pressable onPress={onRemoveAds} accessibilityRole="button" style={styles.remove} hitSlop={6}>
          <AppText variant="caption" tone="primary">
            {t('ads.removeAds')}
          </AppText>
        </Pressable>
      ) : null}
    </NativeAdView>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: radius.lg, overflow: 'hidden' },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md },
  icon: { width: 36, height: 36, borderRadius: radius.sm },
  who: { flex: 1, minWidth: 0 },
  headline: { fontFamily: textStyles.bodyStrong.fontFamily, fontSize: 15, lineHeight: 20 },
  meta: { fontFamily: textStyles.caption.fontFamily, fontSize: 12, lineHeight: 16 },
  badge: { height: 22, paddingHorizontal: spacing.sm, borderRadius: radius.full, borderWidth: 1, justifyContent: 'center' },
  media: { width: '100%', aspectRatio: 16 / 9 },
  body: { padding: spacing.md, gap: spacing.md },
  bodyText: { fontFamily: textStyles.label.fontFamily, fontSize: 14, lineHeight: 20 },
  cta: {
    alignSelf: 'flex-start',
    overflow: 'hidden',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    fontFamily: fonts.display600,
    fontSize: 16,
    lineHeight: 20,
  },
  remove: { alignSelf: 'flex-end', paddingHorizontal: spacing.md, paddingBottom: spacing.md },
});
