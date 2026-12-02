import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';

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
import { MapView, countryView, type MapMarker, type MapTheme } from '@/shared/map';
import {
  AppText,
  Button,
  EmptyState,
  Icon,
  Screen,
  ScreenHeader,
  SegmentedControl,
  Skeleton,
  TextField,
  columnStyle,
  radius,
  spacing,
  useTheme,
} from '@/shared/ui';
import { FisheryCard } from '@/widgets/fishery-card';

import { TAB_BAR_SPACE } from './layout';

const SPECIES = new Map(SPECIES_SEED.map((s) => [s.id, s]));
/** No mapa cabem mais pinos que na lista (limite do servidor: 100). */
const MAP_LIMIT = 100;

type LocationState = 'locating' | 'ok' | 'denied' | 'unavailable';
type ViewMode = 'list' | 'map';

/** Aba Pesqueiros: perto de você (ou por nome/cidade), em lista ou no mapa. Parceiros no topo. */
export function FisheriesScreen({ speciesId }: { speciesId?: string }) {
  const router = useRouter();
  const { colors, scheme } = useTheme();
  const { t, locale } = useI18n();
  const profile = useProfile();
  const [filters, setFilters] = useState<FisheryFilters>({ ...DEFAULT_FILTERS, speciesId: speciesId ?? null });
  const [queryInput, setQueryInput] = useState('');
  const [origin, setOrigin] = useState<SearchOrigin | null>(null);
  const [location, setLocation] = useState<LocationState>('locating');
  const [mode, setMode] = useState<ViewMode>('list');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // "Onde pescar" na ficha da espécie abre esta aba com a espécie: aplica o filtro novo.
  const [lastSpecies, setLastSpecies] = useState(speciesId);
  if (speciesId !== lastSpecies) {
    setLastSpecies(speciesId);
    setFilters((f) => ({ ...f, speciesId: speciesId ?? null }));
  }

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
    () => searchFisheries(filters, origin, country, MAP_LIMIT),
    searchKey(filters, origin, country),
    location !== 'locating',
  );
  const list = useMemo(() => results.data ?? [], [results.data]);
  const selected = selectedId ? list.find((f) => f.id === selectedId) : undefined;

  const namesOf = useMemo(
    () => (f: FisherySummary) =>
      f.species.map((id) => SPECIES.get(id)).flatMap((s) => (s ? [speciesName(s, locale)] : [])),
    [locale],
  );
  const filteredSpecies = filters.speciesId ? SPECIES.get(filters.speciesId) : undefined;

  const markers = useMemo<MapMarker[]>(
    () => list.map((f) => ({ id: f.id, lat: f.lat, lng: f.lng, title: f.name, highlight: f.isPartner })),
    [list],
  );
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
  const fitKey = `${markers.map((m) => m.id).join(',')}|${origin ? `${origin.lat.toFixed(2)},${origin.lng.toFixed(2)}` : ''}`;

  const toOwner = () => router.push('/my-fisheries');
  const open = (id: string) => router.push(`/fisheries/${id}`);

  const header = (
    <View style={styles.header}>
      <ScreenHeader title={t('fishery.title')} subtitle={t('fishery.subtitle')} />
      <SegmentedControl
        accessibilityLabel={t('fishery.title')}
        stretch
        value={mode}
        onChange={(m) => {
          setMode(m);
          setSelectedId(null);
        }}
        options={[
          { value: 'list', label: t('fishery.viewList') },
          { value: 'map', label: t('fishery.viewMap'), icon: 'map-pin' },
        ]}
      />
      {location === 'denied' || location === 'unavailable' ? (
        <View style={[styles.notice, { backgroundColor: colors.surfaceMuted }]}>
          <AppText variant="label" tone="textMuted">
            {t(location === 'denied' ? 'fishery.locationDenied' : 'fishery.locationUnavailable')}
          </AppText>
          <Button label={t('fishery.useLocation')} variant="secondary" icon="map-pin" onPress={locate} />
        </View>
      ) : null}
      {mode === 'list' ? (
        <TextField
          label={t('fishery.search')}
          value={queryInput}
          onChangeText={setQueryInput}
          placeholder={t('fishery.searchPlaceholder')}
          icon="search"
          autoCapitalize="none"
          returnKeyType="search"
        />
      ) : null}
      <FisheryFiltersBar
        filters={filters}
        onChange={setFilters}
        hasOrigin={origin !== null}
        speciesLabel={filteredSpecies ? speciesName(filteredSpecies, locale) : null}
      />
    </View>
  );

  const loading = location === 'locating' || (results.status === 'loading' && results.data === null);

  if (mode === 'map') {
    return (
      <Screen>
        <View style={[styles.padded, styles.mapHeader]}>{header}</View>
        <View style={[styles.mapArea, { paddingBottom: TAB_BAR_SPACE }]}>
          <MapView
            markers={markers}
            user={origin}
            selectedId={selectedId}
            fallback={fallback}
            fitKey={fitKey}
            theme={mapTheme}
            onSelect={setSelectedId}
            accessibilityLabel={t('fishery.mapLabel')}
            style={styles.map}
          />
          {!loading && list.length === 0 ? (
            <View style={[styles.mapNotice, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <AppText variant="label">{t('fishery.emptyTitle')}</AppText>
            </View>
          ) : null}
          {selected ? (
            <View style={[styles.selected, { bottom: TAB_BAR_SPACE + spacing.sm }]}>
              <FisheryCard fishery={selected} speciesNames={namesOf(selected)} onPress={() => open(selected.id)} />
              <Pressable
                onPress={() => setSelectedId(null)}
                accessibilityRole="button"
                accessibilityLabel={t('fishery.close')}
                hitSlop={8}
                style={[styles.close, { backgroundColor: colors.surface, borderColor: colors.border }]}
              >
                <View style={styles.closeIcon}>
                  <Icon name="plus" size={18} color={colors.text} />
                </View>
              </Pressable>
            </View>
          ) : null}
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <FlatList
        data={loading ? [] : list}
        keyExtractor={(f) => f.id}
        renderItem={({ item }) => (
          <FisheryCard fishery={item} speciesNames={namesOf(item)} onPress={() => open(item.id)} />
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
        contentContainerStyle={[styles.padded, columnStyle, { paddingBottom: TAB_BAR_SPACE }]}
        showsVerticalScrollIndicator={false}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  padded: { paddingHorizontal: spacing.lg },
  header: { gap: spacing.md, marginBottom: spacing.lg },
  mapHeader: { ...columnStyle },
  notice: { gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg },
  gap: { height: spacing.md },
  skeletons: { gap: spacing.md },
  owner: { gap: spacing.sm, marginTop: spacing.xl, padding: spacing.lg, borderWidth: 1, borderRadius: radius.lg },
  mapArea: { flex: 1 },
  map: { flex: 1 },
  mapNotice: {
    position: 'absolute',
    top: spacing.md,
    alignSelf: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  selected: { position: 'absolute', left: spacing.lg, right: spacing.lg },
  close: {
    position: 'absolute',
    top: -spacing.sm,
    right: -spacing.sm,
    width: 32,
    height: 32,
    borderRadius: radius.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeIcon: { transform: [{ rotate: '45deg' }] },
});
