# Versão iPhone (CHG-016): passo a passo

1. **Apple Developer Program** (developer.apple.com/programs) como **organização**, com o D-U-N-S
   572989610 do MEI. US$ 99/ano. A aprovação da Apple leva alguns dias.
2. **App Store Connect** › Novo app: nome "fishingdex: diário de pesca", bundle
   `com.schulzeedi.fishingdex`, idioma principal Português (Brasil).
3. **Assinaturas** (App Store Connect › Assinaturas): grupo "Pro" com mensal (R$ 19,90) e anual
   (R$ 149), mesmos IDs da Play se possível (`fishingdex_pro_monthly` / `fishingdex_pro_yearly`).
4. **RevenueCat** › Add app › App Store: chave "In-App Purchase Key" da Apple, produtos ligados ao
   entitlement `pro` e à offering `default`. Copiar a chave pública `appl_...` →
   `EXPO_PUBLIC_REVENUECAT_IOS_KEY` no `eas.json`.
5. **AdMob** › Adicionar app iOS → App ID → `ADMOB_IOS_APP_ID` no `eas.json`; criar os 3 blocos
   (nativo, banner, premiado) e mandar os IDs do iOS (o app hoje usa os IDs do Android — separar
   por plataforma quando os blocos existirem).
6. **Entrar com Apple no Supabase**: Apple Developer › Identifiers › Services ID + chave "Sign in with
   Apple"; Supabase › Authentication › Providers › Apple: Client IDs = `com.schulzeedi.fishingdex`.
7. **Google no iPhone**: Google Cloud › credencial OAuth **iOS** (bundle acima) → no `app.json`,
   plugin `@react-native-google-signin/google-signin` com `iosUrlScheme` = o "iOS URL scheme" do
   cliente; incluir o ID do cliente iOS nos "Authorized Client IDs" do provedor Google no Supabase.
8. **Push no iPhone**: o EAS cria a chave do APNs na primeira build (`eas credentials`).
9. `npx eas-cli build -p ios --profile production` → `npx eas-cli submit -p ios` → TestFlight →
   revisão. Ficha da loja: capturas de iPhone 6,7" e 6,5", privacidade (mesmos dados do Android).
