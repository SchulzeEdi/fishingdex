import { useEffect, useRef, useState, type ComponentRef, type Ref } from 'react';
import { Image, PixelRatio, StyleSheet, Text, View, type TextStyle } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { Icon, type IconName } from '@/shared/ui';

import { BRAND_MARK } from '../config/brand-mark';
import { CARD_PIXELS, CARD_POINTS, type CardTextStyle } from '../lib/card-layout';
import type { ShareCardLines } from '../model/share-card';
import { CARD_STYLE } from './card-style';

/**
 * A foto já foi baixada para o cache no toque (`prepare`); aqui só decodifica. Se ainda assim não
 * aparecer nesse prazo, vira a silhueta: o card sai em ≤ 3 s (RNF-3).
 */
export const CACHED_PHOTO_TIMEOUT_MS = 1000;

type PhotoState = 'loading' | 'ok' | 'failed';

interface ShareCardViewProps {
  lines: ShareCardLines;
  photoUrl: string | null;
  /** Chamado uma vez, quando o card está desenhado (foto carregada ou trocada pela silhueta). */
  onReady: () => void;
  ref?: Ref<ComponentRef<typeof View>>;
}

/**
 * Card de compartilhar no app — capturado pelo react-native-view-shot. Mesma geometria do desenho
 * do site (`lib/draw-card.ts`): grade de 360 × 450 pontos ampliada para dar exatamente
 * 1080 × 1350 px na captura, em qualquer densidade de tela. Texto não acompanha a fonte ampliada
 * do sistema: é uma imagem com tamanho fixo.
 */
