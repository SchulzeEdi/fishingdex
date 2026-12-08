# CHG-013 — Relatório de travamentos (Sentry)

- **Data:** 2026-12-10
- **Artefato afetado:** constitution (observabilidade) + Política de Privacidade
- **Tipo:** emenda in-place
- **Origem da mudança:** pedido do fundador — "faça tudo" (sem relatório, travamento no celular de
  alguém passa despercebido).

## O que muda
- `@sentry/react-native` (plugin Expo) captura travamentos e erros de JavaScript/nativos do app e do
  site, com o id da conta para agrupar — sem e-mail, IP ou dados pessoais (`sendDefaultPii: false`),
  sem rastreio de desempenho.
- Ligado só com `EXPO_PUBLIC_SENTRY_DSN` no build (fora do modo dev). Sem DSN, nada é enviado.
- Envio de mapas de código desligado (`SENTRY_DISABLE_AUTO_UPLOAD`) até a conta existir; com o
  token (`SENTRY_AUTH_TOKEN`, segredo do EAS) os erros chegam com o arquivo e a linha.

## Impacto
- `app-init/monitoring.ts` (`withMonitoring` no layout raiz), `shared/config` (`sentryDsn`), plugin no
  `app.json`, `eas.json`. Dependência nativa → build novo.
- Privacidade: dados técnicos de erro (aparelho, versão, pilha de chamadas) vão para o Sentry.

## Aprovação
- Decidido por: Ederson (fundador) — 2026-12-08 ("faça tudo")
