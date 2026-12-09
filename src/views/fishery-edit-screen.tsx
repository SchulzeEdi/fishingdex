import { Redirect, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Pressable, StyleSheet, View } from 'react-native';

import { SPECIES_SEED, speciesForRegion } from '@/entities/fish-species';
import {
  AMENITIES,
  MAX_FISHERY_PHOTOS,
  currencyForCountry,
  formatCoordinates,
  type FisheryCountry,
  type FisheryKind,
} from '@/entities/fishery';
import { COUNTRIES, useProfile, useSessionStatus } from '@/entities/user';
import {
  FISHERY_LIMITS,
  SpeciesMultiPicker,
  deleteFishery,
  emptyFisheryForm,
  fetchMyFishery,
  formFromFishery,
  pickFisheryPhoto,
  removeFisheryPhotos,
  saveFishery,
  toggleItem,
  uploadFisheryPhoto,
  validateFisheryForm,
  type FisheryFormErrors,
  type FisheryFormField,
  type FisheryFormInput,
} from '@/features/fishery-manage';
import { toAppError } from '@/shared/api';
import { confirmAction, getDeviceLocation } from '@/shared/device';
import { useI18n, type Translate } from '@/shared/i18n';
import { useAsync } from '@/shared/lib';
import {
  AppText,
  Button,
  EmptyState,
  FilterChip,
  Icon,
  Photo,
  Screen,
  ScreenHeader,
  SegmentedControl,
  Skeleton,
  TextField,
  ToggleRow,
  radius,
  spacing,
  useTheme,
} from '@/shared/ui';

import { BackButton } from './back-button';

const CURRENCY_SYMBOL = { BRL: 'R$', USD: 'US$', ARS: 'ARS' } as const;

function fieldError(t: Translate, errors: FisheryFormErrors, field: FisheryFormField): string | undefined {
  const e = errors[field];
  if (!e) return undefined;
  if (e === 'required') return t('fisheryEdit.required');
  if (e === 'tooShort') return t('fisheryEdit.nameTooShort');
  if (field === 'coordinates') return t('fisheryEdit.coordinatesInvalid');
  if (field === 'whatsapp') return t('fisheryEdit.whatsappInvalid');
  if (field === 'instagram') return t('fisheryEdit.instagramInvalid');
  return t('fisheryEdit.priceInvalid');
}

function saveErrorMessage(t: Translate, e: unknown): string {
  const err = toAppError(e);
  if (err.code === 'network') return t('error.network');
  if (err.code === 'photo_too_large') return t('error.photo_too_large');
  if (err.code === 'photo_unsupported') return t('error.photo_unsupported');
  if (/fishery_limit_reached/.test(err.message)) return t('fisheryEdit.limitReached');
  if (/species_not_found/.test(err.message)) return t('fisheryEdit.speciesInvalid');
  if (/invalid_photo/.test(err.message)) return t('fisheryEdit.photoInvalid');
  return t('error.unknown');
}

function SectionTitle({ title, help }: { title: string; help?: string }) {
  return (
    <View style={styles.sectionTitle}>
      <AppText variant="heading">{title}</AppText>
      {help ? (
        <AppText variant="label" tone="textMuted">
          {help}
        </AppText>
      ) : null}
    </View>
  );
}

