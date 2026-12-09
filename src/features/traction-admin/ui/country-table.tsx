import { StyleSheet, View } from 'react-native';

import { formatNumber, useI18n, type Messages } from '@/shared/i18n';
import { AppText, radius, spacing, useTheme } from '@/shared/ui';

import type { CountryRow } from '../model/goals';
import type { TractionCountry } from '../model/traction';

type Cell = (row: CountryRow) => number | null;

const ROWS: { label: keyof Messages; cell: Cell; percent?: boolean }[] = [
  { label: 'traction.row.accounts', cell: (r) => r.accounts },
  { label: 'traction.row.twoPlus', cell: (r) => r.withTwoPlusCatches },
  { label: 'traction.row.catches', cell: (r) => r.catches },
  { label: 'traction.row.atFishery', cell: (r) => r.atFisheryPct, percent: true },
  { label: 'traction.row.shares', cell: (r) => r.shares },
  { label: 'traction.row.fisheries', cell: (r) => r.fisheriesApproved },
  { label: 'traction.row.partners', cell: (r) => r.partnersActive },
  { label: 'traction.row.pro', cell: (r) => r.pro },
];

/**
 * Recorte por país (BR, AR, US e sem país) em uma tabela: os países lado a lado para decidir
 * onde concentrar o esforço (PRD-V1-02 R-3).
 */
export function CountryTable({ rows }: { rows: readonly CountryRow[] }) {
  const { colors } = useTheme();
  const { t, locale } = useI18n();
  const countryName = (c: TractionCountry) => (c ? c : t('traction.noCountry'));
  const show = (n: number | null, percent?: boolean) =>
    n === null ? '—' : percent ? `${formatNumber(locale, n)}%` : String(n);

  return (
    <View style={[styles.table, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View
        style={[styles.row, { borderBottomColor: colors.border }]}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <View style={styles.label} />
        {rows.map((r) => (
          <AppText
            key={r.country ?? 'none'}
            variant="overline"
            tone="textMuted"
            align="right"
            style={styles.cell}
          >
            {countryName(r.country)}
          </AppText>
        ))}
      </View>
      {ROWS.map((def, i) => {
        const label = t(def.label);
        const cells = rows.map((r) => ({
          key: r.country ?? 'none',
          name: countryName(r.country),
          text: show(def.cell(r), def.percent),
        }));
        const a11y = `${label}: ${cells.map((c) => `${c.name} ${c.text}`).join(', ')}`;
        return (
          <View
            key={def.label}
            accessible
            accessibilityLabel={a11y}
            style={[styles.row, i < ROWS.length - 1 && { borderBottomColor: colors.border }]}
          >
            <AppText variant="label" style={styles.label}>
              {label}
            </AppText>
            {cells.map((c) => (
              <AppText key={c.key} variant="label" tabular align="right" style={styles.cell}>
                {c.text}
              </AppText>
            ))}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  table: { borderRadius: radius.lg, borderWidth: 1, paddingHorizontal: spacing.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'transparent',
  },
  label: { flex: 1.6, minWidth: 0 },
  cell: { flex: 1, minWidth: 0 },
});
