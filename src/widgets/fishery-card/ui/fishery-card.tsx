import { Pressable, StyleSheet, View } from 'react-native';

import { formatDistance, formatMoney, formatPlace, type FisherySummary } from '@/entities/fishery';
import { useI18n } from '@/shared/i18n';
import { AppText, Badge, Chip, Icon, Photo, radius, spacing, useTheme } from '@/shared/ui';

interface FisheryCardProps {
  fishery: FisherySummary;
  /** Nomes das espécies já no idioma (o catálogo é outra entidade; a tela resolve). */
  speciesNames?: string[];
  onPress: () => void;
}

/** Card da lista de pesqueiros: Parceiro com foto, preço e espécies; Básico compacto. */
export function FisheryCard({ fishery, speciesNames = [], onPress }: FisheryCardProps) {
  const { colors } = useTheme();
  const { t, locale } = useI18n();
  const place = formatPlace(fishery.city, fishery.state);
  const meta = [place, fishery.distanceKm !== null ? formatDistance(locale, fishery.distanceKm) : null]
    .filter(Boolean)
    .join(' · ');
  const prices = [
    fishery.entryPrice !== null
      ? t('fishery.entryFrom', { price: formatMoney(locale, fishery.currency, fishery.entryPrice) })
      : null,
    fishery.pricePerKg !== null
      ? t('fishery.perKg', { price: formatMoney(locale, fishery.currency, fishery.pricePerKg) })
      : null,
  ].filter(Boolean);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={[fishery.name, fishery.isPartner ? t('fishery.partner') : null, meta].filter(Boolean).join(', ')}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: colors.surface, borderColor: fishery.isPartner ? colors.primary : colors.border },
        pressed && { opacity: 0.9 },
      ]}
    >
      {fishery.coverPhoto ? (
        <Photo uri={fishery.coverPhoto} aspectRatio={16 / 9} rounded={0} accessibilityLabel={fishery.name} />
      ) : null}
      <View style={styles.body}>
        <View style={styles.titleRow}>
          {!fishery.coverPhoto ? (
            <View style={[styles.pin, { backgroundColor: colors.surfaceMuted }]}>
              <Icon name="map-pin" size={20} color={colors.textMuted} />
            </View>
          ) : null}
          <AppText variant="heading" numberOfLines={2} style={styles.name}>
            {fishery.name}
          </AppText>
          {fishery.isPartner ? <Badge label={t('fishery.partner')} tone="primary" icon="star-fill" /> : null}
        </View>
        {meta ? (
          <AppText variant="label" tone="textMuted">
            {meta}
          </AppText>
        ) : null}
        <View style={styles.chips}>
          <Chip variant="water" icon="fish" label={t(`fishery.kind.${fishery.kind}`)} />
          {fishery.camping ? <Chip icon="map-pin" label={t('fishery.camping')} /> : null}
        </View>
        {prices.length > 0 ? (
          <AppText variant="bodyStrong" tabular>
            {prices.join(' · ')}
          </AppText>
        ) : null}
        {speciesNames.length > 0 ? (
          <AppText variant="caption" tone="textMuted" numberOfLines={1}>
            {speciesNames.slice(0, 4).join(' · ')}
            {speciesNames.length > 4 ? ` +${speciesNames.length - 4}` : ''}
          </AppText>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: radius.lg, overflow: 'hidden' },
  body: { padding: spacing.md, gap: spacing.sm },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  pin: { width: 36, height: 36, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  name: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