/** Cadastro/edição do pesqueiro pelo dono. Novo entra em análise; campos do Parceiro já ficam salvos. */
export function FisheryEditScreen({ fisheryId }: { fisheryId?: string }) {
  const router = useRouter();
  const { colors } = useTheme();
  const { t } = useI18n();
  const status = useSessionStatus();
  const profile = useProfile();
  const editing = !!fisheryId;
  const existing = useAsync(
    () => (fisheryId ? fetchMyFishery(fisheryId) : Promise.resolve(null)),
    `fishery-edit:${fisheryId ?? 'new'}`,
    status === 'signedIn',
  );

  // null = ainda não editou: mostra o salvo (edição) ou vazio no país do perfil (novo).
  const [edited, setForm] = useState<FisheryFormInput | null>(null);
  const [errors, setErrors] = useState<FisheryFormErrors>({});
  const [formError, setFormError] = useState<string | undefined>();
  const [busy, setBusy] = useState<'save' | 'delete' | 'photo' | 'locate' | null>(null);
  const [removedPhotos, setRemovedPhotos] = useState<string[]>([]);

  const initial = useMemo(() => {
    if (!fisheryId) return emptyFisheryForm((profile?.country ?? 'BR') as FisheryCountry);
    return existing.data ? formFromFishery(existing.data) : null;
  }, [fisheryId, existing.data, profile?.country]);
  const form = edited ?? initial;

  const regional = useMemo(() => speciesForRegion(SPECIES_SEED, form?.country ?? 'BR'), [form?.country]);

  if (status === 'signedOut') return <Redirect href="/auth" />;

  const close = () => (router.canGoBack() ? router.back() : router.replace('/my-fisheries'));
  const header = (
    <>
      <BackButton onPress={close} label={t('species.back')} />
      <ScreenHeader title={t(editing ? 'fisheryEdit.titleEdit' : 'fisheryEdit.titleNew')} subtitle={t('fisheryEdit.subtitle')} />
    </>
  );

  if (!form) {
    return (
      <Screen scroll>
        {header}
        {existing.status === 'error' || (existing.status === 'ready' && editing && !existing.data) ? (
          <EmptyState
            icon="alert"
            title={t('fishery.notFoundTitle')}
            message={t('fishery.loadError')}
            actionLabel={t('error.retry')}
            actionVariant="secondary"
            onAction={existing.refresh}
          />
        ) : (
          <View style={styles.form}>
            <Skeleton height={56} rounded={radius.md} />
            <Skeleton height={56} rounded={radius.md} />
          </View>
        )}
      </Screen>
    );
  }

  const set = (patch: Partial<FisheryFormInput>) => {
    setForm({ ...form, ...patch });
    const touched = Object.keys(patch) as FisheryFormField[];
    if (touched.some((k) => errors[k])) {
      const next = { ...errors };
      for (const k of touched) delete next[k];
      setErrors(next);
    }
    if (formError) setFormError(undefined);
  };

  const fillWithMyLocation = async () => {
    setBusy('locate');
    const r = await getDeviceLocation('precise');
    setBusy(null);
    if (r.status === 'ok') set({ coordinates: formatCoordinates({ lat: r.lat, lng: r.lng }) });
    else setFormError(t(r.status === 'denied' ? 'fisheryEdit.locationDenied' : 'fishery.locationUnavailable'));
  };

  const addPhoto = async (source: 'camera' | 'library') => {
    const picked = await pickFisheryPhoto(source);
    if (picked.status === 'denied') {
      setFormError(t('register.photoDenied'));
      return;
    }
    if (picked.status === 'unsupported') {
      setFormError(t('error.photo_unsupported'));
      return;
    }
    if (picked.status !== 'ok') return;
    setBusy('photo');
    try {
      const url = await uploadFisheryPhoto(picked.uri);
      set({ photos: [...form.photos, url] });
    } catch (e) {
      setFormError(saveErrorMessage(t, e));
    } finally {
      setBusy(null);
    }
  };

  const removePhoto = (url: string) => {
    set({ photos: form.photos.filter((p) => p !== url) });
    setRemovedPhotos((r) => [...r, url]);
  };

  const submit = async () => {
    const result = validateFisheryForm(form);
    if (!result.ok) {
      setErrors(result.errors);
      setFormError(t('fisheryEdit.fixErrors'));
      return;
    }
    setBusy('save');
    try {
      const id = await saveFishery(fisheryId ?? null, result.value);
      // Só apaga os arquivos depois de salvar (se cancelar, a foto antiga continua valendo).
      await removeFisheryPhotos(removedPhotos);
      if (editing) close();
      else router.replace(`/fisheries/${id}`);
    } catch (e) {
      setFormError(saveErrorMessage(t, e));
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    if (!fisheryId) return;
    const ok = await confirmAction({
      title: t('fisheryEdit.deleteTitle'),
      message: t('fisheryEdit.deleteMessage'),
      confirmLabel: t('auth.deleteConfirm'),
      cancelLabel: t('register.cancel'),
      destructive: true,
    });
    if (!ok) return;
    setBusy('delete');
    try {
      await deleteFishery({ id: fisheryId, photos: [...form.photos, ...removedPhotos] });
      router.replace('/my-fisheries');
    } catch (e) {
      setFormError(saveErrorMessage(t, e));
      setBusy(null);
    }
  };

  const symbol = CURRENCY_SYMBOL[currencyForCountry(form.country)];
  const kinds: { value: FisheryKind; label: string }[] = [
    { value: 'sport', label: t('fishery.kind.sport') },
    { value: 'harvest', label: t('fishery.kind.harvest') },
    { value: 'both', label: t('fishery.kind.both') },
  ];

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.fill}>
      <Screen scroll edges={['top', 'bottom']} keyboardShouldPersistTaps="handled">
        {header}
        <View style={styles.form}>
          {existing.data?.status === 'approved' ? (
            <View style={[styles.notice, { backgroundColor: colors.surfaceMuted }]}>
              <Icon name="alert" size={16} color={colors.textMuted} />
              <AppText variant="label" tone="textMuted" style={styles.grow}>
                {t('fisheryEdit.reviewOnChange')}
              </AppText>
            </View>
          ) : null}
          <SectionTitle title={t('fisheryEdit.basicSection')} help={t('fisheryEdit.basicSectionHelp')} />
          <TextField
            label={t('fisheryEdit.name')}
            value={form.name}
            onChangeText={(v) => set({ name: v })}
            placeholder={t('fisheryEdit.namePlaceholder')}
            autoCapitalize="words"
            maxLength={FISHERY_LIMITS.name}
            error={fieldError(t, errors, 'name')}
          />
          <View style={styles.field}>
            <AppText variant="label">{t('fisheryEdit.kind')}</AppText>
            <SegmentedControl
              accessibilityLabel={t('fisheryEdit.kind')}
              stretch
              value={form.kind}
              onChange={(v) => set({ kind: v })}
              options={kinds}
            />
            <AppText variant="caption" tone="textMuted">
              {t('fisheryEdit.kindHelp')}
            </AppText>
          </View>
          <View style={styles.field}>
            <AppText variant="label">{t('onboarding.country')}</AppText>
            <View style={styles.chips}>
              {COUNTRIES.map((c) => (
                <FilterChip key={c} label={t(`country.${c}`)} selected={form.country === c} onPress={() => set({ country: c })} />
              ))}
            </View>
          </View>
          <View style={styles.row}>
            <View style={styles.grow}>
              <TextField
                label={t('fisheryEdit.city')}
                value={form.city}
                onChangeText={(v) => set({ city: v })}
                autoCapitalize="words"
                maxLength={FISHERY_LIMITS.city}
                error={fieldError(t, errors, 'city')}
              />
            </View>
            <View style={styles.state}>
              <TextField
                label={t('fisheryEdit.state')}
                value={form.state}
                onChangeText={(v) => set({ state: v })}
                autoCapitalize="words"
                maxLength={FISHERY_LIMITS.state}
              />
            </View>
          </View>
          <View style={styles.field}>
            <TextField
              label={t('fisheryEdit.location')}
              value={form.coordinates}
              onChangeText={(v) => set({ coordinates: v })}
              placeholder="-27.21420, -49.64310"
              icon="map-pin"
              autoCapitalize="none"
              keyboardType="numbers-and-punctuation"
              help={t('fisheryEdit.locationHelp')}
              error={fieldError(t, errors, 'coordinates')}
            />
            <Button
              label={t('fisheryEdit.useMyLocation')}
              variant="secondary"
              icon="map-pin"
              loading={busy === 'locate'}
              onPress={fillWithMyLocation}
            />
          </View>
          <TextField
            label={t('fisheryEdit.whatsapp')}
            value={form.whatsapp}
            onChangeText={(v) => set({ whatsapp: v })}
            placeholder={t('fisheryEdit.whatsappPlaceholder')}
            keyboardType="phone-pad"
            help={t('fisheryEdit.whatsappHelp')}
            error={fieldError(t, errors, 'whatsapp')}
          />
          <ToggleRow
            label={t('fisheryEdit.camping')}
            description={t('fisheryEdit.campingHelp')}
            value={form.camping}
            onValueChange={(v) => set({ camping: v })}
          />

          <SectionTitle title={t('fisheryEdit.partnerSection')} help={t('fisheryEdit.partnerSectionHelp')} />

          <View style={styles.field}>
            <AppText variant="label">
              {t('fisheryEdit.photos', { count: form.photos.length, max: MAX_FISHERY_PHOTOS })}
            </AppText>
            {form.photos.length > 0 ? (
              <View style={styles.photos}>
                {form.photos.map((uri, i) => (
                  <View key={uri} style={styles.photo}>
                    <Photo uri={uri} aspectRatio={16 / 9} rounded={radius.md} accessibilityLabel={t('fishery.photoOf', { name: form.name, n: i + 1 })} />
                    <Pressable
                      onPress={() => removePhoto(uri)}
                      accessibilityRole="button"
                      accessibilityLabel={t('fisheryEdit.photoRemove')}
                      hitSlop={8}
                      style={[styles.photoRemove, { backgroundColor: colors.surface }]}
                    >
                      <Icon name="plus" size={18} color={colors.danger} />
                    </Pressable>
                  </View>
                ))}
              </View>
            ) : null}
            {form.photos.length < MAX_FISHERY_PHOTOS ? (
              <View style={styles.chips}>
                <Button
                  label={t('register.photoCamera')}
                  variant="secondary"
                  icon="camera"
                  loading={busy === 'photo'}
                  onPress={() => addPhoto('camera')}
                />
                <Button label={t('register.photoLibrary')} variant="secondary" onPress={() => addPhoto('library')} />
              </View>
            ) : null}
          </View>

          <View style={styles.row}>
            <View style={styles.grow}>
              <TextField
                label={t('fisheryEdit.entryPrice')}
                value={form.entryPrice}
                onChangeText={(v) => set({ entryPrice: v })}
                keyboardType="decimal-pad"
                unit={symbol}
                error={fieldError(t, errors, 'entryPrice')}
              />
            </View>
            <View style={styles.grow}>
              <TextField
                label={t('fisheryEdit.pricePerKg')}
                value={form.pricePerKg}
                onChangeText={(v) => set({ pricePerKg: v })}
                keyboardType="decimal-pad"
                unit={symbol}
                error={fieldError(t, errors, 'pricePerKg')}
              />
            </View>
          </View>
          {form.camping ? (
            <TextField
              label={t('fisheryEdit.campingPrice')}
              value={form.campingPrice}
              onChangeText={(v) => set({ campingPrice: v })}
              keyboardType="decimal-pad"
              unit={symbol}
              help={t('fisheryEdit.campingPriceHelp')}
              error={fieldError(t, errors, 'campingPrice')}
            />
          ) : null}

          <View style={styles.field}>
            <AppText variant="label">{t('fishery.amenitiesTitle')}</AppText>
            <View style={styles.chips}>
              {AMENITIES.map((a) => (
                <FilterChip
                  key={a}
                  label={t(`amenity.${a}`)}
                  selected={form.amenities.includes(a)}
                  onPress={() => set({ amenities: toggleItem(form.amenities, a) })}
                />
              ))}
            </View>
          </View>

          <SpeciesMultiPicker species={regional} value={form.species} onChange={(ids) => set({ species: ids })} />

          <TextField
            label={t('fisheryEdit.hours')}
            value={form.openingHours}
            onChangeText={(v) => set({ openingHours: v })}
            placeholder={t('fisheryEdit.hoursPlaceholder')}
            maxLength={FISHERY_LIMITS.openingHours}
          />
          <TextField
            label={t('fisheryEdit.address')}
            value={form.address}
            onChangeText={(v) => set({ address: v })}
            maxLength={FISHERY_LIMITS.address}
          />
          <TextField
            label={t('fisheryEdit.instagram')}
            value={form.instagram}
            onChangeText={(v) => set({ instagram: v })}
            placeholder="@pesqueiro"
            autoCapitalize="none"
            error={fieldError(t, errors, 'instagram')}
          />
          <TextField
            label={t('fisheryEdit.description')}
            value={form.description}
            onChangeText={(v) => set({ description: v })}
            placeholder={t('fisheryEdit.descriptionPlaceholder')}
            maxLength={FISHERY_LIMITS.description}
            multiline
          />

          {formError ? (
            <View style={styles.formError} accessibilityLiveRegion="polite">
              <Icon name="alert" size={16} color={colors.danger} />
              <AppText variant="label" tone="danger" style={styles.grow}>
                {formError}
              </AppText>
            </View>
          ) : null}

          <Button
            label={t(editing ? 'onboarding.save' : 'fisheryEdit.submit')}
            block
            loading={busy === 'save'}
            disabled={busy === 'photo'}
            onPress={submit}
          />
          {!editing ? (
            <AppText variant="caption" tone="textMuted" align="center">
              {t('fisheryEdit.reviewNote')}
            </AppText>
          ) : (
            <Button label={t('fisheryEdit.delete')} variant="ghost" loading={busy === 'delete'} onPress={remove} />
          )}
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  form: { gap: spacing.lg, marginTop: spacing.md },
  sectionTitle: { gap: spacing.xs, marginTop: spacing.md },
  field: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.md },
  grow: { flex: 1 },
  state: { width: 110 },
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  photo: { width: '48%' },
  photoRemove: {
    position: 'absolute',
    top: spacing.xs,
    right: spacing.xs,
    width: 32,
    height: 32,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '45deg' }],
  },
  formError: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  notice: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg },
});
