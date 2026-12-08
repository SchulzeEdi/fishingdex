# CHG-016 — Preparo da versão iPhone (App Store)

- **Data:** 2026-12-11
- **Artefato afetado:** CHG-001 (stack/lojas) + ADR-0004 (pagamentos) + PRD (D-5, login)
- **Tipo:** emenda in-place
- **Origem da mudança:** pedido do fundador — "faça tudo, até o de crescer depois".

## O que muda
- `app.json` › iOS: bundle `com.schulzeedi.fishingdex`, sem iPad, "Entrar com Apple" ligado,
  criptografia isenta, texto do pedido de rastreamento (AdMob/ATT).
- **Entrar com Apple** (exigência da App Store quando há login com Google): `expo-apple-authentication`
  → identity token → `signInWithIdToken` no Supabase; o nome da 1ª vez vai para o perfil. Só
  aparece no iPhone.
- **Cobrança no iPhone**: RevenueCat com a chave da App Store (`EXPO_PUBLIC_REVENUECAT_IOS_KEY`);
  "Gerenciar assinatura" abre as assinaturas da Apple.
- **AdMob**: App ID do iOS pelo ambiente (`ADMOB_IOS_APP_ID`); sem ele, o de teste do Google.
- Nada muda no Android.

## Falta (do lado do dono; passo a passo em `docs/release/ios.md`)
Conta Apple Developer (US$ 99/ano, organização com o D-U-N-S), app no App Store Connect, assinaturas
Pro lá, app iOS no RevenueCat e no AdMob, provedor Apple no Supabase, cliente OAuth iOS do Google,
build `eas build -p ios` e envio para revisão.

## Aprovação
- Decidido por: Ederson (fundador) — 2026-12-08 ("faça tudo")
