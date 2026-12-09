import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CatchRow, fetchFeed } from '@/entities/catch';
import { SPECIES_SEED, speciesName } from '@/entities/fish-species';
import { fetchPublicProfile, setBlocked, setFollowing, useProfile } from '@/entities/user';
import { PlanBadge } from '@/features/subscribe-pro';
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
  Skeleton,
  radius,
  spacing,
  useTheme,
} from '@/shared/ui';

import { BackButton } from './back-button';

function Stat({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.stat, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <AppText variant="metric" tabular align="center">
        {value}
      </AppText>
      <AppText variant="caption" tone="textMuted" align="center">
        {label}
      </AppText>
    </View>
  );
}

/** Perfil público de um pescador (CHG-011): números, seguir, bloquear e as capturas dele. */
export function UserScreen({ userId }: { userId: string }) {
  const router = useRouter();
  const { t, locale } = useI18n();
  const me = useProfile();
  const profile = useAsync(() => fetchPublicProfile(userId), `public-profile:${userId}:${me?.id}`);
  const p = profile.data;
  const catches = useAsync(
    () => fetchFeed({ authorId: userId, limit: 50 }),
    `user-catches:${userId}:${me?.id}`,
    !!p && !p.iBlocked,
  );
  const [busy, setBusy] = useState<'follow' | 'block' | null>(null);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (profile.status === 'loading' && !p) {
    return (
      <Screen scroll>
        <BackButton onPress={goBack} label={t('species.back')} />
        <View style={styles.top}>
          <Skeleton width={88} height={88} rounded={radius.full} />
          <Skeleton width="50%" height={20} />
        </View>
      </Screen>
    );
  }
  if (!p) {
    return (
      <Screen>
        <View style={styles.padded}>
          <BackButton onPress={goBack} label={t('species.back')} />
          <EmptyState
            icon="user"
            title={t('user.unavailableTitle')}
            message={t('user.unavailableMessage')}
            actionLabel={profile.status === 'error' ? t('error.retry') : undefined}
            actionVariant="secondary"
            onAction={profile.status === 'error' ? profile.refresh : undefined}
          />
        </View>
      </Screen>
    );
  }

  const toggleFollow = async () => {
    setBusy('follow');
    const next = !p.iFollow;
    profile.mutate((x) =>
      x ? { ...x, iFollow: next, followers: x.followers + (next ? 1 : -1) } : x,
    );
    try {
      await setFollowing(p.id, next);
    } catch {
      profile.mutate((x) =>
        x ? { ...x, iFollow: !next, followers: x.followers + (next ? -1 : 1) } : x,
      );
      showAlert(t('user.follow'), t('error.unknown'));
    } finally {
      setBusy(null);
    }
  };

  const toggleBlock = async () => {
    const next = !p.iBlocked;
    if (next) {
      const ok = await confirmAction({
        title: t('user.blockTitle', { name: p.name }),
        message: t('user.blockMessage'),
        confirmLabel: t('user.block'),
        cancelLabel: t('register.cancel'),
        destructive: true,
      });
      if (!ok) return;
    }
    setBusy('block');
    try {
      await setBlocked(p.id, next);
      // Bloquear também deixa de seguir.
      if (next && p.iFollow) await setFollowing(p.id, false).catch(() => undefined);
      profile.refresh();
    } catch {
      showAlert(t('user.block'), t('error.unknown'));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen scroll>
      <BackButton onPress={goBack} label={t('species.back')} />
      <View style={styles.top}>
        <Avatar name={p.name} size="lg" />
        <View style={styles.nameRow}>
          <AppText variant="heading" accessibilityRole="header">
            {p.name}
          </AppText>
          {p.country ? <Flag code={p.country} /> : null}
        </View>
        <PlanBadge plan={p.plan} showFree={p.isMe} />
        <AppText variant="label" tone="textMuted">
          {t('user.followCounts', { followers: p.followers, following: p.following })}
        </AppText>
      </View>

      <View style={styles.stats}>
        <Stat label={t('profile.catches')} value={String(p.catches)} />
        <Stat label={t('profile.species')} value={String(p.species)} />
        <Stat
          label={t('profile.record')}
          value={p.recordCm ? formatSize(locale, p.recordCm) : '—'}
        />
      </View>

      {p.isMe ? null : (
        <View style={styles.actions}>
          {p.iBlocked ? null : (
            <Button
              label={t(p.iFollow ? 'user.following' : 'user.follow')}
              variant={p.iFollow ? 'secondary' : 'primary'}
              icon={p.iFollow ? 'check' : 'plus'}
              block
              loading={busy === 'follow'}
              onPress={() => void toggleFollow()}
            />
          )}
          <Button
            label={t(p.iBlocked ? 'user.unblock' : 'user.block')}
            variant="ghost"
            loading={busy === 'block'}
            onPress={() => void toggleBlock()}
            style={styles.center}
          />
        </View>
      )}

      <View style={styles.section}>
        <AppText variant="heading">{t('user.catches')}</AppText>
        {p.iBlocked ? (
          <AppText tone="textMuted">{t('user.blockedNote')}</AppText>
        ) : catches.data && catches.data.length === 0 ? (
          <AppText tone="textMuted">{t('user.noCatches')}</AppText>
        ) : (
          (catches.data ?? []).map((c) => {
            const s = SPECIES_SEED.find((x) => x.id === c.speciesId);
            const when = formatRelativeTime(locale, c.caughtAt);
            return (
              <CatchRow
                key={c.id}
                speciesName={s ? speciesName(s, locale) : c.speciesId}
                sizeLabel={formatSize(locale, c.sizeCm)}
                meta={!c.isPrivate && c.place ? `${when} · ${c.place}` : when}
                photoUri={c.photoUrl}
                onPress={() => router.push(p.isMe ? `/catch/${c.id}` : `/species/${c.speciesId}`)}
              />
            );
          })
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  padded: { paddingHorizontal: spacing.lg },
  top: { alignItems: 'center', gap: spacing.sm, paddingTop: spacing.md },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xs },
  stats: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.xl },
  stat: { flex: 1, paddingVertical: spacing.md, borderRadius: radius.lg, borderWidth: 1, gap: 2 },
  actions: { gap: spacing.sm, marginTop: spacing.xl },
  center: { alignSelf: 'center' },
  section: { gap: spacing.md, marginTop: spacing.xl },
});
