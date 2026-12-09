import { useRouter } from 'expo-router';
import type { StyleProp, ViewStyle } from 'react-native';
import { View } from 'react-native';

import { useI18n } from '@/shared/i18n';
import { Button } from '@/shared/ui';

/** Entrada "Minhas estatísticas" (Perfil). Free também entra: lá vê a prévia e o convite ao Pro. */
export function CatchStatsEntry({ style }: { style?: StyleProp<ViewStyle> }) {
  const router = useRouter();
  const { t } = useI18n();
  return (
    <View style={style}>
      <Button
        label={t('stats.entry')}
        variant="secondary"
        icon="trophy"
        block
        onPress={() => router.push('/stats')}
      />
    </View>
  );
}
