import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { SPECIES_SEED, speciesName } from '@/entities/fish-species';
import { useSessionStatus } from '@/entities/user';
import {
  deleteReportedCatch,
  dismissCatchReports,
  fetchReportedCatches,
  setUserBanned,
  type ReportedCatch,
} from '@/features/catch-moderation';
import { fetchIsAdmin } from '@/features/fishery-admin';
import { confirmAction } from '@/shared/device';
import { formatRelativeTime, formatSize, useI18n } from '@/shared/i18n';
import { useAsync } from '@/shared/lib';
import {
  AppText,
  Badge,
  Button,
  EmptyState,
  Photo,
  Screen,
  ScreenHeader,
  Skeleton,
  radius,
  spacing,
  useTheme,
} from '@/shared/ui';

import { BackButton } from './back-button';

function ReportedItem({ item, onDone }: { item: ReportedCatch; onDone: () => void }) {
  const router = useRouter();
  const { colors } = useTheme();
  const { t, locale } = useI18n();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const species = SPECIES_SEED.find((s) => s.id === item.speciesId);
  const name = species ? speciesName(species, locale) : item.speciesId;

  const run = async (
    action: () => Promise<unknown>,
    confirm?: { title: string; message: string; label: string },
  ) => {
    if (confirm) {
      const ok = await confirmAction({
        title: confirm.title,
        message: confirm.message,
        confirmLabel: confirm.label,
        cancelLabel: t('register.cancel'),
        destructive: true,
      });
      if (!ok) return;
    }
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
      <Photo uri={item.photoUrl} rounded={radius.md} accessibilityLabel={name} />
      <AppText variant="heading">
        {name} · {formatSize(locale, item.sizeCm)}
      </AppText>
      <View style={styles.row}>
        <AppText variant="label">{item.userName}</AppText>
        {item.userBanned ? <Badge label={t('moderation.banned')} tone="muted" /> : null}
      </View>
      <AppText variant="caption" tone="textMuted">
        {formatRelativeTime(locale, item.caughtAt)}
      </AppText>
      <AppText variant="label" tone="danger">
        {t('admin.reports', { n: item.reportCount })}
      </AppText>
      {item.reasons ? (
        <AppText variant="caption" tone="textMuted">
          {item.reasons}
        </AppText>
      ) : null}
      {error ? (
        <AppText variant="caption" tone="danger">
          {t('error.unknown')}
        </AppText>
      ) : null}
      <View style={styles.actions}>
        <Button
          label={t('moderation.delete')}
          variant="danger"
          disabled={busy}
          onPress={() =>
            void run(() => deleteReportedCatch(item.id), {
              title: t('moderation.deleteTitle'),
              message: t('moderation.deleteMessage'),
              label: t('moderation.delete'),
            })
          }
        />
        <Button
          label={t('moderation.dismiss')}
          variant="secondary"
          disabled={busy}
          onPress={() => void run(() => dismissCatchReports(item.id))}
        />
        <Button
          label={t(item.userBanned ? 'moderation.unban' : 'moderation.ban')}
          variant="ghost"
          disabled={busy}
          onPress={() =>
            void run(
              () => setUserBanned(item.userId, !item.userBanned),
              item.userBanned
                ? undefined
                : {
                    title: t('moderation.banTitle', { name: item.userName }),
                    message: t('moderation.banMessage'),
                    label: t('moderation.ban'),
                  },
            )
          }
        />
        <Button
          label={t('moderation.profile')}
          variant="ghost"
          onPress={() => router.push(`/u/${item.userId}`)}
        />
      </View>
    </View>
  );
}

/** Moderação das capturas denunciadas (CHG-011, política de UGC): apagar, liberar ou banir. */
export function AdminCatchesScreen() {
  const router = useRouter();
  const { t } = useI18n();
  const status = useSessionStatus();
  const admin = useAsync(fetchIsAdmin, 'is-admin', status === 'signedIn');
  const list = useAsync(fetchReportedCatches, 'admin-catches', admin.data === true);

  if (status === 'signedOut') return <Redirect href="/auth" />;

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/profile'));
  const items = list.data ?? [];

  return (
    <Screen scroll>
      <BackButton onPress={goBack} label={t('species.back')} />
      <ScreenHeader title={t('moderation.title')} subtitle={t('moderation.subtitle')} />
      {admin.status === 'ready' && admin.data !== true ? (
        <EmptyState icon="lock" title={t('admin.deniedTitle')} message={t('admin.deniedMessage')} />
      ) : (
        <View style={styles.body}>
          {list.status === 'loading' && list.data === null ? (
            <Skeleton height={240} rounded={radius.lg} />
          ) : list.status === 'error' ? (
            <EmptyState
              icon="wifi-off"
              title={t('error.offlineTitle')}
              message={t('moderation.loadError')}
              actionLabel={t('error.retry')}
              actionVariant="secondary"
              onAction={list.refresh}
            />
          ) : items.length === 0 ? (
            <EmptyState
              icon="check"
              title={t('moderation.emptyTitle')}
              message={t('moderation.emptyMessage')}
            />
          ) : (
            items.map((item) => <ReportedItem key={item.id} item={item} onDone={list.refresh} />)
          )}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { gap: spacing.md, marginTop: spacing.md },
  item: { gap: spacing.xs, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
});