export function ShareCardView({ lines, photoUrl, onReady, ref }: ShareCardViewProps) {
  const s = CARD_STYLE;
  const { colors, space, text } = s;
  // 1 ponto do card em dp: a largura do card em dp vezes a densidade dá 1080 px.
  const u = CARD_PIXELS.width / PixelRatio.get() / CARD_POINTS.width;
  const [photo, setPhoto] = useState<PhotoState>(photoUrl ? 'loading' : 'failed');
  const [laidOut, setLaidOut] = useState(false);

  useEffect(() => {
    if (photo !== 'loading') return;
    const timer = setTimeout(() => setPhoto('failed'), CACHED_PHOTO_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [photo]);

  // O aviso de "pronto" sai uma vez só, mesmo que a tela redesenhe o card.
  const onReadyRef = useRef(onReady);
  const fired = useRef(false);
  useEffect(() => {
    onReadyRef.current = onReady;
  });

  useEffect(() => {
    if (!laidOut || photo === 'loading' || fired.current) return;
    // Dois quadros: a foto decodificada já está pintada na view quando a captura acontece.
    let second = 0;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => {
        if (fired.current) return;
        fired.current = true;
        onReadyRef.current();
      });
    });
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
    };
  }, [laidOut, photo]);

  const font = (style: CardTextStyle, color: string): TextStyle => ({
    fontFamily: style.fontFamily,
    fontSize: style.fontSize * u,
    lineHeight: style.lineHeight * u,
    letterSpacing: (style.letterSpacing ?? 0) * u,
    color,
  });
  const footerHeight = space.md * 2 + Math.max(s.iconSize.mark, text.brand.lineHeight);
  const rankHeight = text.rank.lineHeight + space.xs * 2;

  const meta = (icon: IconName, value: string) => (
    <View
      style={[
        styles.row,
        { gap: space.sm * u, minHeight: Math.max(text.meta.lineHeight, s.iconSize.meta) * u },
      ]}
    >
      <Icon name={icon} size={s.iconSize.meta * u} color={colors.accent} />
      <Text allowFontScaling={false} numberOfLines={1} style={[styles.shrink, font(text.meta, colors.textMuted)]}>
        {value}
      </Text>
    </View>
  );

  const vb = BRAND_MARK.viewBox;
  return (
    <View
      ref={ref}
      collapsable={false}
      onLayout={() => setLaidOut(true)}
      style={{
        width: CARD_POINTS.width * u,
        height: CARD_POINTS.height * u,
        backgroundColor: colors.background,
      }}
    >
      <View
        style={[
          styles.photo,
          {
            marginTop: space.lg * u,
            marginHorizontal: space.lg * u,
            borderRadius: s.radius.photo * u,
            backgroundColor: colors.photoBackground,
          },
        ]}
      >
        {photoUrl && photo !== 'failed' ? (
          <Image
            source={{ uri: photoUrl }}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
            onLoad={() => setPhoto('ok')}
            onError={() => setPhoto('failed')}
          />
        ) : (
          <View style={[styles.silhouette, { width: `${s.silhouetteWidth * 100}%` }]}>
            <Icon name="fish-silhouette" width="100%" height="100%" color={colors.silhouette} />
          </View>
        )}
        {lines.rank ? (
          <View
            style={[
              styles.row,
              styles.rank,
              {
                top: space.md * u,
                left: space.md * u,
                height: rankHeight * u,
                gap: space.xs * u,
                paddingHorizontal: space.md * u,
                borderRadius: Math.min(s.radius.pill, rankHeight / 2) * u,
                backgroundColor: colors.rankBackground,
              },
            ]}
          >
            <Icon name="trophy" size={s.iconSize.rank * u} color={colors.rankText} />
            <Text allowFontScaling={false} style={font(text.rank, colors.rankText)}>
              {lines.rank}
            </Text>
          </View>
        ) : null}
      </View>

      <View style={{ padding: space.lg * u, gap: space.xs * u }}>
        <Text
          allowFontScaling={false}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.7}
          style={font(text.species, colors.text)}
        >
          {lines.species}
        </Text>
        <View style={[styles.baseline, { gap: space.sm * u }]}>
          <Text allowFontScaling={false} style={[font(text.size, colors.text), styles.tabular]}>
            {lines.size}
          </Text>
          {lines.weight ? (
            <Text allowFontScaling={false} style={[font(text.weight, colors.textMuted), styles.tabular]}>
              {lines.weight}
            </Text>
          ) : null}
        </View>
        {lines.angler ? meta('user', lines.angler) : null}
        {lines.location ? meta('map-pin', lines.location) : null}
      </View>

      <View
        style={[
          styles.row,
          styles.footer,
          {
            height: footerHeight * u,
            borderTopWidth: u,
            borderTopColor: colors.divider,
            paddingHorizontal: space.lg * u,
          },
        ]}
      >
        <View style={[styles.row, { gap: space.sm * u }]}>
          <Svg
            width={s.iconSize.mark * u}
            height={s.iconSize.mark * u}
            viewBox={`${vb.x} ${vb.y} ${vb.size} ${vb.size}`}
          >
            {BRAND_MARK.fish.map((p) => (
              <Path
                key={p.d}
                d={p.d}
                fill={colors.markFish}
                fillRule={p.evenOdd ? 'evenodd' : 'nonzero'}
                transform={`translate(${p.x} ${p.y}) scale(${p.scale})`}
              />
            ))}
            {BRAND_MARK.waves.map((p) => (
              <Path
                key={`${p.x}-${p.y}`}
                d={p.d}
                fill="none"
                stroke={colors.markWave}
                strokeWidth={BRAND_MARK.waveStroke}
                strokeLinecap="round"
                strokeLinejoin="round"
                transform={`translate(${p.x} ${p.y}) scale(${p.scale})`}
              />
            ))}
            <Circle {...BRAND_MARK.prize} fill={colors.markPrize} />
          </Svg>
          <Text allowFontScaling={false} style={font(text.brand, colors.text)}>
            {lines.brand}
          </Text>
        </View>
        <Text allowFontScaling={false} style={font(text.site, colors.accent)}>
          {lines.site}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  photo: { flex: 1, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  // Proporção da silhueta do design system (64 × 40).
  silhouette: { aspectRatio: 64 / 40 },
  row: { flexDirection: 'row', alignItems: 'center' },
  rank: { position: 'absolute' },
  baseline: { flexDirection: 'row', alignItems: 'baseline' },
  shrink: { flexShrink: 1 },
  tabular: { fontVariant: ['tabular-nums'] },
  footer: { justifyContent: 'space-between' },
});
