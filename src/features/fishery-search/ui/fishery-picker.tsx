import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { formatDistance, formatPlace, type FisherySummary } from '@/entities/fishery';
import { getDeviceLocation } from '@/shared/device';
import { useI18n } from '@/shared/i18n';
import { useAsync } from '@/shared/lib';
import { AppText, Button, Icon, TextField, radius, spacing, useTheme } from '@/shared/ui';

import { searchFisheries } from '../api/search.api';
import { DEFAULT_FILTERS, searchKey, type SearchOrigin } from '../model/filters';

export interface PickedFishery {
  id: string;
  name: string;
}

interface FisheryPickerProps {
  value: PickedFishery | null;
  onChange: (fishery: PickedFishery | null) => void;
  /** País do perfil (busca por nome sem localização). */
  country: string | null;
}

const MAX_RESULTS = 6;

/** "Onde você pescou": pesqueiros perto (ou pelo nome) para a captura entrar no ranking do local. */
export function FisheryPicker({ value, onChange, country }: FisheryPickerProps) {
  const { colors } = useTheme();
  const { t, locale } = useI18n();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [origin, setOrigin] = useState<SearchOrigin | null>(null);
  const [located, setLocated] = useState(false);

  useEffect(() => {
    if (!open || located) return;
    let active = true;
    getDeviceLocation('approximate').then((r) => {
      if (!active) return;
      if (r.status === 'ok') setOrigin({ lat: r.lat, lng: r.lng });
      setLocated(true);
    });
    return () => {
      active = false;
    };
  }, [open, located]);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query), 400);
    return () => clearTimeout(timer);
  }, [query]);

  const filters = { ...DEFAULT_FILTERS, radiusKm: 50 as const, query: debounced };
  const results = useAsync(
    () => searchFisheries(filters, origin, country),
    `picker:${searchKey(filters, origin, country)}`,
    open && located,
  );
  const list: FisherySummary[] = (results.data ?? []).slice(0, MAX_RESULTS);

  if (value) {
    return (
      <View style={styles.field}>
        <AppText variant="label">{t('register.fishery')}</AppText>
        <View style={[styles.selected, { borderColor: colors.primary, backgroundColor: colors.surface }]}>
          <Icon name="map-pin" size={18} color={colors.primary} />
          <AppText variant="bodyStrong" numberOfLines={1} style={styles.grow}>
            {value.name}
          </AppText>
          <Button label={t('register.fisheryRemove')} variant="ghost" onPress={() => onChange(null)} />
        </View>
        <AppText variant="caption" tone="textMuted">
          {t('register.fisheryHelp')}
        </AppText>
      </View>
    );
  }

  if (!open) {
    return (
      <View style={styles.field}>
        <Button label={t('register.fisheryPick')} variant="secondary" icon="map-pin" onPress={() => setOpen(true)} />
        <AppText variant="caption" tone="textMuted">
          {t('register.fisheryHelp')}
        </AppText>
      </View>
    );
  }

  const loading = !located || (results.status === 'loading' && results.data === null);

  return (
    <View style={styles.field}>
      <TextField
        label={t('register.fishery')}
        value={query}
        onChangeText={setQuery}
        placeholder={t('fishery.searchPlaceholder')}
        icon="search"
        autoCapitalize="none"
        returnKeyType="search"
      />
      <View style={[styles.list, { borderColor: colors.border, backgroundColor: colors.surface }]}>
        {loading ? (
          <AppText variant="label" tone="textMuted" style={styles.none}>
            {t('register.fisheryLoading')}
          </AppText>
        ) : list.length === 0 ? (
          <AppText variant="label" tone="textMuted" style={styles.none}>
            {t('register.fisheryNone')}
          </AppText>
        ) : (
          list.map((f, i) => {
            const meta = [formatPlace(f.city, f.state), f.distanceKm !== null ? formatDistance(locale, f.distanceKm) : null]
              .filter(Boolean)
              .join(' · ');
            return (
              <Pressable
                key={f.id}
                onPress={() => {
                  onChange({ id: f.id, name: f.name });
                  setOpen(false);
                  setQuery('');
                }}
                accessibilityRole="button"
                accessibilityLabel={f.name}
                style={({ pressed }) => [
                  styles.option,
                  i > 0 && { borderTopWidth: 1, borderTopColor: colors.border },
                  pressed && { backgroundColor: colors.surfaceMuted },
                ]}
              >
                <View style={styles.grow}>
                  <AppText variant="body" numberOfLines={1}>
                    {f.name}
                  </AppText>
                  {meta ? (
                    <AppText variant="caption" tone="textMuted" numberOfLines={1}>
                      {meta}
                    </AppText>
                  ) : null}
                </View>
                <Icon name="chevron-right" size={18} color={colors.textMuted} />
              </Pressable>
            );
          })
        )}
      </View>
      <Button label={t('register.cancel')} variant="ghost" onPress={() => setOpen(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.sm },
  grow: { flex: 1, minWidth: 0 },
  selected: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingLeft: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  list: { borderWidth: 1, borderRadius: radius.md, overflow: 'hidden' },
  option: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  none: { padding: spacing.md },
});
