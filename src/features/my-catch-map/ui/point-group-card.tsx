import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { CatchRow } from '@/entities/catch';
import { SPECIES_SEED, speciesName } from '@/entities/fish-species';
import { formatRelativeTime, formatSize, formatWeight, useI18n } from '@/shared/i18n';
import { AppText, Button, radius, size, spacing, useTheme } from '@/shared/ui';

import type { CatchPoint } from '../model/catch-point';
import type { PointGroup } from '../model/filters';

const SPECIES = new Map(SPECIES_SEED.map((s) => [s.id, s]));

interface PointGroupCardProps {
  group: PointGroup;
  /** Abre a captura (`catch/[id]`). */
  onOpen: (catchId: string) => void;
  onClose: () => void;
  style?: StyleProp<ViewStyle>;
}

/** Pino tocado: o lugar e as capturas feitas nele; tocar numa captura abre a ficha dela. */
export function PointGroupCard({ group, onOpen, onClose, style }: PointGroupCardProps) {
  const { colors, shadow } = useTheme();
  const { t, locale } = useI18n();

  const meta = (p: CatchPoint) =>
    [
      formatRelativeTime(locale, p.caughtAt),
      p.weightKg ? formatWeight(locale, p.weightKg) : null,
      p.bait,
      p.isPrivate ? t('feed.privatePlace') : null,
    ]
      .filter(Boolean)
      .join(' · ');

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border, boxShadow: shadow.md },
        style,
      ]}
    >
      <View style={styles.head}>
        <View style={styles.headText}>
          <AppText variant="bodyStrong" numberOfLines={1}>
            {group.label ?? t('myMap.pinNoPlace')}
          </AppText>
          <AppText variant="caption" tone="textMuted">
            {t('myMap.spotCount', { n: group.points.length })}
          </AppText>
        </View>
        <Button label={t('fishery.close')} variant="ghost" onPress={onClose} />
      </View>
      <ScrollView style={styles.list} nestedScrollEnabled showsVerticalScrollIndicator={false}>
        {group.points.map((p) => {
          const s = SPECIES.get(p.speciesId);
          return (
            <CatchRow
              key={p.id}
              speciesName={s ? speciesName(s, locale) : p.speciesId}
              sizeLabel={formatSize(locale, p.sizeCm)}
              meta={meta(p)}
              photoUri={p.photoUrl}
              onPress={() => onOpen(p.id)}
            />
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  headText: { flex: 1, minWidth: 0 },
  // Cabem ~4 capturas; o resto rola dentro do card (o mapa continua visível).
  list: { maxHeight: size.controlHeight * 5 },
});
