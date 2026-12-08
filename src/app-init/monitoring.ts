import * as Sentry from '@sentry/react-native';
import type { ComponentType } from 'react';

import { sessionStore } from '@/entities/user';
import { env } from '@/shared/config';

// Relatório de travamentos (CHG-013): só com o DSN no build e fora do modo dev. Sem dados
// pessoais: nada de e-mail, IP ou corpo de requisição — só o id da conta para agrupar.
const enabled = env.sentryDsn.length > 0 && !__DEV__;

if (enabled) {
  Sentry.init({
    dsn: env.sentryDsn,
    sendDefaultPii: false,
    tracesSampleRate: 0,
    environment: 'production',
  });
  sessionStore.subscribe(() => {
    const { status, profile } = sessionStore.getState();
    Sentry.setUser(status === 'signedIn' && profile ? { id: profile.id } : null);
  });
}

/** Envolve o layout raiz para capturar erros de renderização (sem DSN, devolve o próprio). */
export function withMonitoring(
  Root: ComponentType<Record<string, unknown>>,
): ComponentType<Record<string, unknown>> {
  return enabled ? Sentry.wrap(Root) : Root;
}
