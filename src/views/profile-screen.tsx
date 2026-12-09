import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  CatchRow,
  biggestCatch,
  catchesThisMonth,
  sortByRecent,
  useMyCatches,
} from '@/entities/catch';
import { SPECIES_SEED, speciesName } from '@/entities/fish-species';
import { sessionActions, usePlan, useProfile } from '@/entities/user';
import { CatchStatsEntry } from '@/features/catch-stats';
import { unlockedSpeciesIds } from '@/features/dex-collection';
import {
  PlanBadge,
  freeCatchLimit,
  ProCta,
  QuotaMeter,
  isRealBillingEnabled,
  openManageSubscriptions,
} from '@/features/subscribe-pro';
import {
  AdBanner,
  RewardButton,
  fetchMonthAdRewards,
  openAdPrivacyOptions,
  showsAds,
  usePrivacyOptionsRequired,
} from '@/features/ads';
import { fetchIsAdmin } from '@/features/fishery-admin';
import {
  isPushEnabled,
  registerForPush,
  setNotificationsEnabled,
  unregisterPush,
} from '@/features/push-notifications';
import { deleteAccount, signOut } from '@/features/session';
import { showsAdminEntries } from '@/features/traction-admin';
import { CurrencyPicker, LanguagePicker } from '@/widgets/preferences';
import { confirmAction, showAlert } from '@/shared/device';
import { formatRelativeTime, formatSize, useI18n } from '@/shared/i18n';
import { useAsync } from '@/shared/lib';
import {
  AppText,
  Avatar,
  Button,
  EmptyState,
  Flag,
  Screen,
  ToggleRow,
  radius,
  spacing,
  useTheme,
} from '@/shared/ui';

import { TAB_BAR_SPACE } from './layout';

const SPECIES = new Map(SPECIES_SEED.map((s) => [s.id, s]));

