import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useMyCatches } from '@/entities/catch';
import { SPECIES_SEED, speciesName } from '@/entities/fish-species';
import { useProfile } from '@/entities/user';
import { deleteMyCatch } from '@/features/register-catch';
import { ShareCatchButton } from '@/features/share-catch';
import { toAppError } from '@/shared/api';
import { confirmAction, showAlert } from '@/shared/device';
import { formatRelativeTime, formatSize, formatWeight, useI18n } from '@/shared/i18n';
import {
  AppText,
  Button,
  Chip,
  EmptyState,
  Photo,
  Screen,
  radius,
  spacing,
  useTheme,
} from '@/shared/ui';

import { BackButton } from './back-button';
import { RegisterCatchScreen } from './register-catch-screen';

function Detail({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.detail, { borderColor: colors.border }]}>
      <AppText variant="label" tone="textMuted">
        {label}
      </AppText>
      <AppText variant="label" style={styles.detailValue}>
        {value}
      </AppText>
    </View>
  );
}

function CatchNotFound({ onBack }: { onBack: () => void }) {
  const { t } = useI18n();
  return (
    <Screen>
      <View style={styles.padded}>
        <BackButton onPress={onBack} label={t('species.back')} />
        <EmptyState icon="alert" title={t('catch.notFound')} message={t('catch.notFoundMessage')} />
      </View>
    </Screen>
  );
}

/** Sua captura (CHG-010): os dados, "Compartilhar" (T-19), "Editar" e "Excluir" (com a foto). */
export function CatchScreen({ catchId }: { catchId: string }) {
  const router = useRouter();
  const { t, locale } = useI18n();
  const entry = useMyCatches().find((c) => c.id === catchId);
  const anglerName = useProfile()?.name;
  const [deleting, setDeleting] = useState(false);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/profile'));
  if (!entry) return <CatchNotFound onBack={goBack} />;

  const species = SPECIES_SEED.find((s) => s.id === entry.speciesId);
  const name = species ? speciesName(species, locale) : entry.speciesId;

  const remove = async () => {
    const ok = await confirmAction({
      title: t('catch.deleteTitle'),
      message: t('catch.deleteMessage'),
      confirmLabel: t('catch.deleteConfirm'),
      cancelLabel: t('register.cancel'),
      destructive: true,
    });
    if (!ok) return;
    setDeleting(true);
    try {
      await deleteMyCatch(entry);
      goBack();
    } catch (e) {
      setDeleting(false);
      const code = toAppError(e).code;
      showAlert(t('catch.delete'), t(code === 'network' ? 'error.network' : 'error.unknown'));
    }
  };

  return (
    <Screen scroll>
      <BackButton onPress={goBack} label={t('species.back')} />
      <Photo uri={entry.photoUrl} rounded={radius.lg} accessibilityLabel={name} />

      <View style={styles.titleBlock}>
        <AppText variant="label" tone="textMuted">
          {t('catch.title')}
        </AppText>
        <AppText variant="title" accessibilityRole="header">
          {name}
        </AppText>
        <AppText variant="display" tabular>
          {formatSize(locale, entry.sizeCm)}
        </AppText>
        {entry.isPrivate ? (
          <View style={styles.tags}>
            <Chip icon="lock" label={t('feed.privatePlace')} />
          </View>
        ) : null}
      </View>

      <View style={styles.details}>
        {entry.weightKg ? (
          <Detail label={t('register.weight')} value={formatWeight(locale, entry.weightKg)} />
        ) : null}
        {entry.bait ? <Detail label={t('catch.bait')} value={entry.bait} /> : null}
        {entry.place ? <Detail label={t('register.place')} value={entry.place} /> : null}
        {/* T-28: só o dono chega aqui; o ponto em si fica no mapa dos meus pontos. */}
        {entry.lat !== undefined && entry.lng !== undefined ? (
          <Detail label={t('register.location')} value={t('catch.pointSaved')} />
        ) : null}
        {entry.rod ? <Detail label={t('register.rod')} value={entry.rod} /> : null}
        {entry.reel ? <Detail label={t('register.reel')} value={entry.reel} /> : null}
        {entry.line ? <Detail label={t('register.line')} value={entry.line} /> : null}
        <Detail label={t('catch.registered')} value={formatRelativeTime(locale, entry.caughtAt)} />
      </View>

      <View style={styles.actions}>
        <ShareCatchButton
          entry={entry}
          speciesName={name}
          anglerName={anglerName}
          variant="primary"
          disabled={deleting}
        />
        <Button
          label={t('catch.edit')}
          variant="secondary"
          block
          disabled={deleting}
          onPress={() => router.push({ pathname: '/register', params: { edit: entry.id } })}
        />
        {species ? (
          <Button
            label={t('feed.viewSpecies')}
            variant="secondary"
            icon="fish"
            block
            disabled={deleting}
            onPress={() => router.push(`/species/${species.id}`)}
          />
        ) : null}
        <Button
          label={t('catch.delete')}
          variant="danger"
          block
          loading={deleting}
          onPress={() => void remove()}
        />
      </View>
    </Screen>
  );
}

/** Editar captura: o formulário do registro já preenchido. */
export function EditCatchScreen({ catchId }: { catchId: string }) {
  const router = useRouter();
  const original = useMyCatches().find((c) => c.id === catchId);
  if (!original)
    return (
      <CatchNotFound
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/profile'))}
      />
    );
  return <RegisterCatchScreen key={original.id} original={original} />;
}

const styles = StyleSheet.create({
  padded: { paddingHorizontal: spacing.lg },
  titleBlock: { gap: spacing.xs, marginTop: spacing.lg },
  tags: { flexDirection: 'row', marginTop: spacing.xs },
  details: { marginTop: spacing.lg },
  detail: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
  },
  detailValue: { flexShrink: 1, textAlign: 'right' },
  actions: { gap: spacing.sm, marginTop: spacing.xl },
});
