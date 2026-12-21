import { Alert, Platform } from 'react-native';

interface ChooseOptions<T> {
  title: string;
  /** Até duas opções (o Android mostra no máximo três botões, contando o de cancelar). */
  options: { value: T; label: string }[];
  cancelLabel: string;
  /** No site não há diálogo de escolha nativo: segue direto com este valor. */
  webDefault: T;
}

/** Escolha entre opções: Alert no app; no site devolve `webDefault` (o Alert do RN web não abre). */
export function chooseOption<T>({
  title,
  options,
  cancelLabel,
  webDefault,
}: ChooseOptions<T>): Promise<T | null> {
  if (Platform.OS === 'web') return Promise.resolve(webDefault);
  return new Promise((resolve) => {
    Alert.alert(
      title,
      undefined,
      // Cancelar primeiro: no Android o último botão é o principal (à direita).
      [
        { text: cancelLabel, style: 'cancel' as const, onPress: () => resolve(null) },
        ...options.slice(0, 2).map((o) => ({ text: o.label, onPress: () => resolve(o.value) })),
      ],
      { cancelable: true, onDismiss: () => resolve(null) },
    );
  });
}
