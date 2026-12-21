import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  KeyboardAvoidingView,
  Pressable,
  StyleSheet,
  View,
  type ScrollViewInstance,
} from 'react-native';

import { useMyCatches, type Catch } from '@/entities/catch';
import {
  SPECIES_SEED,
  speciesForRegion,
  speciesName,
  speciesPhotoUrl,
  type FishSpecies,
} from '@/entities/fish-species';
import { useProfile } from '@/entities/user';
import { buildDex, formatDexNumber, isFirstCatchOfSpecies } from '@/features/dex-collection';
import {
  CatchLocationField,
  GearFields,
  PlaceField,
  SpeciesPicker,
  decimalText,
  editCatch,
  extrasPatch,
  gearInputFrom,
  initialLocation,
  locationToSave,
  newCatchExtras,
  pickCatchPhoto,
  registerCatch,
  resolvePhotoEdit,
  saveErrorAlert,
  validateCatchForm,
  validateGear,
  type CatchFormErrors,
  type FieldError,
  type GearErrors,
  type GearInput,
  type LocationField,
  type PhotoSource,
} from '@/features/register-catch';
import { FisheryPicker, type PickedFishery } from '@/features/fishery-search';
import { reloadMyCatches } from '@/features/session';
import { ShareCatchButton } from '@/features/share-catch';
import { toAppError } from '@/shared/api';
import { chooseOption, showAlert } from '@/shared/device';
import { useI18n } from '@/shared/i18n';
import {
  AppText,
  Button,
  Icon,
  Photo,
  ProgressBar,
  Screen,
  ScreenHeader,
  TextField,
  ToggleRow,
  radius,
  spacing,
  useReduceMotion,
  useTheme,
} from '@/shared/ui';

/** `fisheryName`: pesqueiro marcado no registro (vai para o card de compartilhar). */
type Saved = { entry: Catch; species: FishSpecies; unlocked: boolean; fisheryName?: string };

/** Momento de desbloqueio: a foto da espécie ganha cor (CHG-009; respeita "reduzir movimento"). */
function UnlockMoment({
  saved,
  onDex,
  onDone,
}: {
  saved: Saved;
  onDex: () => void;
  onDone: () => void;
}) {
  const { colors } = useTheme();
  const { t, locale } = useI18n();
  const profile = useProfile();
  const catches = useMyCatches();
  const reduceMotion = useReduceMotion();
  const [reveal] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reduceMotion) {
      reveal.setValue(1);
      return;
    }
    Animated.timing(reveal, {
      toValue: 1,
      duration: 600,
      delay: 250,
      useNativeDriver: true,
    }).start();
  }, [reveal, reduceMotion]);

  const regional = speciesForRegion(SPECIES_SEED, profile?.country ?? 'BR');
  const dex = buildDex(regional, catches, saved.species.habitat);
  const entry = buildDex(regional, catches).entries.find((e) => e.species.id === saved.species.id);
  const name = speciesName(saved.species, locale);
  const grayPhoto = speciesPhotoUrl(saved.species.id, 'gray');
  // Revela a foto da espécie (a capa padrão da Coleção); sem ela, a foto da captura.
  const revealPhoto = speciesPhotoUrl(saved.species.id) ?? saved.entry.photoUrl;

  return (
    <Screen scroll edges={['top', 'bottom']}>
      <View style={styles.moment}>
        <AppText variant="heading" tone="accentInk" align="center" accessibilityRole="header">
          {saved.unlocked ? t('unlock.title') : t('register.savedTitle')}
        </AppText>

        <View
          style={[
            styles.revealFrame,
            { backgroundColor: colors.surfaceMuted, borderColor: colors.accent },
          ]}
        >
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              styles.center,
              { opacity: Animated.subtract(1, reveal) },
            ]}
          >
            {grayPhoto ? (
              <Photo
                uri={grayPhoto}
                aspectRatio={1}
                rounded={radius.xl}
                accessibilityLabel={name}
                style={styles.fullWidth}
              />
            ) : (
              <Icon name="fish-silhouette" width="62%" height="40%" color={colors.silhouette} />
            )}
          </Animated.View>
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              {
                opacity: reveal,
                transform: [{ scale: Animated.add(0.94, Animated.multiply(reveal, 0.06)) }],
              },
            ]}
          >
            {revealPhoto ? (
              <Photo
                uri={revealPhoto}
                aspectRatio={1}
                rounded={radius.xl}
                accessibilityLabel={name}
              />
            ) : (
              <View style={[StyleSheet.absoluteFill, styles.center]} accessibilityLabel={name}>
                <Icon name="fish-silhouette" width="62%" height="40%" color={colors.primary} />
              </View>
            )}
          </Animated.View>
        </View>

        {entry ? (
          <AppText variant="label" tone="textMuted" tabular align="center">
            {t('dex.number', { number: formatDexNumber(entry.number) })}
          </AppText>
        ) : null}
        <AppText variant="title" align="center">
          {name}
        </AppText>
        {saved.unlocked ? (
          <View style={styles.progress}>
            <AppText variant="label" tone="textMuted" align="center">
              {t('dex.progress', { unlocked: dex.unlocked, total: dex.total })}
            </AppText>
            <ProgressBar
              percent={dex.percent}
              now={dex.unlocked}
              max={dex.total}
              accessibilityLabel={t('dex.title')}
            />
          </View>
        ) : (
          <AppText tone="textMuted" align="center">
            {t('register.savedMessage')}
          </AppText>
        )}

        <View style={styles.momentActions}>
          {saved.unlocked ? <Button label={t('unlock.viewDex')} block onPress={onDex} /> : null}
          {/* T-19: um primário por tela — "Ver na coleção" no desbloqueio, senão "Compartilhar". */}
          <ShareCatchButton
            entry={saved.entry}
            speciesName={name}
            anglerName={profile?.name}
            fisheryName={saved.fisheryName}
            variant={saved.unlocked ? 'secondary' : 'primary'}
          />
          <Button
            label={t('unlock.continue')}
            variant="ghost"
            onPress={onDone}
            style={styles.centerSelf}
          />
        </View>
      </View>
    </Screen>
  );
}

