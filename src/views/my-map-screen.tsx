import { Redirect, useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { usePlan, useProfile, useSessionStatus } from '@/entities/user';
import {
  MyMapPreview,
  MyPointsFilters,
  NO_FILTERS,
  PointGroupCard,
  fetchMyCatchPoints,
  filterPoints,
  groupByPlace,
  groupsFitKey,
  hasActiveFilters,
  myMapAccess,
  shouldLoadPoints,
  toMarkers,
  type PointFilters,
} from '@/features/my-catch-map';
import { LockedContent } from '@/features/subscribe-pro';
import { useI18n } from '@/shared/i18n';
import { useAsync } from '@/shared/lib';
import { MapView, countryView, type MapTheme } from '@/shared/map';
import {
  AppText,
  Button,
  EmptyState,
  Screen,
  ScreenHeader,
  Skeleton,
  radius,
  spacing,
  useTheme,
} from '@/shared/ui';

import { BackButton } from './back-button';

/**
 * Mapa dos meus pontos (T-21, RF-6): o Pro vê no mapa onde pescou cada captura (inclusive as de
 * local privado, só dele), com filtro por espécie e isca; o Free vê o convite para o Pro.
 */
export function MyMapScreen() {
  const router = useRouter();
  const { colors, scheme } = useTheme();
  const { t } = useI18n();
  const status = useSessionStatus();
  const profile = useProfile();
  const plan = usePlan();
  const access = myMapAccess(plan);
  const points = useAsync(
    fetchMyCatchPoints,
    `my-points:${profile?.id}`,
    shouldLoadPoints(plan, status === 'signedIn'),
  );
  const [filters, setFilters] = useState<PointFilters>(NO_FILTERS);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Volta da captura (editou ou excluiu): recarrega (a primeira vez o useAsync já carregou).
  const { refresh } = points;
  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      refresh();
    }, [refresh]),
  );

  const all = useMemo(() => points.data ?? [], [points.data]);
  const groups = useMemo(() => groupByPlace(filterPoints(all, filters)), [all, filters]);
  const markers = useMemo(
    () =>
      toMarkers(groups, (g) =>
        t('myMap.pin', { place: g.label ?? t('myMap.pinNoPlace'), n: g.points.length }),
      ),
    [groups, t],
  );
  const selected = selectedId ? groups.find((g) => g.id === selectedId) : undefined;
  const country = profile?.country ?? null;
  const fallback = useMemo(() => countryView(country), [country]);
  const mapTheme = useMemo<MapTheme>(
    () => ({
      dark: scheme === 'dark',
      primary: colors.primary,
      highlight: colors.highlight,
      background: colors.background,
      surface: colors.surface,
    }),
    [scheme, colors.primary, colors.highlight, colors.background, colors.surface],
  );

  if (status === 'signedOut') return <Redirect href="/auth" />;

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/profile'));
  const title = (
    <>
      <BackButton onPress={goBack} label={t('species.back')} />
      <ScreenHeader title={t('myMap.title')} subtitle={t('myMap.subtitle')} />
    </>
  );

  // Free: o convite para o Pro no lugar do mapa, com uma prévia de exemplo atrás (@receita).
  if (status === 'signedIn' && access === 'locked') {
    return (
      <Screen scroll>
        {title}
        <LockedContent
          icon="map-pin"
          title={t('myMap.lockedTitle')}
          message={t('myMap.lockedMessage')}
          country={country}
        >
          <MyMapPreview />
        </LockedContent>
      </Screen>
    );
  }

  const changeFilters = (next: PointFilters) => {
    setFilters(next);
    setSelectedId(null);
  };

  let body: ReactNode;
  if (status === 'loading' || (points.data === null && points.status !== 'error')) {
    body = (
      <View style={[styles.fill, styles.padded]}>
        <Skeleton height="100%" rounded={radius.lg} />
      </View>
    );
  } else if (points.status === 'error' && points.data === null) {
    body = (
      <EmptyState
        icon="wifi-off"
        title={t('error.offlineTitle')}
        message={t('myMap.loadError')}
        actionLabel={t('error.retry')}
        actionVariant="secondary"
        onAction={points.refresh}
      />
    );
  } else if (all.length === 0) {
    body = (
      <EmptyState
        icon="map-pin"
        title={t('myMap.emptyTitle')}
        message={t('myMap.emptyMessage')}
        actionLabel={t('catch.register')}
        onAction={() => router.push('/register')}
      />
    );
  } else {
    body = (
      <View style={styles.fill}>
        <MapView
          markers={markers}
          selectedId={selectedId}
          fallback={fallback}
          fitKey={groupsFitKey(groups)}
          theme={mapTheme}
          onSelect={setSelectedId}
          accessibilityLabel={t('myMap.mapLabel')}
          style={styles.fill}
        />
        {groups.length === 0 && hasActiveFilters(filters) ? (
          <View
            style={[styles.notice, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <AppText variant="label">{t('myMap.filteredEmpty')}</AppText>
            <Button
              label={t('myMap.clearFilters')}
              variant="ghost"
              onPress={() => changeFilters(NO_FILTERS)}
            />
          </View>
        ) : null}
        {selected ? (
          <PointGroupCard
            group={selected}
            onOpen={(id) => router.push(`/catch/${id}`)}
            onClose={() => setSelectedId(null)}
            style={styles.selected}
          />
        ) : null}
      </View>
    );
  }

  return (
    <Screen edges={['top', 'bottom']}>
      <View style={[styles.padded, styles.header]}>
        {title}
        {all.length > 0 ? (
          <MyPointsFilters points={all} filters={filters} onChange={changeFilters} />
        ) : null}
      </View>
      {body}
    </Screen>
  );
}

const styles = StyleSheet.create({
  padded: { paddingHorizontal: spacing.lg },
  header: { paddingBottom: spacing.md },
  fill: { flex: 1 },
  notice: {
    position: 'absolute',
    top: spacing.md,
    alignSelf: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  selected: { position: 'absolute', left: spacing.lg, right: spacing.lg, bottom: spacing.lg },
});
