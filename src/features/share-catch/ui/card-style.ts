import { ICONS, fonts, palettes, radius, spacing, textStyles, type TextStyleToken } from '@/shared/ui';

import type { CardStyle, CardTextStyle } from '../lib/card-layout';

const light = palettes.light;
const dark = palettes.dark;

const type = (token: TextStyleToken): CardTextStyle => ({
  fontFamily: token.fontFamily,
  fontSize: token.fontSize,
  lineHeight: token.lineHeight,
  letterSpacing: token.letterSpacing,
});

/**
 * O card é peça de marca ("Águas Profundas"): igual nos temas claro e escuro, sobre o teal da marca.
 * Contraste sobre `primary` (#0e4d5c): branco 8,2:1; `text-muted` do escuro ≈ 4,3:1 e `accent`
 * ≈ 4,1:1, usados só em texto grande (o card sai 3× maior). O laranja aparece só no selo do
 * ranking (fundo highlight + texto highlight-foreground) e no disco do prêmio da marca.
 */
export const CARD_STYLE: CardStyle = {
  colors: {
    background: light.primary,
    text: light.primaryForeground,
    textMuted: dark.textMuted,
    accent: dark.accent,
    rankBackground: light.highlight,
    rankText: light.highlightForeground,
    photoBackground: dark.surfaceMuted,
    silhouette: dark.silhouette,
    divider: dark.border,
    // Mesmas cores do ícone do app (scripts/brand/render-assets.mjs): peixe areia, ondas accent.
    markFish: light.background,
    markWave: light.accent,
    markPrize: light.highlight,
  },
  space: { xs: spacing.xs, sm: spacing.sm, md: spacing.md, lg: spacing.lg },
  radius: { photo: radius.lg, pill: radius.full },
  text: {
    species: type(textStyles.title),
    size: type(textStyles.display),
    weight: type(textStyles.metric),
    meta: type(textStyles.label),
    rank: { ...type(textStyles.label), fontFamily: fonts.body600 },
    brand: type(textStyles.metric),
    site: { ...type(textStyles.label), fontFamily: fonts.body600 },
  },
  // Tamanhos de ícone do design system: 24 (ações), 18 (dentro de botão), 14 (dentro de chip).
  iconSize: { meta: 18, rank: 14, mark: 24 },
  iconStroke: 1.75,
  silhouetteWidth: 0.3,
  icons: {
    user: ICONS.user,
    pin: ICONS['map-pin'],
    trophy: ICONS.trophy,
    silhouette: ICONS['fish-silhouette'],
  },
};
