import { StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n';
import { AppText, radius, spacing, useTheme } from '@/shared/ui';

import type { FisheryStats } from '../api/manage.api';

function Stat({ label, value }: { label: string; value: number }) {
  const { colors } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${value}`}
      style={[styles.stat, { backgroundColor: colors.surface, borderColor: colors.border }]}
    >
      <AppText variant="metric" tabular align="center">
        {String(value)}
      </AppText>
      <AppText variant="caption" tone="textMuted" align="center">
        {label}
      </AppText>
    </View>
  );
}

/** Números dos últimos 30 dias para o dono (pessoas únicas por dia). */
export function FisheryStatsRow({ stats }: { stats: FisheryStats }) {
  const { t } = useI18n();
  return (
    <View style={styles.row}>
      <Stat label={t('fisheryStats.views')} value={stats.views} />
      <Stat label={t('fisheryStats.whatsapp')} value={stats.whatsapp} />
      <Stat label={t('fisheryStats.directions')} value={stats.directions} />
      <Stat label={t('fisheryStats.catches')} value={stats.catches} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm },
  stat: { flex: 1, gap: 2, paddingVertical: spacing.md, borderRadius: radius.lg, borderWidth: 1 },
});
