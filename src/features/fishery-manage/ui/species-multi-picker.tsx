import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { searchSpecies, speciesName, type FishSpecies } from '@/entities/fish-species';
import { useI18n } from '@/shared/i18n';
import { AppText, FilterChip, Icon, TextField, radius, spacing, useTheme } from '@/shared/ui';

import { toggleItem } from '../model/fishery-form';

interface SpeciesMultiPickerProps {
  /** Catálogo da região do pesqueiro. */
  species: readonly FishSpecies[];
  value: string[];
  onChange: (ids: string[]) => void;
}

const MAX_RESULTS = 6;

/** Espécies que tem no pesqueiro: busca sem acento + selecionadas como chips (toque tira). */
export function SpeciesMultiPicker({ species, value, onChange }: SpeciesMultiPickerProps) {
  const { colors } = useTheme();
  const { t, locale } = useI18n();
  const [query, setQuery] = useState('');
  const byId = useMemo(() => new Map(species.map((s) => [s.id, s])), [species]);
  const results = useMemo(
    () => (query.trim().length >= 2 ? searchSpecies(species, query).slice(0, MAX_RESULTS) : []),
    [species, query],
  );

  return (
    <View style={styles.field}>
      <TextField
        label={t('fisheryEdit.species')}
        value={query}
        onChangeText={setQuery}
        placeholder={t('register.speciesSearch')}
        icon="search"
        help={t('fisheryEdit.speciesHelp')}
        autoCapitalize="none"
        returnKeyType="search"
      />
      {results.length > 0 ? (
        <View style={[styles.list, { borderColor: colors.border, backgroundColor: colors.surface }]}>
          {results.map((s, i) => {
            const selected = value.includes(s.id);
            return (
              <Pressable
                key={s.id}
                onPress={() => onChange(toggleItem(value, s.id))}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: selected }}
                accessibilityLabel={speciesName(s, locale)}
                style={({ pressed }) => [
                  styles.option,
                  i > 0 && { borderTopWidth: 1, borderTopColor: colors.border },
                  pressed && { backgroundColor: colors.surfaceMuted },
                ]}
              >
                <AppText variant="body" numberOfLines={1} style={styles.optionText}>
                  {speciesName(s, locale)}
                </AppText>
                <Icon name={selected ? 'check' : 'plus'} size={18} color={selected ? colors.primary : colors.textMuted} />
              </Pressable>
            );
          })}
        </View>
      ) : null}
      {value.length > 0 ? (
        <View style={styles.chips}>
          {value.map((id) => {
            const s = byId.get(id);
            return (
              <FilterChip
                key={id}
                label={s ? speciesName(s, locale) : id}
                selected
                onPress={() => onChange(toggleItem(value, id))}
              />
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.sm },
  list: { borderWidth: 1, borderRadius: radius.md, overflow: 'hidden' },
  option: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  optionText: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
