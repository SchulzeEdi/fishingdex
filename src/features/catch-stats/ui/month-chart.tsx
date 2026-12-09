import { StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n';
import { AppText, radius, spacing, useTheme } from '@/shared/ui';

import { barPercent, catchCountLabel, maxCount, monthLabel, type MonthPoint } from '../model/stats';

/** Evolução por mês: 12 colunas (do mais antigo ao atual), altura pela quantidade. */
export function MonthChart({ points }: { points: readonly MonthPoint[] }) {
  const { colors } = useTheme();
  const { t, locale } = useI18n();
  const max = maxCount(points);

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <AppText variant="heading" accessibilityRole="header">
        {t('stats.byMonth')}
      </AppText>
      <View style={styles.chart}>
        {points.map((p) => {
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
              <AppText variant="caption" tone="textMuted" numberOfLines={1}>
                {month}
              </AppText>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md, padding: spacing.lg, borderRadius: radius.lg, borderWidth: 1 },
  chart: { flexDirection: 'row', gap: spacing.xs },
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
