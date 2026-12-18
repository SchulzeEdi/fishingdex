import { StyleSheet, View } from 'react-native';

import { useI18n, type Messages } from '@/shared/i18n';
import { AppText, TextField, spacing } from '@/shared/ui';

import {
  GEAR_FIELDS,
  GEAR_MAX_LENGTH,
  type GearErrors,
  type GearField,
  type GearInput,
} from '../model/catch-extras';

const LABEL: Record<GearField, keyof Messages> = {
  rod: 'register.rod',
  reel: 'register.reel',
  line: 'register.line',
};

const PLACEHOLDER: Record<GearField, keyof Messages> = {
  rod: 'register.rodPlaceholder',
  reel: 'register.reelPlaceholder',
  line: 'register.linePlaceholder',
};

interface GearFieldsProps {
  value: GearInput;
  onChange: (field: GearField, text: string) => void;
  errors?: GearErrors;
}

/** Vara, molinete/carretilha e linha (T-28): opcionais, texto curto, só o dono vê. */
export function GearFields({ value, onChange, errors = {} }: GearFieldsProps) {
  const { t } = useI18n();
  return (
    <View style={styles.group}>
      <View style={styles.header}>
        <AppText variant="label">{t('register.gear')}</AppText>
        <AppText variant="caption" tone="textMuted">
          {t('register.gearHelp')}
        </AppText>
      </View>
      {GEAR_FIELDS.map((field) => {
        const error = errors[field];
        return (
          <TextField
            key={field}
            label={t(LABEL[field])}
            value={value[field]}
            onChangeText={(text) => onChange(field, text)}
            placeholder={t(PLACEHOLDER[field])}
            maxLength={GEAR_MAX_LENGTH}
            autoComplete="off"
            error={error ? t(error.key, error.params) : undefined}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.md },
  header: { gap: spacing.xxs },
});
