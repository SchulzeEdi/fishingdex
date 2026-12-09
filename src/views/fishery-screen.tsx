import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Linking, Platform, ScrollView, Share, StyleSheet, View, useWindowDimensions } from 'react-native';

import { SPECIES_SEED, speciesName } from '@/entities/fish-species';
import {
  directionsUrl,
  fetchFishery,
  fetchFisheryRanking,
  fisheryShareUrl,
  formatMoney,
  formatPlace,
  instagramUrl,
  reportFishery,
  trackFisheryEvent,
  whatsappUrl,
  type FisheryDetail,
  type FisheryRankingRow,
} from '@/entities/fishery';
import { useProfile, useSessionStatus } from '@/entities/user';
import {
  DEFAULT_FISHERY_RANKING_PERIOD,
  FISHERY_EMPTY_TITLE,
  FISHERY_LEADER_LABEL,
  FISHERY_RANKING_PERIODS,
  RankingLeader,
  RankingRow,
  RankingRowSkeleton,
  fisheryBoard,
  hasFisheryRanking,
  type RankingPeriod,
} from '@/features/ranking';
import { PlanBadge, withPlanLabel } from '@/features/subscribe-pro';
import { confirmAction } from '@/shared/device';
import { formatDate, formatSize, useI18n } from '@/shared/i18n';
import { useAsync } from '@/shared/lib';
import { MapView, type MapTheme } from '@/shared/map';
import {
  AppText,
  Badge,
  Button,
  Chip,
  EmptyState,
  FilterChip,
  Photo,
  Screen,
  SegmentedControl,
  Skeleton,
  radius,
  size,
  spacing,
  useTheme,
} from '@/shared/ui';

import { BackButton } from './back-button';

const SPECIES = new Map(SPECIES_SEED.map((s) => [s.id, s]));
const PARTNERS_PAGE = 'https://fishingdex.app/parceiros.html';
const PERIOD_LABEL = {
  month: 'ranking.periodMonth',
  year: 'ranking.periodYear',
  all: 'ranking.periodAll',
} as const satisfies Record<RankingPeriod, string>;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <AppText variant="overline" tone="textMuted">
        {title}
      </AppText>
      {children}
    </View>
  );
}

function PriceRow({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.priceRow, { borderBottomColor: colors.border }]}>
      <AppText variant="body">{label}</AppText>
      <AppText variant="bodyStrong" tabular>
        {value}
      </AppText>
    </View>
  );
}

/**
 * Ranking do pesqueiro (D-17): todo pesqueiro aprovado, Básico ou Parceiro, para quem entrou.
 * Recortes mês (padrão), ano e sempre; o 1º do recorte em destaque e convite quando vazio.
 */
