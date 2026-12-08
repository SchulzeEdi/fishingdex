import { getSupabase, toAppError } from '@/shared/api';

/** Liga/desliga todas as notificações da conta (o banco não enfileira se estiver desligado). */
export async function setNotificationsEnabled(userId: string, enabled: boolean): Promise<void> {
  const { error } = await getSupabase().from('users').update({ notify: enabled }).eq('id', userId);
  if (error) throw toAppError(error);
}

/** Idioma das notificações = idioma do app. */
export async function syncNotificationLocale(
  userId: string,
  locale: 'pt' | 'es' | 'en',
): Promise<void> {
  await getSupabase().from('users').update({ locale }).eq('id', userId);
}
