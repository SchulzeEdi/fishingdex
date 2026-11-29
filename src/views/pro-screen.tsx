import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { usePlan, useProfile } from '@/entities/user';
import { PaywallCard } from '@/features/subscribe-pro';
import { useI18n } from '@/shared/i18n';
import { Button, Screen, ScreenHeader, spacing } from '@/shared/ui';

/** "Remover anúncios": o paywall do Pro em tela própria (aberto a partir de um anúncio). */
export function ProScreen() {
  const router = useRouter();
  const { t } = useI18n();
  const plan = usePlan();
  const profile = useProfile();
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  // Assinou: fecha sozinho.
  useEffect(() => {
    if (plan === 'pro') close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan]);

  return (
    <Screen scroll edges={['top', 'bottom']}>
      <ScreenHeader
        title={t('plan.pro')}
        right={<Button label={t('register.cancel')} variant="ghost" onPress={close} />}
      />
      <View style={styles.card}>
        <PaywallCard
          icon="star-fill"
          title={t('paywall.proTitle')}
          message={t('paywall.proMessage')}
          country={profile?.country}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: spacing.lg },
});