function FisheryRanking({ fishery, signedIn, myId }: { fishery: FisheryDetail; signedIn: boolean; myId?: string }) {
  const router = useRouter();
  const { t, locale } = useI18n();
  const [period, setPeriod] = useState<RankingPeriod>(DEFAULT_FISHERY_RANKING_PERIOD);
  const visible = hasFisheryRanking(fishery);
  const ranking = useAsync(
    () => fetchFisheryRanking(fishery.id, { period }).then((rows) => ({ period, rows })),
    `fishery-ranking:${fishery.id}:${myId ?? 'anon'}:${period}`,
    signedIn && visible,
  );
  if (!visible) return null;
  const board = fisheryBoard({ signedIn, period, status: ranking.status, data: ranking.data });
  const speciesOf = (id: string) => {
    const s = SPECIES.get(id);
    return s ? speciesName(s, locale) : id;
  };
  const openProfile = (userId: string) => () => router.push(`/u/${userId}`);
  const nameOf = (r: FisheryRankingRow) => (r.userId === myId ? t('feed.you') : r.userName);
  return (
    <Section title={t('fishery.rankingTitle')}>
      {board.kind === 'signIn' ? (
        <>
          <AppText variant="label" tone="textMuted">
            {t('fishery.rankingSignIn')}
          </AppText>
          <Button label={t('auth.signIn')} variant="secondary" onPress={() => router.push('/auth')} />
        </>
      ) : (
        <>
          <SegmentedControl
            accessibilityLabel={t('ranking.period')}
            stretch
            value={period}
            onChange={setPeriod}
            options={FISHERY_RANKING_PERIODS.map((p) => ({ value: p, label: t(PERIOD_LABEL[p]) }))}
          />
          {board.kind === 'loading' ? (
            <View>
              <RankingRowSkeleton />
              <RankingRowSkeleton />
              <RankingRowSkeleton />
            </View>
          ) : board.kind === 'error' ? (
            <>
              <AppText variant="label" tone="textMuted">
                {t('error.loadRanking')}
              </AppText>
              <Button label={t('error.retry')} variant="secondary" onPress={ranking.refresh} />
            </>
          ) : board.kind === 'empty' ? (
            <EmptyState
              icon="trophy"
              title={t(FISHERY_EMPTY_TITLE[board.period])}
              message={t('fishery.rankingEmpty')}
              actionLabel={t('catch.register')}
              onAction={() => router.push('/register')}
            />
          ) : (
            <View>
              <RankingLeader
                label={t(FISHERY_LEADER_LABEL[board.period])}
                name={nameOf(board.leader)}
                accessibilityName={withPlanLabel(nameOf(board.leader), board.leader.userPlan, t)}
                country={board.leader.userCountry}
                badge={<PlanBadge plan={board.leader.userPlan} />}
                speciesName={speciesOf(board.leader.speciesId)}
                sizeLabel={formatSize(locale, board.leader.sizeCm)}
                photoUri={board.leader.photoUrl}
                onPress={openProfile(board.leader.userId)}
              />
              {board.others.map((r) => (
                <RankingRow
                  key={r.catchId}
                  position={r.position}
                  name={nameOf(r)}
                  accessibilityName={withPlanLabel(nameOf(r), r.userPlan, t)}
                  country={r.userCountry}
                  badge={<PlanBadge plan={r.userPlan} />}
                  speciesName={speciesOf(r.speciesId)}
                  sizeLabel={formatSize(locale, r.sizeCm)}
                  photoUri={r.photoUrl}
                  isMe={r.userId === myId}
                  onPress={openProfile(r.userId)}
                />
              ))}
            </View>
          )}
        </>
      )}
    </Section>
  );
}

/** Painel do dono: status da análise, plano e atalhos (sem preço nem contratação no app). */
function OwnerPanel({ fishery, onEdit }: { fishery: FisheryDetail; onEdit: () => void }) {
  const { colors } = useTheme();
  const { t, locale } = useI18n();
  const plan =
    fishery.isPartner && fishery.partnerUntil
      ? t('fishery.planPartnerUntil', { date: formatDate(locale, new Date(fishery.partnerUntil)) })
      : t('fishery.planBasic');
  const share = () => {
    const url = fisheryShareUrl(fishery.id);
    Share.share(Platform.OS === 'ios' ? { url } : { message: `${fishery.name} — ${url}` }).catch(() => undefined);
  };
  return (
    <View style={[styles.owner, { backgroundColor: colors.surfaceMuted }]}>
      <AppText variant="bodyStrong">{t(`fishery.status.${fishery.status}`)}</AppText>
      <AppText variant="label" tone="textMuted">
        {t(`fishery.statusHelp.${fishery.status}`)}
      </AppText>
      <AppText variant="label">{plan}</AppText>
      {!fishery.isPartner ? (
        <AppText variant="caption" tone="textMuted">
          {t('fishery.basicNote')}
        </AppText>
      ) : null}
      {!fishery.isPartner && Platform.OS === 'web' ? (
        <Button label={t('fishery.partnerLearnMore')} variant="ghost" onPress={() => Linking.openURL(PARTNERS_PAGE)} />
      ) : null}
      <View style={styles.ownerActions}>
        <Button label={t('fishery.edit')} variant="secondary" onPress={onEdit} />
        {fishery.status === 'approved' ? <Button label={t('fishery.share')} variant="ghost" onPress={share} /> : null}
      </View>
    </View>
  );
}

