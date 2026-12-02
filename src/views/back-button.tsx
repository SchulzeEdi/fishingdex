import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Icon, size, spacing, useTheme } from '@/shared/ui';

/** "‹ Voltar" no topo das telas empilhadas (fora das abas). */
export function BackButton({ onPress, label }: { onPress: () => void; label: string }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      style={({ pressed }) => [styles.back, pressed && { opacity: 0.6 }]}
    >
      <View style={styles.flip}>
        <Icon name="chevron-right" size={24} color={colors.text} />
      </View>
      <AppText variant="label">{label}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: size.touchMin,
    alignSelf: 'flex-start',
    marginBottom: spacing.sm,
  },
  flip: { transform: [{ rotate: '180deg' }] },
});
