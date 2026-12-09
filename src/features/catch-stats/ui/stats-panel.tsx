import { StyleSheet, View } from 'react-native';

import { formatSize, useI18n, type Messages } from '@/shared/i18n';
import { AppText, Icon, radius, spacing, useTheme, type IconName } from '@/shared/ui';

import {
  catchCountLabel,
  itemLabel,
  speciesLabel,
  summarize,
  withAllHourBands,
  type CatchStats,
  type StatDimension,
  type StatItem,
} from '../model/stats';
import { MonthChart } from './month-chart';
import { StatBars } from './stat-bars';

function Tile({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${value}`}
      style={[styles.tile, { backgroundColor: colors.surface, borderColor: colors.border }]}
    >
      <AppText variant="metric" tabular align="center" numberOfLines={1}>
        {value}
      </AppText>
      <AppText variant="caption" tone="textMuted" align="center">
        {label}
      </AppText>
    </View>
  );
}

function Highlight({ icon, title, value }: { icon: IconName; title: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View accessible accessibilityLabel={`${title}: ${value}`} style={styles.highlight}>
      <View style={[styles.highlightMark, { backgroundColor: colors.surfaceMuted }]}>
        <Icon name={icon} size={20} color={colors.primary} />
      </View>
      <View style={styles.highlightText}>
        <AppText variant="caption" tone="textMuted">
          {title}
        </AppText>
        <AppText variant="bodyStrong">{value}</AppText>
      </View>
    </View>
  );
}

interface Section {
  dimension: StatDimension;
  title: keyof Messages;
  items: StatItem[];
}

interface StatsPanelProps {
  stats: CatchStats;
  /** Prévia do Free: menos seções (cabe atrás do convite) e sem toque nas linhas. */
  preview?: boolean;
  onOpenCatch?: (catchId: string) => void;
}

/** Números do pescador: resumo, destaques, evolução por mês e um card por grupo. */
export function StatsPanel({ stats, preview, onOpenCatch }: StatsPanelProps) {
  const { colors } = useTheme();
  const { t, locale } = useI18n();
  const summary = summarize(stats);
  const hours = stats.byHour.length > 0 ? withAllHourBands(stats.byHour) : [];

  // A prévia fica mais curta para o convite do Pro aparecer sem rolar muito.
  const sections: Section[] = preview
    ? [
        { dimension: 'bait', title: 'stats.byBait', items: stats.byBait },
        { dimension: 'hour', title: 'stats.byHour', items: hours },
      ]
    : [
        { dimension: 'species', title: 'stats.bySpecies', items: stats.bySpecies },
        { dimension: 'bait', title: 'stats.byBait', items: stats.byBait },
        { dimension: 'hour', title: 'stats.byHour', items: hours },
        { dimension: 'fishery', title: 'stats.byFishery', items: stats.byFishery },
        { dimension: 'rod', title: 'stats.byRod', items: stats.byRod },
        { dimension: 'reel', title: 'stats.byReel', items: stats.byReel },
        { dimension: 'line', title: 'stats.byLine', items: stats.byLine },
      ];

  const biggest = summary.biggest;
  const showHighlights = !preview && !!(summary.topBait || summary.bestHour || biggest);

  return (
    <View style={styles.panel}>
      <View style={styles.tiles}>
        <Tile label={t('stats.total')} value={String(summary.total)} />
        <Tile label={t('stats.speciesCount')} value={String(summary.species)} />
        <Tile
          label={t('stats.biggest')}
          value={biggest?.bestCm != null ? formatSize(locale, biggest.bestCm) : '—'}
        />
      </View>

      {showHighlights ? (
        <View
          style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          {biggest ? (
            <Highlight
              icon="trophy"
              title={t('stats.highlightBiggest')}
              value={speciesLabel(biggest.key, locale)}
            />
          ) : null}
          {summary.topBait ? (
            <Highlight
              icon="fish"
              title={t('stats.highlightBait')}
              value={`${itemLabel('bait', summary.topBait, locale)} · ${catchCountLabel(locale, summary.topBait.count)}`}
            />
          ) : null}
          {summary.bestHour ? (
            <Highlight
              icon="star"
              title={t('stats.highlightHour')}
              value={itemLabel('hour', summary.bestHour, locale)}
            />
          ) : null}
        </View>
      ) : null}

      <MonthChart points={stats.byMonth} />

      {sections
        .filter((s) => s.items.length > 0)
        .map((s) => (
          <StatBars
            key={s.dimension}
            title={t(s.title)}
            dimension={s.dimension}
            items={s.items}
            onOpenCatch={preview ? undefined : onOpenCatch}
          />
        ))}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { gap: spacing.lg },
  tiles: { flexDirection: 'row', gap: spacing.md },
  tile: {
    flex: 1,
    gap: spacing.xxs,
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  card: { gap: spacing.md, padding: spacing.lg, borderRadius: radius.lg, borderWidth: 1 },
  highlight: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  highlightMark: {
    width: spacing['3xl'] - spacing.sm,
    height: spacing['3xl'] - spacing.sm,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  highlightText: { flex: 1, gap: spacing.xxs },
});