/** Ficha do pesqueiro: contato por WhatsApp e rota no mapa (D-8: sem reserva no app). */
export function FisheryScreen({ fisheryId }: { fisheryId: string }) {
  const router = useRouter();
  const { colors } = useTheme();
  const { t, locale } = useI18n();
  const { width } = useWindowDimensions();
  const profile = useProfile();
  const signedIn = useSessionStatus() === 'signedIn';
  const detail = useAsync(() => fetchFishery(fisheryId), `fishery:${fisheryId}:${profile?.id ?? 'anon'}`);
  const fishery = detail.data;
  const tracked = useRef(false);
  const { scheme } = useTheme();
  const mapTheme = useMemo<MapTheme>(
    () => ({
      dark: scheme === 'dark',
      primary: colors.primary,
      highlight: colors.highlight,
      background: colors.background,
      surface: colors.surface,
    }),
    [scheme, colors.primary, colors.highlight, colors.background, colors.surface],
  );
  const miniMap = useMemo(
    () =>
      fishery
        ? {
            markers: [{ id: fishery.id, lat: fishery.lat, lng: fishery.lng, title: fishery.name, highlight: fishery.isPartner }],
            fallback: { lat: fishery.lat, lng: fishery.lng, zoom: 13 },
          }
        : null,
    [fishery],
  );
  const [reported, setReported] = useState(false);

  useEffect(() => {
    if (fishery && signedIn && !fishery.isMine && !tracked.current) {
      tracked.current = true;
      trackFisheryEvent(fishery.id, 'view');
    }
  }, [fishery, signedIn]);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/fisheries'));
  const back = <BackButton onPress={goBack} label={t('species.back')} />;

  if (detail.status === 'loading' && !fishery) {
    return (
      <Screen scroll>
        {back}
        <Skeleton height={200} rounded={radius.lg} />
        <View style={styles.titleBlock}>
          <Skeleton height={32} width="70%" />
          <Skeleton height={20} width="40%" />
        </View>
      </Screen>
    );
  }

  if (!fishery) {
    return (
      <Screen scroll>
        {back}
        {detail.status === 'error' ? (
          <EmptyState
            icon="wifi-off"
            title={t('error.offlineTitle')}
            message={t('fishery.loadError')}
            actionLabel={t('error.retry')}
            actionVariant="secondary"
            onAction={detail.refresh}
          />
        ) : (
          <EmptyState icon="map-pin" title={t('fishery.notFoundTitle')} message={t('fishery.notFoundMessage')} />
        )}
      </Screen>
    );
  }

  const place = formatPlace(fishery.city, fishery.state);
  const photoWidth = Math.min(width, size.contentMax) - spacing.lg * 2;
  const money = (v: number) => formatMoney(locale, fishery.currency, v);
  const prices: { label: string; value: string }[] = [
    fishery.entryPrice !== null ? { label: t('fishery.priceEntry'), value: money(fishery.entryPrice) } : null,
    fishery.pricePerKg !== null ? { label: t('fishery.pricePerKg'), value: money(fishery.pricePerKg) } : null,
    fishery.campingPrice !== null ? { label: t('fishery.priceCamping'), value: money(fishery.campingPrice) } : null,
  ].filter((p): p is { label: string; value: string } => p !== null);

  const openWhatsapp = () => {
    if (!fishery.whatsapp) return;
    if (signedIn && !fishery.isMine) trackFisheryEvent(fishery.id, 'whatsapp');
    Linking.openURL(whatsappUrl(fishery.whatsapp, t('fishery.whatsappMessage', { name: fishery.name })));
  };
  const report = async () => {
    const ok = await confirmAction({
      title: t('fishery.reportTitle'),
      message: t('fishery.reportMessage'),
      confirmLabel: t('fishery.report'),
      cancelLabel: t('register.cancel'),
      destructive: true,
    });
    if (!ok) return;
    try {
      await reportFishery(fishery.id, 'user_report');
      setReported(true);
    } catch {
      // Sem conexão: a pessoa pode tentar de novo; nada a mostrar além do botão.
    }
  };
  const openDirections = () => {
    if (signedIn && !fishery.isMine) trackFisheryEvent(fishery.id, 'directions');
    Linking.openURL(directionsUrl(fishery.lat, fishery.lng));
  };

  return (
    <Screen scroll>
      {back}

      {fishery.photos.length > 0 ? (
        <ScrollView
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          style={[styles.photos, { width: photoWidth }]}
        >
          {fishery.photos.map((uri, i) => (
            <Photo
              key={uri}
              uri={uri}
              aspectRatio={16 / 9}
              rounded={radius.lg}
              style={{ width: photoWidth }}
              accessibilityLabel={t('fishery.photoOf', { name: fishery.name, n: i + 1 })}
            />
          ))}
        </ScrollView>
      ) : null}

      <View style={styles.titleBlock}>
        <View style={styles.titleRow}>
          <AppText variant="title" accessibilityRole="header" style={styles.title}>
            {fishery.name}
          </AppText>
        </View>
        {fishery.isPartner ? <Badge label={t('fishery.partner')} tone="primary" icon="star-fill" /> : null}
        {place ? (
          <AppText variant="label" tone="textMuted">
            {place}
          </AppText>
        ) : null}
        <View style={styles.chips}>
          <Chip variant="water" icon="fish" label={t(`fishery.kind.${fishery.kind}`)} />
          {fishery.camping ? <Chip icon="map-pin" label={t('fishery.camping')} /> : null}
        </View>
      </View>

      {miniMap ? (
        <MapView
          markers={miniMap.markers}
          fallback={miniMap.fallback}
          fitKey={fishery.id}
          theme={mapTheme}
          interactive={false}
          onTap={openDirections}
          accessibilityLabel={t('fishery.mapPreview')}
          style={styles.miniMap}
        />
      ) : null}

      {fishery.isMine ? (
        <OwnerPanel fishery={fishery} onEdit={() => router.push({ pathname: '/fishery-edit', params: { id: fishery.id } })} />
      ) : null}

      <View style={styles.actions}>
        {fishery.whatsapp ? (
          <Button label={t('fishery.whatsapp')} variant="whatsapp" icon="message" block onPress={openWhatsapp} />
        ) : null}
        <Button label={t('fishery.directions')} variant="secondary" icon="map-pin" block onPress={openDirections} />
        {fishery.instagram ? (
          <Button
            label={`@${fishery.instagram}`}
            variant="ghost"
            onPress={() => Linking.openURL(instagramUrl(fishery.instagram ?? ''))}
          />
        ) : null}
      </View>

      {prices.length > 0 ? (
        <Section title={t('fishery.prices')}>
          {prices.map((p) => (
            <PriceRow key={p.label} label={p.label} value={p.value} />
          ))}
        </Section>
      ) : null}

      {fishery.species.length > 0 ? (
        <Section title={t('fishery.speciesTitle')}>
          <View style={styles.wrap}>
            {fishery.species.map((id) => {
              const s = SPECIES.get(id);
              return s ? (
                <FilterChip
                  key={id}
                  label={speciesName(s, locale)}
                  selected={false}
                  onPress={() => router.push(`/species/${id}`)}
                />
              ) : null;
            })}
          </View>
        </Section>
      ) : null}

      {fishery.amenities.length > 0 ? (
        <Section title={t('fishery.amenitiesTitle')}>
          <View style={styles.wrap}>
            {fishery.amenities.map((a) => (
              <Chip key={a} icon="check" label={t(`amenity.${a}`)} />
            ))}
          </View>
        </Section>
      ) : null}

      {fishery.openingHours || fishery.address ? (
        <Section title={t('fishery.infoTitle')}>
          {fishery.openingHours ? (
            <AppText variant="body">
              {t('fishery.hours')}: {fishery.openingHours}
            </AppText>
          ) : null}
          {fishery.address ? <AppText variant="body">{fishery.address}</AppText> : null}
        </Section>
      ) : null}

      {fishery.description ? (
        <Section title={t('fishery.about')}>
          <AppText variant="body">{fishery.description}</AppText>
        </Section>
      ) : null}

      <FisheryRanking fishery={fishery} signedIn={signedIn} myId={profile?.id} />

      <AppText variant="caption" tone="textMuted" style={[styles.disclaimer, { borderTopColor: colors.border }]}>
        {t('fishery.disclaimer')}
      </AppText>
      {signedIn && !fishery.isMine ? (
        reported ? (
          <AppText variant="caption" tone="textMuted" align="center" style={styles.reported}>
            {t('fishery.reported')}
          </AppText>
        ) : (
          <Button label={t('fishery.report')} variant="ghost" onPress={report} style={styles.reportButton} />
        )
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  photos: { borderRadius: radius.lg, alignSelf: 'center' },
  titleBlock: { gap: spacing.sm, marginTop: spacing.lg },
  miniMap: { width: '100%', aspectRatio: 16 / 9, borderRadius: radius.lg, marginTop: spacing.lg },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  title: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  owner: { gap: spacing.xs, padding: spacing.md, borderRadius: radius.lg, marginTop: spacing.lg },
  ownerActions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
  actions: { gap: spacing.sm, marginTop: spacing.xl },
  section: { gap: spacing.sm, marginTop: spacing.xl },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
  },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  disclaimer: { marginTop: spacing.xl, paddingTop: spacing.md, borderTopWidth: 1 },
  reportButton: { alignSelf: 'center', marginTop: spacing.sm },
  reported: { marginTop: spacing.md },
});
