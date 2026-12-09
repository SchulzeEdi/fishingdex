import { StyleSheet, View } from 'react-native';

import { formatNumber, useI18n, type Messages } from '@/shared/i18n';
import { AppText, Badge, ProgressBar, radius, spacing, useTheme } from '@/shared/ui';

import type { GoalId, GoalProgress } from '../model/goals';

const LABELS: Record<GoalId, keyof Messages> = {
  fisheries: 'traction.goal.fisheries',
  fishers: 'traction.goal.fishers',
  shares: 'traction.goal.shares',
  atFishery: 'traction.goal.atFishery',
};

interface GoalCardProps {
  goal: GoalProgress;
  /** Linha de apoio abaixo da barra (ex.: pesqueiros de conta interna, capturas em pesqueiro). */
  note?: string;
}

/** Uma meta do D-22: valor x meta, barra até a meta e estado atingida/não atingida (ícone + texto). */
export function GoalCard({ goal, note }: GoalCardProps) {
  const { colors } = useTheme();
  const { t, locale } = useI18n();
  const pct = goal.unit === 'percent';
  const show = (n: number) => (pct ? `${formatNumber(locale, n)}%` : String(n));
  const value = goal.value === null ? '—' : show(goal.value);
  const target = show(goal.target);
  const state = goal.met
    ? t('traction.met')
    : goal.value === null
      ? t('traction.noCatches')
      : t(pct ? 'traction.toGoPct' : 'traction.toGo', { n: formatNumber(locale, goal.remaining) });
  const label = t(LABELS[goal.id]);
  const goalText = t('traction.goalTarget', { target });

  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${value}. ${goalText}. ${state}.${note ? ` ${note}.` : ''}`}
      style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
    >
      <AppText variant="label" tone="textMuted">
        {label}
      </AppText>
      <View style={styles.valueRow}>
        <AppText variant="heading" tabular>
          {value}
        </AppText>
        <AppText variant="caption" tone="textMuted" tabular>
          {goalText}
        </AppText>
      </View>
      <ProgressBar percent={goal.progress} accessibilityLabel={label} />
      <Badge
        label={state}
        tone={goal.met ? 'primary' : 'muted'}
        icon={goal.met ? 'check' : undefined}
      />
      {note ? (
        <AppText variant="caption" tone="textMuted">
          {note}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexGrow: 1,
    flexBasis: '45%',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    columnGap: spacing.sm,
  },
});
