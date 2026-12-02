import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';

import { SPECIES_SEED, speciesName } from '@/entities/fish-species';
import { type FisherySummary } from '@/entities/fishery';
import { useProfile } from '@/entities/user';
import {
  DEFAULT_FILTERS,
  FisheryFiltersBar,
  searchFisheries,
  searchKey,
  type FisheryFilters,
  type SearchOrigin,
} from '@/features/fishery-search';
import { getDeviceLocation, type LocationResult } from '@/shared/device';
import { useI18n } from '@/shared/i18n';
import { useAsync } from '@/shared/lib';
import {
  AppText,
  Button,
  EmptyState,
  Screen,
  ScreenHeader,
  Skeleton,
  TextField,
  columnStyle,
  radius,
  spacing,
  useTheme,
} from '@/shared/ui';

import { FisheryCard } from '@/widgets/fishery-card';

import { BackButton } from './back-button';

const SPECIES = new Map(SPECIES_SEED.map((s) => [s.id, s]));

type LocationState = 'locating' | 'ok' | 'denied' | 'unavailable';

/** Onde pescar: pesqueiros perto (ou por nome/cidade), Parceiros no topo. Abre sem login. */
export function FisheriesScreen({ speciesId }: { speciesId?: string }) {
  const router = useRouter();
  const { colors } = useTheme();
  const { t, locale } = useI18n();
  const profile = useProfile();
  const [filters, setFilters] = useState<FisheryFilters>({ ...DEFAULT_FILTERS, speciesId: speciesId ?? null });
  const [queryInput, setQueryInput] = useState('');
  const [origin, setOrigin] = useState<SearchOrigin | null>(null);
  const [location, setLocation] = useState<LocationState>('locating');

  const applyLocation = useCallback((r: LocationResult) => {
    if (r.status === 'ok') {
      setOrigin({ lat: r.lat, lng: r.lng });
      setLocation('ok');
    } else {
      setLocation(r.status);
    }
  }, []);

  useEffect(() => {
    let active = true;
    getDeviceLocation('approximate').then((r) => {
      if (active) applyLocation(r);
    });
    return () => {
      active = false;
    };
  }, [applyLocation]);

  const locate = () => {
    setLocation('locating');
    getDeviceLocation('approximate').then(applyLocation);
  };

  // Busca por nome/cidade espera a pessoa parar de digitar.
  useEffect(() => {
    const timer = setTimeout(() => setFilters((f) => (f.query === queryInput ? f : { ...f, query: queryInput })), 400);
    return () => clearTimeout(timer);
  }, [queryInput]);

  const country = profile?.country ?? null;
  const results = useAsync(
    () => searchFisheries(filters, origin, country),
    searchKey(filters, origin, country),
    location !== 'locating',
  );
  const list = results.data ?? [];

  const namesOf = useMemo(
    () => (f: FisherySummary) =>
      f.species.map((id) => SPECIES.get(id)).flatMap((s) => (s ? [speciesName(s, locale)] : [])),
    [locale],
  );
  const filteredSpecies = filters.speciesId ? SPECIES.get(filters.speciesId) : undefined;

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const toOwner = () => router.push('/my-fisheries');

  const header = (
    <View style={styles.header}>
      <BackButton onPress={goBack} label={t('species.back')} />
      <ScreenHeader title={t('fishery.title')} subtitle={t('fishery.subtitle')} />
      {location === 'denied' || location === 'unavailable' ? (
        <View style={[styles.notice, { backgroundColor: colors.surfaceMuted }]}>
          <AppText variant="label" tone="textMuted">
            {t(location === 'denied' ? 'fishery.locationDenied' : 'fishery.locationUnavailable')}
          </AppText>
          <Button label={t('fishery.useLocation')} variant="secondary" icon="map-pin" onPress={locate} />
        </View>
      ) : null}
      <TextField
        label={t('fishery.search')}
        value={queryInput}
        onChangeText={setQueryInput}
        placeholder={t('fishery.searchPlaceholder')}
        icon="search"
        autoCapitalize="none"
        returnKeyType="search"
      />
      <FisheryFiltersBar
        filters={filters}
        onChange={setFilters}
        hasOrigin={origin !== null}
        speciesLabel={filteredSpecies ? speciesName(filteredSpecies, locale) : null}
      />
    </View>
  );

  const loading = location === 'locating' || (results.status === 'loading' && results.data === null);

  return (
    <Screen>
      <FlatList
        data={loading ? [] : list}
        keyExtractor={(f) => f.id}
        renderItem={({ item }) => (
          <FisheryCard fishery={item} speciesNames={namesOf(item)} onPress={() => router.push(`/fisheries/${item.id}`)} />
        )}
        ItemSeparatorComponent={() => <View style={styles.gap} />}
        ListHeaderComponent={header}
        ListEmptyComponent={
          loading ? (
            <View style={styles.skeletons}>
              <Skeleton height={140} rounded={radius.lg} />
              <Skeleton height={140} rounded={radius.lg} />
            </View>
          ) : results.status === 'error' ? (
            <EmptyState
              icon="wifi-off"
              title={t('error.offlineTitle')}
              message={t('fishery.loadError')}
              actionLabel={t('error.retry')}
              actionVariant="secondary"
              onAction={results.refresh}
            />
          ) : (
            <EmptyState
              icon="map-pin"
              title={t('fishery.emptyTitle')}
              message={t('fishery.emptyMessage')}
              actionLabel={t('fishery.registerCta')}
              actionVariant="secondary"
              onAction={toOwner}
            />
          )
        }
        ListFooterComponent={
          list.length > 0 ? (
            <View style={[styles.owner, { borderColor: colors.border }]}>
              <AppText variant="bodyStrong">{t('fishery.ownerTitle')}</AppText>
              <AppText variant="label" tone="textMuted">
                {t('fishery.ownerMessage')}
              </AppText>
              <Button label={t('fishery.registerCta')} variant="secondary" onPress={toOwner} />
            </View>
          ) : undefined
        }
        refreshControl={
          <RefreshControl
            refreshing={results.status === 'loading' && results.data !== null}
            onRefresh={results.refresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.padded, columnStyle]}
        showsVerticalScrollIndicator={false}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  padded: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl },
  header: { gap: spacing.md, marginBottom: spacing.lg },
  notice: { gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg },
  gap: { height: spacing.md },
  skeletons: { gap: spacing.md },
  owner: { gap: spacing.sm, marginTop: spacing.xl, padding: spacing.lg, borderWidth: 1, borderRadius: radius.lg },
});
