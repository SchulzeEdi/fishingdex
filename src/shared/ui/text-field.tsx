import { useState } from 'react';
import { StyleSheet, TextInput, View, type KeyboardTypeOptions, type TextInputProps } from 'react-native';

import { Icon } from './icon/icon';
import type { IconName } from './icon/icons';
import { AppText } from './text';
import { useTheme } from './theme';
import { radius, size, spacing, textStyles } from './tokens';

interface TextFieldProps {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  /** Unidade à direita (cm, kg). */
  unit?: string;
  /** Ícone à esquerda (busca). */
  icon?: IconName;
  help?: string;
  /** Mensagem de erro: borda danger + ícone alert (nunca só a cor). */
  error?: string;
  disabled?: boolean;
  keyboardType?: KeyboardTypeOptions;
  autoCapitalize?: 'none' | 'sentences' | 'words';
  maxLength?: number;
  returnKeyType?: 'done' | 'next' | 'search';
  secureTextEntry?: boolean;
  /** Texto longo (descrição): caixa de várias linhas. */
  multiline?: boolean;
  /**
   * Preenchimento automático do sistema. Sem valor, só senha e e-mail o usam; passe 'off' em
   * campos que não são dado pessoal (o Android chegou a pôr o nome da conta na vara/molinete).
   */
  autoComplete?: TextInputProps['autoComplete'];
  onFocus?: () => void;
  onBlur?: () => void;
}

/** Campo com label sempre visível. Foco: borda primary + halo accent. */
export function TextField({
  label,
  value,
  onChangeText,
  placeholder,
  unit,
  icon,
  help,
  error,
  disabled,
  keyboardType,
  autoCapitalize,
  maxLength,
  returnKeyType,
  secureTextEntry,
  multiline,
  autoComplete,
  onFocus,
  onBlur,
}: TextFieldProps) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  const borderColor = error ? colors.danger : focused ? colors.primary : colors.borderStrong;

  return (
    <View style={styles.field}>
      <AppText variant="label">{label}</AppText>
      <View
        style={[
          styles.halo,
          { borderColor: focused && !error ? colors.accent + '73' : 'transparent' },
        ]}
      >
        <View
          style={[
            styles.input,
            multiline && styles.inputMultiline,
            { borderColor, backgroundColor: disabled ? colors.surfaceMuted : colors.surface },
          ]}
        >
          {icon ? <Icon name={icon} size={18} color={colors.textMuted} /> : null}
          <TextInput
            value={value}
            onChangeText={onChangeText}
            placeholder={placeholder}
            placeholderTextColor={colors.textMuted}
            editable={!disabled}
            keyboardType={keyboardType}
            autoCapitalize={autoCapitalize}
            maxLength={maxLength}
            returnKeyType={returnKeyType}
            secureTextEntry={secureTextEntry}
            multiline={multiline}
            textAlignVertical={multiline ? 'top' : undefined}
            autoComplete={
              autoComplete ??
              (secureTextEntry ? 'password' : keyboardType === 'email-address' ? 'email' : undefined)
            }
            onFocus={() => {
              setFocused(true);
              onFocus?.();
            }}
            onBlur={() => {
              setFocused(false);
              onBlur?.();
            }}
            accessibilityLabel={label}
            accessibilityHint={error ?? help}
            style={[styles.native, multiline && styles.nativeMultiline, { color: disabled ? colors.textMuted : colors.text }]}
          />
          {unit ? (
            <AppText variant="label" style={[styles.unit, { color: colors.textMuted }]}>
              {unit}
            </AppText>
          ) : null}
        </View>
      </View>
      {error ? (
        <View style={styles.help} accessibilityLiveRegion="polite">
          <Icon name="alert" size={14} color={colors.danger} />
          <AppText variant="caption" tone="danger" style={styles.helpText}>
            {error}
          </AppText>
        </View>
      ) : help ? (
        <AppText variant="caption" tone="textMuted">
          {help}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  halo: { borderWidth: 3, borderRadius: radius.md + 3, margin: -3 },
  input: {
    height: size.controlHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  inputMultiline: { height: undefined, minHeight: 120, alignItems: 'flex-start', paddingVertical: spacing.sm },
  native: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 0,
    fontFamily: textStyles.body.fontFamily,
    fontSize: textStyles.body.fontSize,
  },
  nativeMultiline: { minHeight: 100, lineHeight: textStyles.body.lineHeight },
  unit: { fontFamily: textStyles.bodyStrong.fontFamily },
  help: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  helpText: { flexShrink: 1 },
});
