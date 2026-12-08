// No site não há push (sem service worker de notificação): tudo vira "indisponível".
export type PushResult = 'ok' | 'denied' | 'unavailable';

export function isPushEnabled(): boolean {
  return false;
}

export async function registerForPush(): Promise<PushResult> {
  return 'unavailable';
}

export async function unregisterPush(): Promise<void> {}

export function onNotificationOpen(_open: (url: string) => void): () => void {
  return () => undefined;
}
