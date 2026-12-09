import { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { SPECIES_SEED, speciesName } from '@/entities/fish-species';
import { useI18n } from '@/shared/i18n';
import { FilterChip, spacing } from '@/shared/ui';

import type { CatchPoint } from '../model/catch-point';
import { baitOptions, speciesOptions, toggleFilter, type PointFilters } from '../model/filters';

const SPECIES = new Map(SPECIES_SEED.map((s) => [s.id, s]));

interface MyPointsFiltersProps {
  /** Todos os pontos (as opções não somem ao filtrar). */
  points: readonly CatchPoint[];
  filters: PointFilters;
  onChange: (next: PointFilters) => void;
}

/** Filtros do mapa dos meus pontos: uma linha de espécies e uma de iscas (CA-3). */
export function MyPointsFilters({ points, filters, onChange }: MyPointsFiltersProps) {
  const { t, locale } = useI18n();
  const species = useMemo(() => speciesOptions(points), [points]);
  const baits = useMemo(() => baitOptions(points), [points]);
  const nameOf = (id: string) => {
    const s = SPECIES.get(id);
    return s ? speciesName(s, locale) : id;
  };

  return (
    <View style={styles.root}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        <FilterChip
          label={t('myMap.allSpecies')}
          selected={filters.speciesId === null}
          onPress={() => onChange(toggleFilter(filters, 'speciesId', null))}
        />
        {species.map((o) => (
          <FilterChip
            key={o.value}
            label={t('myMap.option', { label: nameOf(o.value), n: o.count })}
            selected={filters.speciesId === o.value}
            onPress={() => onChange(toggleFilter(filters, 'speciesId', o.value))}
          />
        ))}
      </ScrollView>
      {baits.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.row}
        >
          <FilterChip
            label={t('myMap.allBaits')}
            selected={filters.bait === null}
            onPress={() => onChange(toggleFilter(filters, 'bait', null))}
          />
          {baits.map((o) => (
            <FilterChip
              key={o.value}
              label={t('myMap.option', { label: o.label, n: o.count })}
              selected={filters.bait === o.value}
              onPress={() => onChange(toggleFilter(filters, 'bait', o.value))}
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
