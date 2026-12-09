import { Redirect, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useSessionStatus } from '@/entities/user';
import { fetchIsAdmin } from '@/features/fishery-admin';
import {
  CountryTable,
  GOAL_WINDOW_DAYS,
  GoalCard,
  WeeklyBars,
  adminGate,
  canLoadTraction,
  countryRows,
  dayZeroStore,
  dayZeroToSince,
  daysSinceDayZero,
  fetchTraction,
  formatDayZero,
  isEmptyTraction,
  loadDayZero,
  parseDayZero,
  setDayZero,
  tractionGoals,
  type GoalProgress,
  type Traction,
} from '@/features/traction-admin';
import { formatRelativeTime, useI18n, type Translate } from '@/shared/i18n';
import { useAsync, useStore } from '@/shared/lib';
import {
  AppText,
  Button,
  EmptyState,
  Screen,
  ScreenHeader,
  Skeleton,
  TextField,
  radius,
  spacing,
  useTheme,
} from '@/shared/ui';

import { BackButton } from './back-button';

/** Campo do dia 0. Remonta quando o dia salvo muda (o texto parte sempre do valor salvo). */
function DayZeroField({ day }: { day: string | null }) {
  const { t, locale } = useI18n();
  const [input, setInput] = useState(() => formatDayZero(day, locale));
  const [error, setError] = useState<string | null>(null);

  const apply = () => {
    const result = parseDayZero(input, locale);
    if (!result.ok) {
      setError(t(result.error === 'future' ? 'traction.dayZeroFuture' : 'traction.dayZeroInvalid'));
      return;
    }
    setError(null);
    setDayZero(result.day);
  };

  return (
    <View style={styles.dayZero}>
      <TextField
        label={t('traction.dayZero')}
        value={input}
        onChangeText={(text) => {
          setInput(text);
          if (error) setError(null);
        }}
        placeholder={t('traction.dayZeroPlaceholder')}
        help={t('traction.dayZeroHelp')}
        error={error ?? undefined}
        keyboardType="numbers-and-punctuation"
        maxLength={10}
        returnKeyType="done"
      />
      <View style={styles.buttons}>
        <Button label={t('traction.apply')} onPress={apply} />
        {day ? (
          <Button label={t('traction.clear')} variant="ghost" onPress={() => setDayZero(null)} />
        ) : null}
      </View>
    </View>
  );
}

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

function goalNote(goal: GoalProgress, data: Traction, t: Translate) {
  if (goal.id === 'fisheries' && data.fisheries.ownedByInternal > 0) {
    return t('traction.internalFisheries', { n: data.fisheries.ownedByInternal });
  }
  if (goal.id === 'atFishery' && data.catches.total > 0) {
    return t('traction.atFisheryOf', { n: data.catches.atFishery, total: data.catches.total });
  }
  return undefined;
}