/**
 * Registrar captura, sem cota do mês para ninguém (D-16, T-17); com `original`, edita uma captura
 * já registrada (CHG-010): mesmo formulário preenchido, sem pesqueiro (a marcação fica) e sem
 * momento de desbloqueio. Ponto ("Usar minha localização") e equipamento são opcionais nos dois
 * (T-28) e só o dono vê.
 */
export function RegisterCatchScreen({
  initialSpeciesId,
  original,
}: {
  initialSpeciesId?: string;
  original?: Catch;
}) {
  const router = useRouter();
  const { colors } = useTheme();
  const { t, locale } = useI18n();
  const editing = original !== undefined;
  const profile = useProfile();
  const mine = useMyCatches();

  const regional = useMemo(
    () => speciesForRegion(SPECIES_SEED, profile?.country ?? 'BR'),
    [profile?.country],
  );
  const [species, setSpecies] = useState<FishSpecies | null>(() =>
    original
      ? (SPECIES_SEED.find((s) => s.id === original.speciesId) ?? null)
      : (regional.find((s) => s.id === initialSpeciesId) ?? null),
  );
  const [photoUri, setPhotoUri] = useState<string | null>(original?.photoUrl ?? null);
  const [size, setSize] = useState(() => decimalText(original?.sizeCm, locale));
  const [weight, setWeight] = useState(() => decimalText(original?.weightKg, locale));
  const [bait, setBait] = useState(original?.bait ?? '');
  const [place, setPlace] = useState(original?.place ?? '');
  const scrollRef = useRef<ScrollViewInstance>(null);
  const [isPrivate, setIsPrivate] = useState(original?.isPrivate ?? false);
  const [fishery, setFishery] = useState<PickedFishery | null>(null);
  const [location, setLocation] = useState<LocationField>(() => initialLocation(original));
  const [gear, setGear] = useState<GearInput>(() => gearInputFrom(original));
  const [gearErrors, setGearErrors] = useState<GearErrors>({});
  const [errors, setErrors] = useState<CatchFormErrors>({});
  const [saved, setSaved] = useState<Saved | null>(null);
  const [saving, setSaving] = useState(false);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const msg = (e?: FieldError) => (e ? t(e.key, e.params) : undefined);

  if (saved) {
    return <UnlockMoment saved={saved} onDex={() => router.dismissTo('/dex')} onDone={close} />;
  }

  // Tocar no quadro da foto abre câmera ou galeria (feedback do primeiro usuário, BUG-006): é o
  // gesto que os outros apps ensinam. No site vai direto para escolher o arquivo.
  const askPhoto = async () => {
    const source = await chooseOption<PhotoSource>({
      title: photoUri ? t('register.photoChange') : t('register.photoAdd'),
      options: [
        { value: 'camera', label: t('register.photoCamera') },
        { value: 'library', label: t('register.photoLibrary') },
      ],
      cancelLabel: t('register.cancel'),
      webDefault: 'library',
    });
    if (source) await choosePhoto(source);
  };

  const choosePhoto = async (source: PhotoSource) => {
    const result = await pickCatchPhoto(source);
    if (result.status === 'ok') setPhotoUri(result.uri);
    if (result.status === 'denied') showAlert(t('register.photoAdd'), t('register.photoDenied'));
    if (result.status === 'unsupported')
      showAlert(t('register.photoAdd'), t('error.photo_unsupported'));
  };

  const save = async () => {
    const result = validateCatchForm({ speciesId: species?.id ?? null, size, weight }, species);
    const gearResult = validateGear(gear);
    setGearErrors(gearResult.ok ? {} : gearResult.errors);
    if (!result.ok || !species || !gearResult.ok) {
      setErrors(result.ok ? {} : result.errors);
      return;
    }
    const extras = { point: locationToSave(location), gear: gearResult.gear };
    const unlocked = isFirstCatchOfSpecies(mine, species.id);
    setSaving(true);
    try {
      if (original) {
        await editCatch(original, {
          speciesId: species.id,
          sizeCm: result.sizeCm,
          weightKg: result.weightKg,
          isPrivate,
          bait: bait.trim() || undefined,
          place: place.trim() || undefined,
          photo: resolvePhotoEdit(original.photoUrl, photoUri),
          extras: extrasPatch(original, extras),
        });
        close();
        return;
      }
      const entry = await registerCatch({
        speciesId: species.id,
        sizeCm: result.sizeCm,
        weightKg: result.weightKg,
        isPrivate,
        photoUri,
        bait: bait.trim() || undefined,
        place: place.trim() || undefined,
        fisheryId: isPrivate ? undefined : fishery?.id,
        ...newCatchExtras(extras),
      });
      setSaved({ entry, species, unlocked, fisheryName: isPrivate ? undefined : fishery?.name });
    } catch (e) {
      // O servidor é a autoridade: mesmas regras da tela, mais o anti-spam de 20 em 24 h.
      const code = toAppError(e).code;
      if (code === 'size_exceeds_max') {
        setErrors({
          size: { key: 'register.sizeTooBig', params: { max: species.maxPlausibleSizeCm } },
        });
      } else if (code === 'weight_exceeds_max') {
        setErrors({
          weight: {
            key: 'register.weightTooBig',
            params: { max: species.maxPlausibleWeightKg ?? 0 },
          },
        });
      } else {
        // No site o aviso é o alert() do navegador (BUG-001). save_timeout: pode ter gravado depois do
        // prazo — recarrega o diário e pede para conferir antes de tentar de novo. Teto diário
        // (daily_limit_reached) e cota antiga (free_limit_reached) viram só um aviso, sem paywall.
        const feedback = saveErrorAlert(code, editing);
        if (feedback.reloadCatches) reloadMyCatches().catch(() => undefined);
        showAlert(t(feedback.title), t(feedback.message, feedback.params));
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.fill}>
      <Screen
        scroll
        edges={['top', 'bottom']}
        keyboardShouldPersistTaps="handled"
        scrollRef={scrollRef}
      >
        <ScreenHeader
          title={t(editing ? 'catch.edit' : 'catch.register')}
          subtitle={t(editing ? 'register.editSubtitle' : 'register.subtitle')}
          right={<Button label={t('register.cancel')} variant="ghost" onPress={close} />}
        />

        <View style={styles.gap}>
          <View style={styles.photoBlock}>
            <Pressable
              onPress={askPhoto}
              accessibilityRole="button"
              accessibilityLabel={photoUri ? t('register.photoChange') : t('register.photoAdd')}
              style={({ pressed }) => pressed && styles.pressed}
            >
              <Photo
                uri={photoUri}
                accessibilityLabel={photoUri ? t('register.photoChange') : t('register.photoAdd')}
              >
                <View style={[styles.photoHint, { backgroundColor: colors.surface }]}>
                  <Icon name="camera" size={18} color={colors.primary} />
                  <AppText variant="label" tone="primary">
                    {photoUri ? t('register.photoChange') : t('register.photoAdd')}
                  </AppText>
                </View>
              </Photo>
            </Pressable>
            {photoUri ? (
              <Button
                label={t('register.photoRemove')}
                variant="ghost"
                onPress={() => setPhotoUri(null)}
                style={styles.centerSelf}
              />
            ) : null}
            <AppText variant="caption" tone="textMuted">
              {t('register.photoHelp')}
            </AppText>
          </View>

          <SpeciesPicker
            species={regional}
            value={species}
            onChange={(s) => {
              setSpecies(s);
              setErrors((e) => ({ ...e, species: undefined, size: undefined, weight: undefined }));
            }}
            error={msg(errors.species)}
          />

          <View style={styles.pair}>
            <View style={styles.flexBtn}>
              <TextField
                label={t('register.size')}
                value={size}
                onChangeText={(v) => {
                  setSize(v);
                  if (errors.size) setErrors((e) => ({ ...e, size: undefined }));
                }}
                placeholder="0"
                unit="cm"
                keyboardType="decimal-pad"
                help={t('catch.sizeRequired')}
                error={msg(errors.size)}
                maxLength={6}
              />
            </View>
            <View style={styles.flexBtn}>
              <TextField
                label={t('register.weight')}
                value={weight}
                onChangeText={(v) => {
                  setWeight(v);
                  if (errors.weight) setErrors((e) => ({ ...e, weight: undefined }));
                }}
                placeholder={t('register.optional')}
                unit="kg"
                keyboardType="decimal-pad"
                error={msg(errors.weight)}
                maxLength={6}
              />
            </View>
          </View>

          <TextField
            label={t('catch.bait')}
            value={bait}
            onChangeText={setBait}
            placeholder={t('register.baitPlaceholder')}
            maxLength={40}
          />
          <PlaceField
            value={place}
            onChange={setPlace}
            country={profile?.country ?? 'BR'}
            scrollRef={scrollRef}
          />
          <CatchLocationField value={location} onChange={setLocation} />
          <ToggleRow
            label={t('feed.privatePlace')}
            description={t('register.privateHelp')}
            icon="lock"
            value={isPrivate}
            onValueChange={(v) => {
              setIsPrivate(v);
              // Local privado não revela o pesqueiro.
              if (v) setFishery(null);
            }}
          />
          {!isPrivate && !editing ? (
            <FisheryPicker
              value={fishery}
              onChange={setFishery}
              country={profile?.country ?? null}
            />
          ) : null}

          <GearFields
            value={gear}
            errors={gearErrors}
            onChange={(field, text) => {
              setGear((g) => ({ ...g, [field]: text }));
              if (gearErrors[field]) setGearErrors((e) => ({ ...e, [field]: undefined }));
            }}
          />

          <Button
            label={t(editing ? 'register.saveEdit' : 'register.save')}
            block
            icon="check"
            loading={saving}
            disabled={location.status === 'locating'}
            onPress={save}
          />
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  gap: { gap: spacing.lg },
  photoBlock: { gap: spacing.sm },
  photoHint: {
    position: 'absolute',
    bottom: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    height: 32,
    borderRadius: radius.full,
  },
  pressed: { opacity: 0.85 },
  flexBtn: { flex: 1 },
  pair: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  moment: { alignItems: 'stretch', gap: spacing.md, paddingTop: spacing.xxl },
  revealFrame: {
    aspectRatio: 1,
    width: '78%',
    alignSelf: 'center',
    borderRadius: radius.xl,
    borderWidth: 2,
    overflow: 'hidden',
    marginVertical: spacing.lg,
  },
  center: { alignItems: 'center', justifyContent: 'center' },
  fullWidth: { width: '100%' },
  progress: { gap: spacing.sm, marginTop: spacing.sm },
  momentActions: { gap: spacing.sm, marginTop: spacing.xl },
  centerSelf: { alignSelf: 'center' },
});
