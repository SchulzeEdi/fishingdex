import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n';
import { AppText, SegmentedControl, radius, spacing, useTheme } from '@/shared/ui';

import { formatWeekStart, weeklySeries, type WeeklyMetric } from '../model/goals';
import type { TractionWeek } from '../model/traction';

/** Altura da área das barras (derivada da escala de espaçamento, sem número mágico). */
const CHART_HEIGHT = spacing['4xl'] * 2;
/** Barra de semana zerada: só a linha de base. */
const BASELINE = spacing.xxs;

/**
 * Série semanal em barras simples (View, sem biblioteca de gráfico): capturas (com a parte em
 * pesqueiro empilhada), contas novas ou toques em compartilhar.
 */
export function WeeklyBars({ weeks }: { weeks: readonly TractionWeek[] }) {
  const { colors } = useTheme();
  const { t, locale } = useI18n();
  const [metric, setMetric] = useState<WeeklyMetric>('catches');
  const series = weeklySeries(weeks, metric);
  const first = series.bars[0];
  const last = series.bars[series.bars.length - 1];

  return (
    <View style={styles.root}>
      <SegmentedControl
        accessibilityLabel={t('traction.weeklyTitle')}
        stretch
        value={metric}
        onChange={setMetric}
        options={[
          { value: 'catches', label: t('traction.series.catches') },
          { value: 'newAccounts', label: t('traction.series.newAccounts') },
          { value: 'shares', label: t('traction.series.shares') },
        ]}
      />
      {series.empty ? (
        <AppText variant="label" tone="textMuted">
          {t('traction.weeklyEmpty')}
        </AppText>
      ) : (
        <>
          <View style={styles.chart}>
            {series.bars.map((bar) => {
              const date = formatWeekStart(bar.weekStart, locale);
              const a11y =
                metric === 'catches'
                  ? t('traction.weekBarFishery', { date, n: bar.value, m: bar.atFishery })
                  : t('traction.weekBar', { date, n: bar.value });
              return (
                <View
                  key={bar.weekStart}
                  accessible
                  accessibilityLabel={a11y}
                  style={styles.column}
                >
                  <AppText
                    variant="caption"
                    tone="textMuted"
                    tabular
                    numberOfLines={1}
                    align="center"
                  >
                    {bar.value > 0 ? String(bar.value) : ''}
                  </AppText>
                  <View
                    style={[
                      styles.bar,
                      {
                        height: Math.max(BASELINE, bar.ratio * CHART_HEIGHT),
                        backgroundColor: bar.value > 0 ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    {bar.atFishery > 0 ? (
                      <View
                        style={[
                          styles.part,
                          {
                            height: bar.atFisheryRatio * CHART_HEIGHT,
                            backgroundColor: colors.accent,
                          },
                        ]}
                      />
                    ) : null}
                  </View>
                </View>
              );
            })}
          </View>
          <View style={styles.axis}>
            <AppText variant="caption" tone="textMuted" tabular>
              {first ? formatWeekStart(first.weekStart, locale) : ''}
            </AppText>
            <AppText variant="caption" tone="textMuted" tabular>
              {last ? formatWeekStart(last.weekStart, locale) : ''}
            </AppText>
          </View>
          {metric === 'catches' ? (
            <View style={styles.legend}>
              <View style={[styles.swatch, { backgroundColor: colors.primary }]} />
              <AppText variant="caption" tone="textMuted">
                {t('traction.series.catches')}
              </AppText>
              <View style={[styles.swatch, { backgroundColor: colors.accent }]} />
              <AppText variant="caption" tone="textMuted">
                {t('traction.legendAtFishery')}
              </AppText>
            </View>
          ) : null}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.md },
  chart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.xs,
    minHeight: CHART_HEIGHT + spacing.lg,
  },
  column: {
    flex: 1,
    minWidth: 0,
    alignItems: 'stretch',
    justifyContent: 'flex-end',
    gap: spacing.xxs,
  },
  bar: {
    borderTopLeftRadius: radius.sm / 2,
    borderTopRightRadius: radius.sm / 2,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  part: { width: '100%' },
  axis: { flexDirection: 'row', justifyContent: 'space-between' },
  legend: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flexWrap: 'wrap' },
  swatch: { width: spacing.md, height: spacing.md, borderRadius: radius.sm / 2 },
});
