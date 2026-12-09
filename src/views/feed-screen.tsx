import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';

import {
  CatchCard,
  CatchCardSkeleton,
  fetchFeed,
  reportCatch,
  setLike,
  type CatchCardChip,
  type FeedItem,
} from '@/entities/catch';
import { SPECIES_SEED, speciesName } from '@/entities/fish-species';
import { usePlan, useProfile } from '@/entities/user';
import { fetchRanking } from '@/features/ranking';
import { NativeAdCard, showsAds, withAdSlots, type Slotted } from '@/features/ads';
import { PlanBadge, canViewSocial, withPlanLabel } from '@/features/subscribe-pro';
import { confirmAction } from '@/shared/device';
import {
  useI18n,
  formatRelativeTime,
  formatSize,
  formatWeight,
  type Locale,
  type Translate,
} from '@/shared/i18n';
import { useAsync } from '@/shared/lib';
import {
  EmptyState,
  Screen,
  ScreenHeader,
  SegmentedControl,
  columnStyle,
  spacing,
  useTheme,
} from '@/shared/ui';

import { TAB_BAR_SPACE } from './layout';

const SPECIES = new Map(SPECIES_SEED.map((s) => [s.id, s]));

function chipsOf(item: FeedItem, t: Translate, locale: Locale): CatchCardChip[] {
  const chips: CatchCardChip[] = [];
  if (item.bait) chips.push({ label: t('catch.bait'), value: item.bait });
  if (item.weightKg)
    chips.push({ label: t('register.weight'), value: formatWeight(locale, item.weightKg) });
  if (item.isPrivate) chips.push({ icon: 'lock', label: t('feed.privatePlace') });
  return chips;
}

/** Recarrega quando a aba volta a ficar visível (ex.: depois de registrar uma captura). */
function useRefreshOnFocus(refresh: () => void) {
  const first = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (first.current) {
        first.current = false;
        return;
      }
      refresh();
    }, [refresh]),
  );
}