function Stat({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${value}`}
      style={[styles.stat, { backgroundColor: colors.surface, borderColor: colors.border }]}
    >
      <AppText variant="metric" tabular align="center">
        {value}
      </AppText>
      <AppText variant="caption" tone="textMuted" align="center">
        {label}
      </AppText>
    </View>
  );
}

export function ProfileScreen() {
  const router = useRouter();
  const { t, locale } = useI18n();
  const profile = useProfile();
  const plan = usePlan();
  const catches = useMyCatches();
  const isPro = plan === 'pro';
  const adPrivacy = usePrivacyOptionsRequired();
  const record = biggestCatch(catches);
  const name = profile?.name ?? '';
  const [busy, setBusy] = useState<'signOut' | 'delete' | 'plan' | null>(null);
  const rewards = useAsync(fetchMonthAdRewards, `rewards:${profile?.id}`, showsAds(plan));
  const extra = rewards.data ?? 0;
  const admin = useAsync(fetchIsAdmin, `is-admin:${profile?.id}`, !!profile);

  const run = async (kind: 'signOut' | 'delete' | 'plan', action: () => Promise<unknown>) => {
    setBusy(kind);
    try {
      await action();
    } catch {
      showAlert(t('error.offlineTitle'), t('error.unknown'));
    } finally {
      setBusy(null);
    }
  };

  // confirmAction: Alert no app, confirm() no site (o Alert do RN web não abre nada).
  const confirmDelete = async () => {
    const ok = await confirmAction({
      title: t('auth.deleteConfirmTitle'),
      message: t('auth.deleteConfirmMessage'),
      confirmLabel: t('auth.deleteConfirm'),
      cancelLabel: t('register.cancel'),
      destructive: true,
    });
    if (ok) await run('delete', deleteAccount);
  };

  return (
    <Screen scroll bottomInset={TAB_BAR_SPACE}>
      <View style={styles.top}>
        <Avatar name={name} size="lg" />
        <View style={styles.nameRow}>
          <AppText variant="heading" accessibilityRole="header">
            {name}
          </AppText>
          {profile?.country ? <Flag code={profile.country} /> : null}
        </View>
        {profile?.email ? (
          <AppText variant="caption" tone="textMuted">
            {profile.email}
          </AppText>
        ) : null}
        <PlanBadge plan={plan} showFree />
      </View>

      <View style={styles.stats}>
        <Stat label={t('profile.catches')} value={String(catches.length)} />
        <Stat label={t('profile.species')} value={String(unlockedSpeciesIds(catches).size)} />
        <Stat
          label={t('profile.record')}
          value={record ? formatSize(locale, record.sizeCm) : '—'}
        />
      </View>
      <CatchStatsEntry style={styles.section} />

      {!isPro ? (
        <View style={styles.section}>
          <QuotaMeter used={catchesThisMonth(catches)} limit={freeCatchLimit(extra)} />
          <RewardButton earned={extra} onGranted={() => rewards.refresh()} />
          <ProCta country={profile?.country} />
          <AdBanner />
        </View>
      ) : null}

      <View style={styles.section}>
        <AppText variant="heading">{t('prefs.title')}</AppText>
        <LanguagePicker />
        <CurrencyPicker />
        {isPushEnabled() ? (
          <ToggleRow
            label={t('prefs.notifications')}
            description={t('prefs.notificationsHelp')}
            icon="message"
            value={profile?.notify !== false}
            onValueChange={(enabled) => {
              if (!profile) return;
              sessionActions.patchProfile({ notify: enabled });
              setNotificationsEnabled(profile.id, enabled)
                .then(() => (enabled ? registerForPush() : undefined))
                .catch(() => sessionActions.patchProfile({ notify: !enabled }));
            }}
          />
        ) : null}
      </View>

      <View style={styles.section}>
        <AppText variant="heading">{t('profile.myCatches')}</AppText>
        {catches.length === 0 ? (
          <EmptyState
            icon="camera"
            title={t('profile.emptyTitle')}
            message={t('feed.emptyMessage')}
            actionLabel={t('catch.register')}
            onAction={() => router.push('/register')}
          />
        ) : (
          <View>
            {sortByRecent(catches).map((c) => {
              const s = SPECIES.get(c.speciesId);
              const when = formatRelativeTime(locale, c.caughtAt);
              return (
                <CatchRow
                  key={c.id}
                  speciesName={s ? speciesName(s, locale) : c.speciesId}
                  sizeLabel={formatSize(locale, c.sizeCm)}
                  meta={!c.isPrivate && c.place ? `${when} · ${c.place}` : when}
                  photoUri={c.photoUrl}
                  onPress={() => router.push(`/catch/${c.id}`)}
                />
              );
            })}
          </View>
        )}
      </View>

      <View style={styles.actions}>
        <Button
          label={t('profile.edit')}
          variant="secondary"
          icon="user"
          block
          onPress={() => router.push('/profile-edit')}
        />
        <Button
          label={t('myFisheries.entry')}
          variant="secondary"
          block
          onPress={() => router.push('/my-fisheries')}
        />
        <Button
          label={t('myMap.entry')}
          variant="secondary"
          icon="map-pin"
          block
          onPress={() => router.push('/my-map')}
        />
        {profile?.id ? (
          <Button
            label={t('user.myPublic')}
            variant="secondary"
            block
            onPress={() => router.push(`/u/${profile.id}`)}
          />
        ) : null}
        {showsAdminEntries(admin.data) ? (
          <>
            <Button
              label={t('admin.title')}
              variant="secondary"
              block
              onPress={() => router.push('/admin-fisheries')}
            />
            <Button
              label={t('moderation.title')}
              variant="secondary"
              block
              onPress={() => router.push('/admin-catches')}
            />
            <Button
              label={t('traction.entry')}
              variant="secondary"
              block
              onPress={() => router.push('/admin-traction')}
            />
          </>
        ) : null}
        <Button
          label={t('auth.signOut')}
          variant="secondary"
          block
          loading={busy === 'signOut'}
          onPress={() =>
            run('signOut', async () => {
              await unregisterPush().catch(() => undefined);
              await signOut();
            })
          }
        />
        {isPro && isRealBillingEnabled() ? (
          <Button
            label={t('paywall.manage')}
            variant="secondary"
            icon="star"
            block
            onPress={() => run('plan', () => openManageSubscriptions())}
          />
        ) : null}
        {!isPro && adPrivacy ? (
          <Button
            label={t('ads.privacyOptions')}
            variant="ghost"
            onPress={() => run('plan', openAdPrivacyOptions)}
            style={styles.center}
          />
        ) : null}
        <Button
          label={t('auth.deleteAccount')}
          variant="ghost"
          loading={busy === 'delete'}
          onPress={confirmDelete}
          style={styles.center}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { alignItems: 'center', gap: spacing.sm, paddingTop: spacing.xxl },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xs },
  stats: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.xl },
  stat: { flex: 1, paddingVertical: spacing.md, borderRadius: radius.lg, borderWidth: 1, gap: 2 },
  section: { gap: spacing.md, marginTop: spacing.xl },
  actions: { gap: spacing.sm, marginTop: spacing.xl },
  center: { alignSelf: 'center' },
});
