import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { catchActions, saveDexCover, type Catch } from '@/entities/catch';
import { formatSize, useI18n } from '@/shared/i18n';
import { AppText, Icon, Photo, radius, spacing, useTheme } from '@/shared/ui';

interface CoverPickerProps {
  speciesId: string;
  /** Foto da espécie (colorida); null = silhueta. */
  speciesPhotoUri: string | null;
  /** Capturas próprias da espécie; só as com foto viram opção. */
  catches: readonly Catch[];
  /** Captura que é a capa agora; null = foto da espécie. */
  selectedCatchId: string | null;
}

/**
 * Capa da espécie na Coleção (CHG-009): a foto da espécie (padrão) ou uma captura do pescador.
 * Troca na hora e volta atrás se o servidor recusar.
 */
export function CoverPicker({
  speciesId,
  speciesPhotoUri,
  catches,
  selectedCatchId,
}: CoverPickerProps) {
  const { colors } = useTheme();
  const { t, locale } = useI18n();
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const withPhoto = catches.filter((c) => c.photoUrl);
  if (withPhoto.length === 0) return null;

  const choose = async (catchId: string | null) => {
    if (saving || catchId === selectedCatchId) return;
    const previous = selectedCatchId;
    catchActions.setCover(speciesId, catchId);
    setSaving(true);
    setFailed(false);
    try {
      await saveDexCover(speciesId, catchId);
    } catch {
      catchActions.setCover(speciesId, previous);
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };

  const options = [
    { key: 'species', catchId: null, uri: speciesPhotoUri, label: t('species.coverSpecies') },
    ...withPhoto.map((c) => ({
      key: c.id,
      catchId: c.id,
      uri: c.photoUrl ?? null,
      label: formatSize(locale, c.sizeCm),
    })),
  ];

  return (
    <View style={styles.root}>
      <AppText variant="heading">{t('species.cover')}</AppText>
      <AppText variant="caption" tone="textMuted">
        {t('species.coverHint')}
      </AppText>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
        accessibilityRole="radiogroup"
        accessibilityLabel={t('species.cover')}
      >
        {options.map((o) => {
          const selected = o.catchId === selectedCatchId;
          const a11y = o.catchId ? t('species.coverCatch', { size: o.label }) : o.label;
          return (
            <Pressable
              key={o.key}
              onPress={() => void choose(o.catchId)}
              disabled={saving}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected, disabled: saving }}
              accessibilityLabel={a11y}
              style={({ pressed }) => [styles.option, pressed && styles.pressed]}
            >
              <View
                style={[
                  styles.thumb,
                  {
                    borderColor: selected ? colors.accent : colors.border,
                    borderWidth: selected ? 3 : 1,
                  },
                ]}
              >
                <Photo
                  uri={o.uri}
                  aspectRatio={1}
                  rounded={radius.md}
                  placeholderWidth="50%"
                  accessibilityLabel={a11y}
                />
                {selected ? (
                  <View style={[styles.check, { backgroundColor: colors.accent }]}>
                    <Icon name="check" size={12} color={colors.accentForeground} />
                  </View>
                ) : null}
              </View>
              <AppText variant="caption" numberOfLines={1} tone={selected ? 'text' : 'textMuted'}>
                {o.label}
              </AppText>
            </Pressable>
          );
        })}
      </ScrollView>
      {failed ? (
        <AppText variant="caption" tone="danger">
          {t('species.coverError')}
        </AppText>
      ) : null}
    </View>
  );
}

const THUMB = 84;

const styles = StyleSheet.create({
  root: { gap: spacing.xs, marginTop: spacing.xl },
  row: { gap: spacing.md, paddingVertical: spacing.sm },
  option: { width: THUMB, gap: spacing.xs, alignItems: 'center' },
  pressed: { opacity: 0.85 },
  thumb: { width: THUMB, borderRadius: radius.md + 3, overflow: 'hidden' },
  check: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 20,
    height: 20,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
