import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { getSupabase } from '@/shared/api';
import { env } from '@/shared/config';

let registeredToken: string | null = null;

// Com o app aberto, a notificação aparece no topo como com ele fechado.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export type PushResult = 'ok' | 'denied' | 'unavailable';

/** Push ligado neste build (Firebase configurado). Desligado = sem permissão e sem chave no Perfil. */
export function isPushEnabled(): boolean {
  return env.pushEnabled;
}

/**
 * Pede a permissão (Android 13+), pega o token do Expo Push e liga o aparelho à conta (CHG-014).
 * "unavailable" = emulador ou build sem Firebase configurado (o resto do app segue normal).
 */
export async function registerForPush(): Promise<PushResult> {
  if (!env.pushEnabled || !Device.isDevice) return 'unavailable';
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'fishingdex',
      importance: AndroidImportance.HIGH,
    });
  }
  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') ({ status } = await Notifications.requestPermissionsAsync());
  if (status !== 'granted') return 'denied';
  try {
    const projectId = (Constants.expoConfig?.extra?.eas as { projectId?: string } | undefined)
      ?.projectId;
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    const { error } = await getSupabase().rpc('register_push_token', {
      p_token: token,
      p_platform: Platform.OS === 'ios' ? 'ios' : 'android',
    });
    if (error) return 'unavailable';
    registeredToken = token;
    return 'ok';
  } catch {
    return 'unavailable';
  }
}

/** Ao sair da conta: o aparelho para de receber as notificações dela. */
export async function unregisterPush(): Promise<void> {
  if (!registeredToken) return;
  const token = registeredToken;
  registeredToken = null;
  await getSupabase().from('push_tokens').delete().eq('token', token);
}

/** Abre a tela da notificação tocada (com o app aberto, em segundo plano ou fechado). */
export function onNotificationOpen(open: (url: string) => void): () => void {
  const handle = (response: Notifications.NotificationResponse | null) => {
    const url = response?.notification.request.content.data?.url;
    if (typeof url === 'string' && url.startsWith('/')) open(url);
  };
  Notifications.getLastNotificationResponseAsync()
    .then(handle)
    .catch(() => undefined);
  const sub = Notifications.addNotificationResponseReceivedListener(handle);
  return () => sub.remove();
}
