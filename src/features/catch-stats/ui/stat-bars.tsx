import { Pressable, StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n';
import { AppText, radius, spacing, useTheme } from '@/shared/ui';

import {
  barPercent,
  bestFishLabel,
  catchCountLabel,
  itemLabel,
  maxCount,
  type StatDimension,
  type StatItem,
} from '../model/stats';

interface StatBarsProps {
  title: string;
  dimension: StatDimension;
  items: readonly StatItem[];
  /** Toque na linha abre o maior peixe do grupo (fora da prévia). */
  onOpenCatch?: (catchId: string) => void;
}

function StatBarRow({
  dimension,
  item,
  max,
  onOpenCatch,
}: {
  dimension: StatDimension;
  item: StatItem;
  max: number;
  onOpenCatch?: (catchId: string) => void;
}) {
  const { colors } = useTheme();
  const { t, locale } = useI18n();
  const label = itemLabel(dimension, item, locale);
  const count = catchCountLabel(locale, item.count);
  const best = bestFishLabel(locale, item);
  const a11y = best ? t('stats.rowA11y', { label, count, best }) : `${label}: ${count}`;

  const content = (
    <>
      <View style={styles.rowTop}>
        <AppText variant="label" style={styles.rowLabel} numberOfLines={1}>
          {label}
        </AppText>
        <AppText variant="label" tone="textMuted" tabular>
          {count}
        </AppText>
      </View>
      <View style={[styles.track, { backgroundColor: colors.surfaceMuted }]}>
        <View
          style={[
            styles.fill,
            { width: `${barPercent(item.count, max)}%`, backgroundColor: colors.primary },
          ]}
        />
      </View>
      {best ? (
        <AppText variant="caption" tone="textMuted">
          {t('stats.best', { size: best })}
        </AppText>
      ) : null}
    </>
  );

  const catchId = item.bestCatchId;
  if (onOpenCatch && catchId) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={a11y}
        accessibilityHint={t('stats.openBest')}
        onPress={() => onOpenCatch(catchId)}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      >
        {content}
      </Pressable>
    );
  }
  return (
    <View accessible accessibilityLabel={a11y} style={styles.row}>
      {content}
    </View>
  );
}

/** Card de um grupo (espécie, isca, horário...): quantidade em barra e o maior peixe. */
export function StatBars({ title, dimension, items, onOpenCatch }: StatBarsProps) {
  const { colors } = useTheme();
  const max = maxCount(items);
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <AppText variant="heading" accessibilityRole="header">
        {title}
      </AppText>
      {items.map((item) => (
        <StatBarRow
          key={item.key}
          dimension={dimension}
          item={item}
          max={max}
          onOpenCatch={onOpenCatch}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md, padding: spacing.lg, borderRadius: radius.lg, borderWidth: 1 },
  row: { gap: spacing.xs },
  // Mesmo retorno de toque das linhas do app (CatchRow, Chip).
  pressed: { opacity: 0.85 },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  rowLabel: { flex: 1 },
  track: { height: spacing.sm, borderRadius: radius.full, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.full },
});
