# Notificações push (CHG-014) e relatório de travamentos (CHG-013): configuração

## Push no Android (Firebase Cloud Messaging)

> **Estado (2026-12-08): desligado por decisão do dono.** Sem Firebase o app não pede a permissão
> de notificação nem mostra a chave "Notificações" no Perfil (`EXPO_PUBLIC_PUSH_ENABLED` ausente).
> O banco continua gravando as notificações, mas sem aparelho registrado nada é enviado. Para ligar:
> passos abaixo + `"EXPO_PUBLIC_PUSH_ENABLED": "true"` no `eas.json` (production) + build novo.

1. console.firebase.google.com › **Adicionar projeto** › escolher o projeto do Google Cloud
   existente `fishingdex-516319` (não cria outro) › Analytics desligado.
2. **Adicionar app Android**: pacote `com.schulzeedi.fishingdex` › baixar `google-services.json` e
   salvar na raiz do repositório (é configuração pública do app).
3. `app.json` › `expo.android.googleServicesFile: "./google-services.json"`.
4. Firebase › Configurações do projeto › **Contas de serviço** › gerar chave privada (JSON) —
   guardar FORA do repositório (`C:/Users/edibo/.secrets/fishingdex/`).
5. `npx eas-cli credentials` › Android › production › **Google Service Account › Push
   Notifications (FCM V1)** › enviar o JSON do passo 4.
6. `"EXPO_PUBLIC_PUSH_ENABLED": "true"` no `eas.json` (production) e build novo. No Perfil,
   "Notificações" ligado; curtir uma captura de outra conta deve avisar.

O servidor já está pronto: o banco envia para o Expo Push com o `pg_net` (conferir em Supabase ›
Database › Extensions que `pg_net` está ligado).

## Sentry

1. sentry.io › conta grátis › organização `fishingdex` › projeto **React Native** `fishingdex-app`.
2. Copiar o **DSN** (público) para `EXPO_PUBLIC_SENTRY_DSN` em `eas.json` (production) e nas
   variáveis da Vercel (site).
3. Opcional (erros com arquivo e linha): Settings › Auth Tokens › criar token de organização →
   `eas env:create --name SENTRY_AUTH_TOKEN --visibility secret` e tirar
   `SENTRY_DISABLE_AUTO_UPLOAD` do `eas.json`.
