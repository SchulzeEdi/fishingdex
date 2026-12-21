import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import {
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  View,
  type HostInstance,
  type ScrollViewInstance,
} from 'react-native';

import {
  formatPlace,
  loadPlaces,
  placeSuggestions,
  type PlaceCountry,
  type PlaceIndex,
} from '@/entities/place';
import { links } from '@/shared/config';
import { useI18n } from '@/shared/i18n';
import { AppText, Icon, TextField, radius, spacing, useTheme } from '@/shared/ui';

interface PlaceFieldProps {
  value: string;
  onChange: (text: string) => void;
  /** País do pescador: a lista de cidades sugeridas. */
  country: PlaceCountry;
  /** Rolagem da tela: leva o campo ao topo quando as sugestões aparecem (o teclado cobre o fim). */
  scrollRef?: RefObject<ScrollViewInstance | null>;
}

/**
 * "Local" da captura com cidades sugeridas enquanto digita ("labrea" → "Lábrea, AM"), pedido do
 * primeiro pescador (CHG-019). Continua aceitando texto livre (nome de rio, lago, pesqueiro).
 * Sem a lista (sem rede), funciona como um campo comum.
 */
export function PlaceField({ value, onChange, country, scrollRef }: PlaceFieldProps) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const [index, setIndex] = useState<{ country: PlaceCountry; data: PlaceIndex } | null>(null);
  const [open, setOpen] = useState(false);
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wrapRef = useRef<HostInstance>(null);
  const scrolled = useRef(false);

  useEffect(
    () => () => {
      if (blurTimer.current) clearTimeout(blurTimer.current);
    },
    [],
  );

  const ensureLoaded = () => {
    if (index?.country === country) return;
    loadPlaces(country)
      .then((data) => setIndex({ country, data }))
      .catch(() => undefined);
  };

  const suggestions = useMemo(
    () => (open && index?.country === country ? placeSuggestions(index.data, value) : []),
    [open, index, country, value],
  );

  // DT-36: a lista fica abaixo do campo e o teclado cobre o fim da tela. Quando ela aparece, rola
  // uma vez até o campo ficar no topo (no site não há teclado na tela).
  const showing = suggestions.length > 0;
  useEffect(() => {
    if (!showing) {
      scrolled.current = false;
      return;
    }
    const scroll = scrollRef?.current;
    const inner = scroll?.getInnerViewRef();
    if (scrolled.current || Platform.OS === 'web' || !scroll || !inner || !wrapRef.current) return;
    scrolled.current = true;
    wrapRef.current.measureLayout(
      inner,
      (_x: number, y: number) =>
        scroll.scrollTo({ y: Math.max(0, y - spacing.lg), animated: true }),
      () => undefined,
    );
  }, [showing, scrollRef]);

  const pick = (text: string) => {
    if (blurTimer.current) clearTimeout(blurTimer.current);
    onChange(text);
    setOpen(false);
  };

  return (
    <View ref={wrapRef} style={styles.wrap}>
      <TextField
        label={t('register.place')}
        value={value}
        onChangeText={(text) => {
          ensureLoaded();
          setOpen(true);
          onChange(text);
        }}
        onFocus={() => {
          if (blurTimer.current) clearTimeout(blurTimer.current);
          ensureLoaded();
        }}
        // No site o clique na sugestão tira o foco antes de valer: espera um pouco para fechar.
        onBlur={() => {
          blurTimer.current = setTimeout(() => setOpen(false), 250);
        }}
        placeholder={t('register.placePlaceholder')}
        icon="map-pin"
        maxLength={60}
        autoComplete="off"
      />
      {suggestions.length > 0 ? (
        <View
          // Leitor de tela anuncia quando as sugestões aparecem ou mudam.
          accessibilityLiveRegion="polite"
          style={[styles.list, { borderColor: colors.border, backgroundColor: colors.surface }]}
        >
          <AppText variant="caption" tone="textMuted" style={styles.title}>
            {t('register.placeSuggestions')}
          </AppText>
          {suggestions.map((place) => {
            const text = formatPlace(place);
            return (
              <Pressable
                key={text}
                accessibilityRole="button"
                accessibilityLabel={text}
                onPress={() => pick(text)}
                style={({ pressed }) => [
                  styles.row,
                  pressed && { backgroundColor: colors.surfaceMuted },
                ]}
              >
                <Icon name="map-pin" size={16} color={colors.textMuted} />
                <AppText numberOfLines={1} style={styles.name}>
                  {place[0]}
                  <AppText tone="textMuted">, {place[1]}</AppText>
                </AppText>
              </Pressable>
            );
          })}
          {/* Atribuição das listas (Georef é CC BY 4.0): abre a página de créditos. */}
          <Pressable
            accessibilityRole="link"
            onPress={() => Linking.openURL(links.photoCredits)}
            style={styles.sources}
          >
            <AppText variant="caption" tone="textMuted">
              {t('register.placeSources')}
            </AppText>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  list: { borderWidth: 1, borderRadius: radius.md, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    minHeight: 44,
  },
  name: { flex: 1 },
  title: { paddingHorizontal: spacing.md, paddingTop: spacing.sm },
  sources: {
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'flex-end',
    paddingHorizontal: spacing.md,
  },
});
