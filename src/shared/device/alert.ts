import { Alert, Platform } from 'react-native';

/**
 * Aviso com um botão OK: Alert no app; alert() do navegador no site — o Alert do react-native-web
 * não abre nada, e o erro sumia sem o usuário saber (BUG-001). Para sim/não, use confirmAction.
 */
export function showAlert(title: string, message?: string): void {
  if (Platform.OS === 'web') {
    const show = (globalThis as { alert?: (text: string) => void }).alert;
    show?.(message ? `${title}\n\n${message}` : title);
    return;
  }
  Alert.alert(title, message);
}
