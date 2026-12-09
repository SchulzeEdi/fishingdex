import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n';
import { AppText, radius, spacing, useTheme } from '@/shared/ui';

import {
  barPercent,
  catchCountLabel,
  maxCount,
  monthColumnWidth,
  monthLabel,
  monthLabelEvery,
  showsMonthLabel,
  type MonthPoint,
} from '../model/stats';

const COLUMN_GAP = spacing.xs;
/** Largura de coluna em que "jan"/"May" (caption) cabem sem cortar. */
const MIN_LABELED_COLUMN = spacing.xl;

/** Evolução por mês: 12 colunas (do mais antigo ao atual), altura pela quantidade. */
export function MonthChart({ points }: { points: readonly MonthPoint[] }) {
  const { colors } = useTheme();
  const { t, locale } = useI18n();
  const [width, setWidth] = useState(0);
  const max = maxCount(points);
  // Telas estreitas (320–360 pt): rótulo a cada 2 meses, sempre no mês atual, com a largura de 2
  // colunas (avança sobre as vizinhas, que ficam sem rótulo) para não cortar.
  const every = monthLabelEvery(width, points.length, COLUMN_GAP, MIN_LABELED_COLUMN);
  const column = monthColumnWidth(width, points.length, COLUMN_GAP);
  const wideLabel = every === 2 ? { width: column * 2 + COLUMN_GAP } : undefined;

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <AppText variant="heading" accessibilityRole="header">
        {t('stats.byMonth')}
      </AppText>
      <View style={styles.chart} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {points.map((p, index) => {
          const month = monthLabel(locale, p.month);
          return (
            <View
              key={p.month}
              accessible
              accessibilityLabel={t('stats.monthA11y', {
                month,
                count: catchCountLabel(locale, p.count),
              })}
              style={styles.column}
            >
              <AppText variant="caption" tone="textMuted" tabular numberOfLines={1}>
                {p.count > 0 ? String(p.count) : ' '}
              </AppText>
              <View style={[styles.barArea, { backgroundColor: colors.surfaceMuted }]}>
                <View
                  style={[
                    styles.bar,
                    { height: `${barPercent(p.count, max)}%`, backgroundColor: colors.primary },
                  ]}
                />
              </View>
              {showsMonthLabel(index, points.length, every) ? (
                <AppText
                  variant="caption"
                  tone="textMuted"
                  align="center"
                  numberOfLines={1}
                  style={wideLabel}
                >
                  {month}
                </AppText>
              ) : (
                <AppText variant="caption"> </AppText>
              )}
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md, padding: spacing.lg, borderRadius: radius.lg, borderWidth: 1 },
  chart: { flexDirection: 'row', gap: COLUMN_GAP },
  column: { flex: 1, minWidth: 0, alignItems: 'center', gap: spacing.xs },
  barArea: {
    width: '100%',
    height: spacing['4xl'] + spacing['3xl'],
    borderRadius: radius.sm,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  bar: { width: '100%', borderRadius: radius.sm },
});
