import { StyleSheet, View } from 'react-native';

import { getDeviceLocation, showAlert } from '@/shared/device';
import { useI18n } from '@/shared/i18n';
import { AppText, Button, Icon, radius, spacing, useTheme } from '@/shared/ui';

import {
  finishLocating,
  formatGeoPoint,
  removeLocation,
  startLocating,
  type LocationField,
} from '../model/catch-location';

interface CatchLocationFieldProps {
  value: LocationField;
  onChange: (next: LocationField) => void;
}

/**
 * "Usar minha localização" (T-28): opcional, grava o ponto da captura (só o dono vê, no mapa dos
 * meus pontos). No site usa a geolocalização do navegador (expo-location web). Sem permissão ou
 * erro, a captura segue sem ponto e o app avisa.
 */
export function CatchLocationField({ value, onChange }: CatchLocationFieldProps) {
  const { colors } = useTheme();
  const { t } = useI18n();

  const locate = async () => {
    onChange(startLocating(value));
    const result = await getDeviceLocation('precise');
    const { field, notice } = finishLocating(value, result);
    onChange(field);
    if (notice) showAlert(t('register.location'), t(notice));
  };

  if (value.status === 'saved' && value.point) {
    const coords = formatGeoPoint(value.point);
    return (
      <View style={[styles.saved, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View
          style={styles.savedInfo}
          accessible
          accessibilityLabel={t('register.locationSavedA11y', { coords })}
        >
          <Icon name="map-pin" size={18} color={colors.primary} />
          <View style={styles.savedText}>
            <AppText variant="bodyStrong">{t('register.locationSaved')}</AppText>
            <AppText variant="caption" tone="textMuted" tabular>
              {coords}
            </AppText>
            <AppText variant="caption" tone="textMuted">
              {t('register.locationSavedHelp')}
            </AppText>
          </View>
        </View>
        <Button
          label={t('register.locationRemove')}
          variant="ghost"
          onPress={() => onChange(removeLocation())}
          style={styles.removeBtn}
        />
      </View>
    );
  }

  return (
    <View style={styles.field}>
      <AppText variant="label">{t('register.location')}</AppText>
      <Button
        label={t('register.locationUse')}
        variant="secondary"
        icon="map-pin"
        block
        loading={value.status === 'locating'}
        onPress={() => void locate()}
      />
      <AppText variant="caption" tone="textMuted">
        {t('register.locationHelp')}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.sm },
  saved: {
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.xs,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  savedInfo: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  savedText: { flex: 1, gap: spacing.xxs },
  removeBtn: { alignSelf: 'flex-end' },
});
