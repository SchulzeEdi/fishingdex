import { useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Pressable, StyleSheet, View } from 'react-native';

import {
  MIN_PASSWORD_LENGTH,
  confirmPasswordReset,
  requestPasswordReset,
} from '@/features/session';
import { toAppError } from '@/shared/api';
import { useI18n } from '@/shared/i18n';
import {
  AppText,
  Button,
  Icon,
  Screen,
  ScreenHeader,
  TextField,
  radius,
  spacing,
  useTheme,
} from '@/shared/ui';

import { BackButton } from './back-button';

const KNOWN = [
  'invalid_code',
  'same_password',
  'weak_password',
  'invalid_email',
  'rate_limited',
  'network',
] as const;

/** Esqueci a senha (CHG-012): e-mail → código de 6 dígitos + senha nova → já entra na conta. */
export function ResetPasswordScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { t } = useI18n();
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/auth'));
  const fail = (e: unknown) => {
    const c = toAppError(e).code;
    setError(
      t(
        `error.${(KNOWN as readonly string[]).includes(c) ? (c as (typeof KNOWN)[number]) : 'unknown'}`,
      ),
    );
  };

  const send = async () => {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError(t('error.invalid_email'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await requestPasswordReset(email);
      setStep('code');
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    if (!/^\d{6}$/.test(code.trim())) {
      setError(t('reset.codeInvalid'));
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(t('error.weak_password'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await confirmPasswordReset(email, code, password);
      router.replace('/');
    } catch (e) {
      fail(e);
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.fill}>
      <Screen scroll edges={['top', 'bottom']} keyboardShouldPersistTaps="handled">
        <BackButton onPress={goBack} label={t('species.back')} />
        <ScreenHeader title={t('reset.title')} />
        <View style={styles.form}>
          {step === 'email' ? (
            <>
              <AppText tone="textMuted">{t('reset.emailHelp')}</AppText>
              <TextField
                label={t('auth.email')}
                value={email}
                onChangeText={(v) => {
                  setEmail(v);
                  setError(null);
                }}
                placeholder={t('auth.emailPlaceholder')}
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </>
          ) : (
            <>
              <AppText tone="textMuted">{t('reset.sent', { email: email.trim() })}</AppText>
              <TextField
                label={t('reset.code')}
                value={code}
                onChangeText={(v) => {
                  setCode(v.replace(/\D/g, ''));
                  setError(null);
                }}
                placeholder="000000"
                keyboardType="number-pad"
                maxLength={6}
              />
              <TextField
                label={t('reset.newPassword')}
                value={password}
                onChangeText={(v) => {
                  setPassword(v);
                  setError(null);
                }}
                secureTextEntry
                autoCapitalize="none"
                help={t('auth.passwordHelp')}
              />
            </>
          )}

          {error ? (
            <View
              style={[styles.alert, { borderColor: colors.danger }]}
              accessibilityLiveRegion="polite"
            >
              <Icon name="alert" size={18} color={colors.danger} />
              <AppText variant="label" tone="danger" style={styles.alertText}>
                {error}
              </AppText>
            </View>
          ) : null}

          {step === 'email' ? (
            <Button label={t('reset.send')} block loading={busy} onPress={() => void send()} />
          ) : (
            <>
              <Button
                label={t('reset.confirm')}
                block
                loading={busy}
                onPress={() => void confirm()}
              />
              <Pressable
                onPress={() => void send()}
                accessibilityRole="button"
                disabled={busy}
                style={styles.link}
              >
                <AppText variant="label" tone="primary" align="center">
                  {t('reset.resend')}
                </AppText>
              </Pressable>
            </>
          )}
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  form: { gap: spacing.lg, marginTop: spacing.md },
  alert: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  alertText: { flex: 1 },
  link: { paddingVertical: spacing.sm },
});
