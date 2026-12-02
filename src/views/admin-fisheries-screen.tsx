import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { formatPlace, type FisheryStatus } from '@/entities/fishery';
import { useSessionStatus } from '@/entities/user';
import {
  fetchFisheriesForReview,
  fetchIsAdmin,
  setFisheryPartner,
  setFisheryStatus,
  type ReviewFishery,
} from '@/features/fishery-admin';
import { formatDate, useI18n } from '@/shared/i18n';
import { useAsync } from '@/shared/lib';
import {
  AppText,
  Button,
  EmptyState,
  Screen,
  ScreenHeader,
  SegmentedControl,
  Skeleton,
  radius,
  spacing,
  useTheme,
} from '@/shared/ui';

import { BackButton } from './back-button';

function ReviewItem({ item, onDone }: { item: ReviewFishery; onDone: () => void }) {
  const router = useRouter();
  const { colors } = useTheme();
  const { t, locale } = useI18n();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const partner = item.isPartner;

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError(false);
    try {
      await action();
      onDone();
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.item, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <AppText variant="heading">{item.name}</AppText>
      <AppText variant="label" tone="textMuted">
        {[formatPlace(item.city, item.state), t(`country.${item.country}`), t(`fishery.kind.${item.kind}`)]
          .filter(Boolean)
          .join(' · ')}
      </AppText>
      <AppText variant="label">
        {item.ownerName}
        {item.ownerEmail ? ` · ${item.ownerEmail}` : ''}
      </AppText>
      {item.whatsapp ? (
        <AppText variant="label" tone="textMuted" tabular>
          WhatsApp +{item.whatsapp}
        </AppText>
      ) : null}
      <AppText variant="caption" tone="textMuted">
        {t('admin.createdAt', { date: formatDate(locale, new Date(item.createdAt)) })}
        {item.updatedAt !== item.createdAt
          ? ` · ${t('admin.updatedAt', { date: formatDate(locale, new Date(item.updatedAt)) })}`
          : ''}
        {partner && item.partnerUntil
          ? ` · ${t('fishery.planPartnerUntil', { date: formatDate(locale, new Date(item.partnerUntil)) })}`
          : ''}
      </AppText>
      {item.reportCount > 0 ? (
        <AppText variant="label" tone="danger">
          {t('admin.reports', { n: item.reportCount })}
        </AppText>
      ) : null}
      {error ? (
        <AppText variant="caption" tone="danger">
          {t('error.unknown')}
        </AppText>
      ) : null}
      <View style={styles.actions}>
        {item.status !== 'approved' ? (
          <Button label={t('admin.approve')} disabled={busy} onPress={() => run(() => setFisheryStatus(item.id, 'approved'))} />
        ) : null}
        {item.status !== 'rejected' ? (
          <Button
            label={t('admin.reject')}
            variant="secondary"
            disabled={busy}
            onPress={() => run(() => setFisheryStatus(item.id, 'rejected'))}
          />
        ) : null}
        {item.status === 'approved' ? (
          <>
            <Button
              label={t('admin.partnerMonth')}
              variant="secondary"
              disabled={busy}
              onPress={() => run(() => setFisheryPartner(item.id, 1))}
            />
            <Button
              label={t('admin.partnerYear')}
              variant="secondary"
              disabled={busy}
              onPress={() => run(() => setFisheryPartner(item.id, 12))}
            />
            {partner ? (
              <Button
                label={t('admin.partnerEnd')}
                variant="ghost"
                disabled={busy}
                onPress={() => run(() => setFisheryPartner(item.id, 0))}
              />
            ) : null}
          </>
        ) : null}
        <Button label={t('myFisheries.view')} variant="ghost" onPress={() => router.push(`/fisheries/${item.id}`)} />
      </View>
    </View>
  );
}

/** Moderação dos pesqueiros e plano Parceiro (só quem está na tabela admins). */
export function AdminFisheriesScreen() {
  const router = useRouter();
  const { t } = useI18n();
  const status = useSessionStatus();
  const [tab, setTab] = useState<FisheryStatus>('pending');
  const admin = useAsync(fetchIsAdmin, 'is-admin', status === 'signedIn');
  const list = useAsync(() => fetchFisheriesForReview(tab), `admin-fisheries:${tab}`, admin.data === true);

  if (status === 'signedOut') return <Redirect href="/auth" />;

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/profile'));
  const items = list.data ?? [];

  return (
    <Screen scroll>
      <BackButton onPress={goBack} label={t('species.back')} />
      <ScreenHeader title={t('admin.title')} subtitle={t('admin.subtitle')} />
      {admin.status === 'ready' && admin.data !== true ? (
        <EmptyState icon="lock" title={t('admin.deniedTitle')} message={t('admin.deniedMessage')} />
      ) : (
        <View style={styles.body}>
          <SegmentedControl
            accessibilityLabel={t('admin.title')}
            stretch
            value={tab}
            onChange={setTab}
            options={[
              { value: 'pending', label: t('fishery.status.pending') },
              { value: 'approved', label: t('fishery.status.approved') },
              { value: 'rejected', label: t('fishery.status.rejected') },
            ]}
          />
          {list.status === 'loading' && list.data === null ? (
            <Skeleton height={160} rounded={radius.lg} />
          ) : list.status === 'error' ? (
            <EmptyState
              icon="wifi-off"
              title={t('error.offlineTitle')}
              message={t('fishery.loadError')}
              actionLabel={t('error.retry')}
              actionVariant="secondary"
              onAction={list.refresh}
            />
          ) : items.length === 0 ? (
            <EmptyState icon="check" title={t('admin.emptyTitle')} message={t('admin.emptyMessage')} />
          ) : (
            items.map((item) => <ReviewItem key={item.id} item={item} onDone={list.refresh} />)
          )}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { gap: spacing.md, marginTop: spacing.md },
  item: { gap: spacing.xs, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
});
