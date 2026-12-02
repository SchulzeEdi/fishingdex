import { ScrollView, StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n';
import { FilterChip, spacing } from '@/shared/ui';

import { RADIUS_OPTIONS, type FisheryFilters, type KindFilter } from '../model/filters';

interface FisheryFiltersBarProps {
  filters: FisheryFilters;
  onChange: (next: FisheryFilters) => void;
  /** Raio só faz sentido com a posição do pescador. */
  hasOrigin: boolean;
  /** Nome da espécie filtrada (vindo da ficha da espécie), para mostrar e poder tirar. */
  speciesLabel?: string | null;
}

const KINDS: readonly KindFilter[] = ['all', 'sport', 'harvest'];

/** Filtros da busca: tipo, camping, espécie e raio. */
export function FisheryFiltersBar({ filters, onChange, hasOrigin, speciesLabel }: FisheryFiltersBarProps) {
  const { t } = useI18n();
  const set = (patch: Partial<FisheryFilters>) => onChange({ ...filters, ...patch });

  return (
    <View style={styles.root}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {KINDS.map((k) => (
          <FilterChip
            key={k}
            label={t(k === 'all' ? 'fishery.filterAll' : `fishery.kind.${k}`)}
            selected={filters.kind === k}
            onPress={() => set({ kind: k })}
          />
        ))}
        <FilterChip
          label={t('fishery.camping')}
          selected={filters.camping}
          onPress={() => set({ camping: !filters.camping })}
        />
        {filters.speciesId && speciesLabel ? (
          <FilterChip
            label={t('fishery.speciesFilter', { species: speciesLabel })}
            selected
            onPress={() => set({ speciesId: null })}
          />
        ) : null}
      </ScrollView>
      {hasOrigin ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
          {RADIUS_OPTIONS.map((r) => (
            <FilterChip
              key={r}
              label={t('fishery.radius', { km: r })}
              selected={filters.radiusKm === r}
              onPress={() => set({ radiusKm: r })}
            />
          ))}
        </ScrollView>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.sm },
  row: { gap: spacing.sm },
});
