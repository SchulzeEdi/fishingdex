import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Flag, Icon, Photo, radius, spacing, textStyles, useTheme } from '@/shared/ui';

interface RankingLeaderProps {
  /** "Maior do mês" / "Maior do ano" / "Recorde do pesqueiro". */
  label: string;
  /** Nome exibido (pode ser "Você"). */
  name: string;
  /** Nome para o leitor de tela (padrão: name), ex.: com o selo ("Paulo, assinante Pro"). */
  accessibilityName?: string;
  country?: string | null;
  /** Selo ao lado do nome (ex.: PlanBadge do Pro, montado pela tela). */
  badge?: ReactNode;
  speciesName: string;
  sizeLabel: string;
  photoUri?: string | null;
  /** Toque abre o perfil do pescador. */
  onPress?: () => void;
}

/**
 * 1º colocado em destaque no topo do ranking do pesqueiro (RF-3). Faixa em highlight com texto
 * highlight-foreground (laranja só como fundo) e tamanho em highlight-ink, como no pódio.
 */
export function RankingLeader({
  label,
  name,
  accessibilityName,
  country,
  badge,
  speciesName,
  sizeLabel,
  photoUri,
  onPress,
}: RankingLeaderProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessible
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${label}: ${accessibilityName ?? name}, ${speciesName}, ${sizeLabel}`}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.highlight },
        pressed && styles.pressed,
      ]}
    >
      <View style={[styles.ribbon, { backgroundColor: colors.highlight }]}>
        <Icon name="trophy" size={14} color={colors.highlightForeground} />
        <AppText variant="overline" style={{ color: colors.highlightForeground }}>
          {label}
        </AppText>
      </View>
      <View style={styles.body}>
        <Photo
          uri={photoUri}
          aspectRatio={1}
          rounded={radius.md}
          placeholderWidth="50%"
          accessibilityLabel={speciesName}
          style={styles.thumb}
        />
        <View style={styles.who}>
          <View style={styles.nameRow}>
            <AppText style={styles.name} numberOfLines={1}>
              {name}
            </AppText>
            {country ? <Flag code={country} /> : null}
            {badge}
          </View>
          <AppText variant="caption" tone="textMuted" numberOfLines={1}>
            {speciesName}
          </AppText>
        </View>
        <AppText tabular style={[styles.size, { color: colors.highlightInk }]}>
          {sizeLabel}
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: radius.lg, overflow: 'hidden' },
  pressed: { opacity: 0.85 },
  ribbon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  body: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  thumb: { width: spacing['4xl'], height: spacing['4xl'] },
  who: { flex: 1, minWidth: 0, gap: spacing.xxs },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  name: { ...textStyles.bodyStrong, flexShrink: 1 },
  // Número do ranking em Sora 700 no tamanho de heading (um degrau acima da linha comum).
  size: {
    fontFamily: textStyles.metric.fontFamily,
    fontSize: textStyles.heading.fontSize,
    lineHeight: textStyles.heading.lineHeight,
  },
});
