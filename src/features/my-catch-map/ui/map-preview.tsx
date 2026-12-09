import { StyleSheet, View } from 'react-native';

import { useI18n } from '@/shared/i18n';
import { FilterChip, radius, spacing, useTheme } from '@/shared/ui';

/** Pinos de exemplo (posição relativa), só para a prévia. */
const PINS = [
  { top: '24%', left: '22%' },
  { top: '32%', left: '58%' },
  { top: '48%', left: '38%' },
  { top: '56%', left: '72%' },
  { top: '70%', left: '28%' },
] as const;

/** O card do Pro por cima (com planos e "Restaurar compra") tem ~560 px: a prévia passa disso. */
const PREVIEW_MIN_HEIGHT = 640;

const noop = () => undefined;

/**
 * Prévia de exemplo atrás do convite do Pro (CA-4): parece o mapa com filtros e pinos, mas não
 * carrega mapa nem dados de ninguém. Alta o bastante para o card do Pro caber por cima.
 */
export function MyMapPreview() {
  const { colors } = useTheme();
  const { t } = useI18n();
  return (
    <View
      style={[styles.root, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}
    >
      <View style={styles.chips}>
        <FilterChip label={t('myMap.allSpecies')} selected onPress={noop} />
        <FilterChip label={t('myMap.allBaits')} selected={false} onPress={noop} />
      </View>
      <View style={[styles.water, styles.lake, { backgroundColor: colors.accent }]} />
      <View style={[styles.water, styles.river, { backgroundColor: colors.accent }]} />
      {PINS.map((pin) => (
        <View
          key={`${pin.top}-${pin.left}`}
          style={[
            styles.pin,
            pin,
            { backgroundColor: colors.primary, borderColor: colors.surface },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    minHeight: PREVIEW_MIN_HEIGHT,
    borderWidth: 1,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  chips: { flexDirection: 'row', gap: spacing.sm, padding: spacing.md },
  water: { position: 'absolute', opacity: 0.25, borderRadius: radius.full },
  lake: { top: '38%', left: '8%', width: '45%', height: '22%' },
  river: { top: '60%', left: '45%', width: '60%', height: '8%' },
  pin: {
    position: 'absolute',
    width: spacing.xl,
    height: spacing.xl,
    borderRadius: radius.full,
    borderWidth: spacing.xxs,
  },
});