export function FeedScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { t, locale } = useI18n();
  const plan = usePlan();
  const profile = useProfile();
  const canSee = canViewSocial(plan);
  const [scope, setScope] = useState<'all' | 'following'>('all');
  const feed = useAsync(
    () => fetchFeed({ following: scope === 'following' }),
    `feed:${profile?.id}:${scope}`,
    canSee,
  );
  const top = useAsync(() => fetchRanking({ period: 'month' }, 3), `top:${profile?.id}`, canSee);
  const { refresh: refreshFeed } = feed;
  const { refresh: refreshTop } = top;
  const refreshAll = useCallback(() => {
    refreshFeed();
    refreshTop();
  }, [refreshFeed, refreshTop]);
  useRefreshOnFocus(refreshAll);

  const podium = useMemo(
    () => new Map((top.data ?? []).map((r) => [r.id, r.position])),
    [top.data],
  );

  const toggleLike = (item: FeedItem) => {
    const liked = !item.liked;
    const apply = (value: boolean) =>
      feed.mutate((list) =>
        list.map((c) =>
          c.id === item.id ? { ...c, liked: value, likes: c.likes + (value ? 1 : -1) } : c,
        ),
      );
    apply(liked);
    setLike(item.id, liked).catch(() => apply(!liked));
  };

  // confirmAction: Alert no app, confirm() no site (o Alert do RN web não abre nada).
  const report = async (item: FeedItem) => {
    const ok = await confirmAction({
      title: t('feed.reportTitle'),
      message: t('feed.reportMessage'),
      confirmLabel: t('feed.report'),
      cancelLabel: t('register.cancel'),
      destructive: true,
    });
    if (!ok) return;
    feed.mutate((list) => list.filter((c) => c.id !== item.id));
    reportCatch(item.id, 'reported_in_app').catch(() => feed.refresh());
  };

  const renderCard = (item: FeedItem) => {
    const species = SPECIES.get(item.speciesId);
    const name = species ? speciesName(species, locale) : item.speciesId;
    const when = formatRelativeTime(locale, item.caughtAt);
    const meta = !item.isPrivate && item.place ? `${when} · ${item.place}` : when;
    const position = podium.get(item.id);
    return (
      <CatchCard
        authorName={item.userId === profile?.id ? t('feed.you') : item.authorName}
        avatarName={item.authorName}
        authorCountry={item.authorCountry}
        authorBadge={<PlanBadge plan={item.authorPlan} />}
        meta={meta}
        photoUri={item.photoUrl}
        speciesName={name}
        sizeLabel={formatSize(locale, item.sizeCm)}
        chips={chipsOf(item, t, locale)}
        likes={item.likes}
        liked={item.liked}
        rankTag={position ? t('feed.rankTag', { position }) : undefined}
        onToggleLike={() => toggleLike(item)}
        onOpenSpecies={() =>
          router.push(
            item.userId === profile?.id ? `/catch/${item.id}` : `/species/${item.speciesId}`,
          )
        }
        openLabel={item.userId === profile?.id ? t('catch.open') : undefined}
        onOpenAuthor={() => router.push(`/u/${item.userId}`)}
        authorLabel={withPlanLabel(t('user.openProfile', { name: item.authorName }), item.authorPlan, t)}
        onReport={item.userId === profile?.id ? undefined : () => report(item)}
      />
    );
  };

  const header = (
    <View style={styles.header}>
      <ScreenHeader title={t('feed.title')} subtitle={t('feed.subtitle')} />
      {canSee ? (
        <SegmentedControl
          accessibilityLabel={t('feed.title')}
          stretch
          value={scope}
          onChange={setScope}
          options={[
            { value: 'all', label: t('feed.community') },
            { value: 'following', label: t('feed.followingTab') },
          ]}
        />
      ) : null}
    </View>
  );

  // Free vê anúncio nativo no meio do feed (modelo híbrido); Pro não.
  const items = withAdSlots(feed.data ?? [], (i) => i.id, {
    every: 6,
    firstAt: 3,
    enabled: showsAds(plan),
  });
  const firstLoad = feed.status === 'loading' && feed.data === null;

  return (
    <Screen>
      <FlatList
        data={items}
        keyExtractor={(slot: Slotted<FeedItem>) => slot.key}
        renderItem={({ item: slot }) =>
          slot.kind === 'ad' ? (
            <NativeAdCard onRemoveAds={() => router.push('/pro')} />
          ) : (
            renderCard(slot.item)
          )
        }
        ListHeaderComponent={header}
        refreshControl={
          <RefreshControl
            refreshing={feed.status === 'loading' && feed.data !== null}
            onRefresh={refreshAll}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        ListEmptyComponent={
          firstLoad ? (
            <View style={styles.list}>
              <CatchCardSkeleton />
              <CatchCardSkeleton />
            </View>
          ) : feed.status === 'error' ? (
            <EmptyState
              icon="wifi-off"
              title={t('error.offlineTitle')}
              message={t('error.loadFeed')}
              actionLabel={t('error.retry')}
              actionVariant="secondary"
              onAction={feed.refresh}
            />
          ) : scope === 'following' ? (
            <EmptyState
              icon="user"
              title={t('feed.followingEmptyTitle')}
              message={t('feed.followingEmptyMessage')}
            />
          ) : (
            <EmptyState
              icon="camera"
              title={t('feed.emptyTitle')}
              message={t('feed.emptyMessage')}
              actionLabel={t('catch.register')}
              onAction={() => router.push('/register')}
            />
          )
        }
        contentContainerStyle={[
          styles.padded,
          styles.list,
          columnStyle,
          { paddingBottom: TAB_BAR_SPACE },
        ]}
        showsVerticalScrollIndicator={false}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  padded: { paddingHorizontal: spacing.lg },
  fill: { flex: 1 },
  list: { gap: spacing.md },
  header: { gap: spacing.md },
});
