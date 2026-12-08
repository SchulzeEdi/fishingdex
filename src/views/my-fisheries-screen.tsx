import { Redirect, useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef } from 'react';
import { Linking, Platform, StyleSheet, View } from 'react-native';

import { MAX_FISHERIES_PER_OWNER, formatPlace } from '@/entities/fishery';
import { useProfile, useSessionStatus } from '@/entities/user';
import {
  FisheryStatsRow,
  fetchFisheryStats,
  fetchMyFisheries,
  partnerCheckoutUrl,
  type MyFishery,
} from '@/features/fishery-manage';
import { env } from '@/shared/config';
import { formatDate, useI18n } from '@/shared/i18n';
import { useAsync } from '@/shared/lib';
import {
  AppText,
  Badge,
  Button,
  EmptyState,
  Screen,
  ScreenHeader,
  Skeleton,
  radius,
  spacing,
  useTheme,
} from '@/shared/ui';

import { BackButton } from './back-button';

/**
 * Plano Parceiro (CHG-015): no site, assinar pelo Stripe (o pagamento ativa sozinho) ou gerenciar
 * a assinatura; no app Android só o aviso — a venda é fora da Google Play.
 */
function PartnerOffer({ fishery }: { fishery: MyFishery }) {
  const { t } = useI18n();
  const profile = useProfile();
  if (Platform.OS !== 'web') {
    return fishery.isPartner ? null : (
      <AppText variant="caption" tone="textMuted">
        {t('partner.subscribeOnWeb')}
      </AppText>
    );
  }
  const monthly = partnerCheckoutUrl(env.partnerMonthlyUrl, fishery.id, profile?.email);
  const yearly = partnerCheckoutUrl(env.partnerYearlyUrl, fishery.id, profile?.email);
  if (fishery.isPartner) {
    return env.partnerPortalUrl ? (
      <Button
        label={t('partner.manage')}
        variant="ghost"
        onPress={() => void Linking.openURL(env.partnerPortalUrl)}
      />
    ) : null;
  }
  if (!monthly && !yearly) return null;
  return (
    <View style={styles.offer}>
      <AppText variant="label">{t('partner.offer')}</AppText>
      <View style={styles.itemActions}>
        {monthly ? (
          <Button
            label={t('partner.monthly')}
            variant="pro"
            onPress={() => void Linking.openURL(monthly)}
          />
        ) : null}
        {yearly ? (
          <Button
            label={t('partner.yearly')}
            variant="secondary"
            onPress={() => void Linking.openURL(yearly)}
          />
        ) : null}
      </View>
      <AppText variant="caption" tone="textMuted">
        {t('partner.activationNote')}
      </AppText>
    </View>
  );
}

function MyFisheryItem({ fishery }: { fishery: MyFishery }) {
  const router = useRouter();
  const { colors } = useTheme();
  const { t, locale } = useI18n();
  const approved = fishery.status === 'approved';
  const stats = useAsync(
    () => fetchFisheryStats(fishery.id),
    `fishery-stats:${fishery.id}`,
    approved,
  );
  const partner = fishery.isPartner;
  const place = formatPlace(fishery.city, fishery.state);

  return (
    <View
      style={[
        styles.item,
        { backgroundColor: colors.surface, borderColor: partner ? colors.primary : colors.border },
      ]}
    >
      <View style={styles.itemTop}>
        <AppText variant="heading" style={styles.itemName} numberOfLines={2}>
          {fishery.name}
        </AppText>
        <Badge
          label={t(`fishery.status.${fishery.status}`)}
          tone={approved ? 'primary' : 'muted'}
        />
      </View>
      {place ? (
        <AppText variant="label" tone="textMuted">
          {place}
        </AppText>
      ) : null}
      <AppText variant="label">
        {partner && fishery.partnerUntil
          ? t('fishery.planPartnerUntil', {
              date: formatDate(locale, new Date(fishery.partnerUntil)),
            })
          : t('fishery.planBasic')}
      </AppText>
      <AppText variant="caption" tone="textMuted">
        {t(`fishery.statusHelp.${fishery.status}`)}
      </AppText>
      {approved && stats.data ? (
        <View style={styles.stats}>
          <AppText variant="caption" tone="textMuted">
            {t('fisheryStats.title')}
          </AppText>
          <FisheryStatsRow stats={stats.data} />
        </View>
      ) : null}
      {approved ? <PartnerOffer fishery={fishery} /> : null}
      <View style={styles.itemActions}>
        <Button
          label={t('fishery.edit')}
          variant="secondary"
          onPress={() => router.push({ pathname: '/fishery-edit', params: { id: fishery.id } })}
        />
        <Button
          label={t('myFisheries.view')}
          variant="ghost"
          onPress={() => router.push(`/fisheries/${fishery.id}`)}
        />
      </View>
    </View>
  );
}

/** Área do dono: seus pesqueiros, status da análise, plano e números. */
export function MyFisheriesScreen() {
  const router = useRouter();
  const { t } = useI18n();
  const status = useSessionStatus();
  const profile = useProfile();
  const list = useAsync(fetchMyFisheries, `my-fisheries:${profile?.id}`, status === 'signedIn');

  // Volta da edição: recarrega (a primeira vez o useAsync já carregou).
  const { refresh } = list;
  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      refresh();
    }, [refresh]),
  );

  if (status === 'signedOut') return <Redirect href="/auth" />;

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/profile'));
  const items = list.data ?? [];
  const canAdd = items.length < MAX_FISHERIES_PER_OWNER;
  const add = () => router.push('/fishery-edit');

  return (
    <Screen scroll>
      <BackButton onPress={goBack} label={t('species.back')} />
      <ScreenHeader title={t('myFisheries.title')} subtitle={t('myFisheries.subtitle')} />

      {list.status === 'loading' && list.data === null ? (
        <View style={styles.list}>
          <Skeleton height={160} rounded={radius.lg} />
        </View>
      ) : list.status === 'error' && list.data === null ? (
        <EmptyState
          icon="wifi-off"
          title={t('error.offlineTitle')}
          message={t('fishery.loadError')}
          actionLabel={t('error.retry')}
          actionVariant="secondary"
          onAction={list.refresh}
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon="map-pin"
          title={t('myFisheries.emptyTitle')}
          message={t('myFisheries.emptyMessage')}
          actionLabel={t('myFisheries.add')}
          onAction={add}
        />
      ) : (
        <View style={styles.list}>
          {items.map((f) => (
            <MyFisheryItem key={f.id} fishery={f} />
          ))}
          {canAdd ? (
            <Button
              label={t('myFisheries.add')}
              variant="secondary"
              icon="plus"
              block
              onPress={add}
            />
          ) : null}
        </View>
      )}

      <View style={styles.how}>
        <AppText variant="overline" tone="textMuted">
          {t('myFisheries.howTitle')}
        </AppText>
        <AppText variant="label" tone="textMuted">
          {t('myFisheries.how1')}
        </AppText>
        <AppText variant="label" tone="textMuted">
          {t('myFisheries.how2')}
        </AppText>
        <AppText variant="label" tone="textMuted">
          {t('myFisheries.how3')}
        </AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.md, marginTop: spacing.md },
  item: { gap: spacing.xs, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1 },
  itemTop: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  itemName: { flex: 1 },
  stats: { gap: spacing.xs, marginTop: spacing.sm },
  itemActions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
  offer: { gap: spacing.xs, marginTop: spacing.sm },
  how: { gap: spacing.xs, marginTop: spacing.xl },
});
