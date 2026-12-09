import { Redirect, useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { usePlan, useProfile, useSessionStatus } from '@/entities/user';
import {
  MIN_CATCHES_FOR_STATS,
  StatsPanel,
  canFetchStats,
  fetchMyCatchStats,
  isProRequired,
  missingLabel,
  sampleStats,
  statsGate,
  type CatchStats,
} from '@/features/catch-stats';
import { LockedContent } from '@/features/subscribe-pro';
import { useI18n } from '@/shared/i18n';
import { useAsync } from '@/shared/lib';
import {
  AppText,
  Badge,
  Button,
  EmptyState,
  Icon,
  ProgressBar,
  Screen,
  ScreenHeader,
  Skeleton,
  radius,
  spacing,
  useTheme,
} from '@/shared/ui';

import { BackButton } from './back-button';

/** Pro com menos de 5 capturas: quantas faltam (CA-3). */
function NeedMore({ count, missing }: { count: number; missing: number }) {
  const router = useRouter();
  const { colors } = useTheme();
  const { t, locale } = useI18n();
  const shown = Math.min(count, MIN_CATCHES_FOR_STATS);
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={[styles.mark, { backgroundColor: colors.surfaceMuted }]}>
        <Icon name="fish" size={28} color={colors.primary} />
      </View>
      <AppText variant="heading" align="center" accessibilityRole="header">
        {missingLabel(locale, missing)}
      </AppText>
      <AppText tone="textMuted" align="center">
        {t('stats.missingMessage', { min: MIN_CATCHES_FOR_STATS, count })}
      </AppText>
      <ProgressBar
        percent={(shown / MIN_CATCHES_FOR_STATS) * 100}
        max={MIN_CATCHES_FOR_STATS}
        now={shown}
        accessibilityLabel={t('stats.progress', { count: shown, min: MIN_CATCHES_FOR_STATS })}
      />
      <AppText variant="caption" tone="textMuted" align="center" tabular>
        {t('stats.progress', { count: shown, min: MIN_CATCHES_FOR_STATS })}
      </AppText>
      <Button
        label={t('catch.register')}
        icon="plus"
        block
        onPress={() => router.push('/register')}
      />
    </View>
  );
}

function StatsSkeleton() {
  return (
    <View style={styles.list}>
      <Skeleton height={spacing['4xl'] + spacing.lg} rounded={radius.lg} />
      <Skeleton height={spacing['4xl'] * 3} rounded={radius.lg} />
      <Skeleton height={spacing['4xl'] * 3} rounded={radius.lg} />
    </View>
  );
}

/**
 * Estatísticas do pescador (T-20 · RF-5). Free: prévia borrada com dados de exemplo e o convite
 * para o Pro (CA-4, @receita) — os números dele nem são buscados. Pro: os números a partir de 5
 * capturas; abaixo disso, quantas faltam (CA-3).
 */
export function StatsScreen() {
  const router = useRouter();
  const { t, locale } = useI18n();
  const status = useSessionStatus();
  const plan = usePlan();
  const profile = useProfile();
  const enabled = status === 'signedIn' && canFetchStats(plan);
  const stats = useAsync<CatchStats>(fetchMyCatchStats, `catch-stats:${profile?.id}`, enabled);
  const sample = useMemo(() => sampleStats(locale), [locale]);

  // Volta do registro/edição: recarrega (a primeira vez o useAsync já carregou).
  const { refresh } = stats;
  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      if (enabled) refresh();
    }, [enabled, refresh]),
  );

  if (status === 'signedOut') return <Redirect href="/auth" />;

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/profile'));
  // O servidor é a autoridade do plano: se ele recusar (pro_required), vale a prévia.
  const effectivePlan = isProRequired(stats.error) ? 'free' : plan;
  const data = stats.data;
  // Pro ainda carregando = sem gate (skeleton); Free nem busca.
  const gate =
    !canFetchStats(effectivePlan) || data ? statsGate(effectivePlan, data?.total ?? 0) : null;

  let subtitle: string | undefined;
  if (gate?.kind === 'locked') subtitle = t('stats.sampleSubtitle');
  else if (gate?.kind === 'ready' && data) subtitle = t('stats.subtitle', { n: data.total });

  let body;
  if (gate?.kind === 'locked') {
    body = (
      <View style={styles.list}>
        <View style={styles.sampleTag}>
          <Badge label={t('stats.sampleBadge')} />
        </View>
        <LockedContent
          icon="star-fill"
          title={t('stats.lockedTitle')}
          message={t('stats.lockedMessage')}
          country={profile?.country}
        >
          <StatsPanel stats={sample} preview />
        </LockedContent>
        <Button
          label={t('stats.seePro')}
          variant="ghost"
          onPress={() => router.push('/pro')}
          style={styles.center}
        />
      </View>
    );
  } else if (stats.status === 'error' && !data) {
    body = (
      <EmptyState
        icon="wifi-off"
        title={t('error.offlineTitle')}
        message={t('stats.loadError')}
        actionLabel={t('error.retry')}
        actionVariant="secondary"
        onAction={stats.refresh}
      />
    );
  } else if (!gate || !data) {
    body = <StatsSkeleton />;
  } else if (gate.kind === 'needMore') {
    body = (
      <View style={styles.list}>
        <NeedMore count={gate.count} missing={gate.missing} />
      </View>
    );
  } else {
    body = (
      <View style={styles.list}>
        <StatsPanel stats={data} onOpenCatch={(id) => router.push(`/catch/${id}`)} />
        <AppText variant="caption" tone="textMuted" align="center">
          {t('stats.timezoneNote', { tz: data.tz })}
        </AppText>
      </View>
    );
  }

  return (
    <Screen scroll>
      <BackButton onPress={goBack} label={t('species.back')} />
      <ScreenHeader title={t('stats.title')} subtitle={subtitle} />
      {body}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.md, marginTop: spacing.md },
  card: {
    gap: spacing.md,
    padding: spacing.xl,
    borderRadius: radius.lg,
    borderWidth: 1,
    alignItems: 'stretch',
  },
  mark: {
    width: spacing['4xl'],
    height: spacing['4xl'],
    borderRadius: radius.full,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sampleTag: { flexDirection: 'row' },
  center: { alignSelf: 'center' },
});