function Dashboard({ data }: { data: Traction }) {
  const { t } = useI18n();
  return (
    <>
      <View style={styles.section}>
        <AppText variant="heading" accessibilityRole="header">
          {t('traction.goalsTitle')}
        </AppText>
        <View style={styles.grid}>
          {tractionGoals(data).map((goal) => (
            <GoalCard key={goal.id} goal={goal} note={goalNote(goal, data, t)} />
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <AppText variant="heading" accessibilityRole="header">
          {t('traction.weeklyTitle')}
        </AppText>
        <AppText variant="caption" tone="textMuted">
          {t('traction.weeklyHelp', { n: data.weeks || data.catchesPerWeek.length })}
        </AppText>
        <WeeklyBars weeks={data.catchesPerWeek} />
      </View>

      <View style={styles.section}>
        <AppText variant="heading" accessibilityRole="header">
          {t('traction.countryTitle')}
        </AppText>
        <AppText variant="caption" tone="textMuted">
          {t('traction.countryHelp')}
        </AppText>
        <CountryTable rows={countryRows(data)} />
      </View>

      <View style={styles.section}>
        <AppText variant="heading" accessibilityRole="header">
          {t('traction.otherTitle')}
        </AppText>
        <View style={styles.grid}>
          <Stat label={t('traction.stat.accounts')} value={data.accounts.total} />
          <Stat label={t('traction.stat.createdSince')} value={data.accounts.createdSince} />
          <Stat label={t('traction.stat.withCatches')} value={data.accounts.withCatches} />
          <Stat label={t('traction.stat.banned')} value={data.accounts.banned} />
          <Stat label={t('traction.stat.catches')} value={data.catches.total} />
          <Stat label={t('traction.stat.sharers')} value={data.shares.sharers} />
          <Stat label={t('traction.stat.pro')} value={data.subscribers.pro} />
          <Stat label={t('traction.stat.partners')} value={data.fisheries.partnersActive} />
        </View>
        {data.subscribers.pro > 0 ? (
          <AppText variant="caption" tone="textMuted">
            {t('traction.proNote')}
          </AppText>
        ) : null}
      </View>
    </>
  );
}

function DashboardSkeleton() {
  return (
    <View style={styles.section}>
      <View style={styles.grid}>
        {[0, 1, 2, 3].map((i) => (
          <View key={i} style={styles.skeletonCard}>
            <Skeleton height={136} rounded={radius.lg} />
          </View>
        ))}
      </View>
      <Skeleton height={200} rounded={radius.lg} />
    </View>
  );
}

/**
 * Painel de tração (PRD-V1-02 RF-9): as metas de 60 dias do D-22 lado a lado com os números de
 * `admin_traction`, série semanal e recorte por país. Só admin (mesmo gate das telas de moderação).
 */
export function TractionScreen() {
  const router = useRouter();
  const { t, locale } = useI18n();
  const status = useSessionStatus();
  const admin = useAsync(fetchIsAdmin, 'is-admin', status === 'signedIn');
  const gate = adminGate(status, admin);
  const day = useStore(dayZeroStore, (s) => s.day);
  const hydrated = useStore(dayZeroStore, () => dayZeroStore.isHydrated());
  const since = dayZeroToSince(day);
  const traction = useAsync(
    () => fetchTraction({ since }),
    `admin-traction:${since ?? 'all'}`,
    canLoadTraction(gate) && hydrated,
  );

  useEffect(() => {
    void loadDayZero();
  }, []);

  if (gate === 'signIn') return <Redirect href="/auth" />;

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/profile'));
  const data = traction.data;
  const elapsed = daysSinceDayZero(day);
  const windowLabel =
    day && elapsed !== null
      ? t('traction.windowSince', {
          date: formatDayZero(day, locale),
          n: elapsed,
          total: GOAL_WINDOW_DAYS,
        })
      : t('traction.windowAll');

  return (
    <Screen scroll keyboardShouldPersistTaps="handled">
      <BackButton onPress={goBack} label={t('species.back')} />
      <ScreenHeader title={t('traction.title')} subtitle={t('traction.subtitle')} />
      {gate === 'denied' ? (
        <EmptyState
          icon="lock"
          title={t('admin.deniedTitle')}
          message={t('traction.deniedMessage')}
        />
      ) : gate === 'checking' || !hydrated ? (
        <DashboardSkeleton />
      ) : (
        <View style={styles.body}>
          <DayZeroField key={day ?? 'all'} day={day} />
          <View style={styles.statusRow}>
            <View style={styles.statusText}>
              <AppText variant="label">{windowLabel}</AppText>
              {data?.generatedAt ? (
                <AppText variant="caption" tone="textMuted">
                  {t('traction.updated', { when: formatRelativeTime(locale, data.generatedAt) })}
                </AppText>
              ) : null}
            </View>
            <Button
              label={t('traction.refresh')}
              variant="secondary"
              loading={traction.status === 'loading' && data !== null}
              disabled={traction.status === 'loading'}
              onPress={traction.refresh}
            />
          </View>
          {traction.status === 'loading' && data === null ? (
            <DashboardSkeleton />
          ) : traction.status === 'error' && data === null ? (
            <EmptyState
              icon="wifi-off"
              title={t('error.offlineTitle')}
              message={t('traction.loadError')}
              actionLabel={t('error.retry')}
              actionVariant="secondary"
              onAction={traction.refresh}
            />
          ) : data === null ? null : isEmptyTraction(data) ? (
            <EmptyState
              icon="fish"
              title={t('traction.emptyTitle')}
              message={t('traction.emptyMessage')}
            />
          ) : (
            <>
              {traction.status === 'error' ? (
                <AppText variant="caption" tone="danger">
                  {t('traction.loadError')}
                </AppText>
              ) : null}
              <Dashboard data={data} />
            </>
          )}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { gap: spacing.lg, marginTop: spacing.md },
  dayZero: { gap: spacing.sm },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  statusText: { flex: 1, gap: spacing.xxs },
  section: { gap: spacing.md, marginTop: spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  skeletonCard: { flexGrow: 1, flexBasis: '45%' },
  stat: {
    flexGrow: 1,
    flexBasis: '45%',
    gap: spacing.xxs,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
});
