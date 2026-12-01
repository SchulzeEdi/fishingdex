# Anúncios — Google AdMob (modelo híbrido)

O app já mostra anúncios **de teste** do Google (nunca pagam nem cobram). Para ganhar dinheiro de
verdade, falta criar a conta do AdMob e colocar os IDs reais no build.

## Estado

| Item | Valor | Onde |
|---|---|---|
| Conta AdMob | criada | — |
| ID do app | `ca-app-pub-3513684454002325~4538027606` | `eas.json` (`ADMOB_ANDROID_APP_ID`) |
| ID do editor | `pub-3513684454002325` | `public/app-ads.txt` |
| Bloco nativo | `ca-app-pub-3513684454002325/1032850682` | `eas.json` › `production` |
| Bloco banner | `ca-app-pub-3513684454002325/6055957551` | `eas.json` › `production` |
| Bloco premiado | `ca-app-pub-3513684454002325/3990186515` | `eas.json` › `production` |

Os blocos reais ficam **só no perfil `production`** (AAB da Play). O APK `preview` continua com os
blocos de teste do Google, para que testes internos nunca gerem tráfego inválido na conta.
Os blocos foram criados **sem** "Lances de parceiros" (isso é só para mediação de terceiros).

## O modelo

| | Free | Pro (R$ 19,90) |
|---|---|---|
| Feed e Ranking | ✅ com anúncios | ✅ sem anúncios |
| Capturas por mês | 3 + até 3 extras assistindo vídeo | ilimitadas |
| Aparece no feed/ranking dos outros | não | sim |

Onde ficam os anúncios (só para Free):
- **Feed:** card nativo "Patrocinado" depois da 3ª captura e a cada 6.
- **Ranking:** card nativo depois do 5º colocado e a cada 10.
- **Dex e Perfil:** banner adaptativo dentro do conteúdo (longe da tab bar e do botão +, como
  exige a política do AdMob).
- **Vídeo recompensado:** "Assistir vídeo e ganhar +1 captura", no Perfil e quando a cota acaba.
  O servidor confere: no máximo 3 por mês e um a cada 30 s.
- Todo anúncio nativo tem "Remover anúncios" → tela do Pro.

## Passo a passo (uma vez)

1. **Conta**: https://admob.google.com com sua conta Google. Cadastre os dados de pagamento
   (é por onde o Google te paga).
2. **App**: Apps › Adicionar app › Android › "está publicado na Play?" — se ainda não estiver,
   cadastre sem loja e vincule depois.
3. **Blocos de anúncio** (Apps › fishingdex › Blocos de anúncios):
   - **Nativo avançado** → `EXPO_PUBLIC_ADMOB_NATIVE_ID`
   - **Banner** → `EXPO_PUBLIC_ADMOB_BANNER_ID`
   - **Premiado (rewarded)** → `EXPO_PUBLIC_ADMOB_REWARDED_ID`
4. **IDs no build** — me mande os IDs (não são segredos) ou coloque no `eas.json`, perfis
   `preview` e `production`, em `env`:
   ```json
   "ADMOB_ANDROID_APP_ID": "ca-app-pub-XXXXXXXX~YYYYYYYY",
   "EXPO_PUBLIC_ADMOB_NATIVE_ID": "ca-app-pub-XXXXXXXX/1111111111",
   "EXPO_PUBLIC_ADMOB_BANNER_ID": "ca-app-pub-XXXXXXXX/2222222222",
   "EXPO_PUBLIC_ADMOB_REWARDED_ID": "ca-app-pub-XXXXXXXX/3333333333"
   ```
   Sem eles, o app usa os blocos de teste do Google.
5. **app-ads.txt** (o AdMob exige para pagar): com seu ID de editor (`pub-...`, em Configurações
   › Informações da conta), eu crio `public/app-ads.txt` com a linha
   `google.com, pub-XXXXXXXXXXXXXXXX, DIRECT, f08c47fec0942fa0` — ele vai para o site na Vercel.
   No Play Console, o **site do desenvolvedor** da ficha precisa ser esse domínio:
   **`https://fishingdex.app`** (no ar: `https://fishingdex.app/app-ads.txt`).
6. **Mensagens de consentimento** (AdMob › Privacidade e mensagens): crie e publique a mensagem
   **GDPR** (Europa/Reino Unido) e a de **Regulamentações estaduais dos EUA**. O app abre o
   formulário do Google quando for exigido e, onde a lei pede, mostra no Perfil (Free) o botão
   **"Privacidade dos anúncios"** para a pessoa rever a escolha.
7. **Play Console**: em Conteúdo do app, marque **"Contém anúncios"** e atualize a **Segurança
   dos dados** (respostas em `store-listing.md`).

## Testar
- Emulador: anúncios de teste aparecem automaticamente.
- Celular físico com IDs reais: **não clique nos seus próprios anúncios** (o AdMob pode suspender a
  conta). Cadastre o aparelho como dispositivo de teste em AdMob › Configurações › Dispositivos de
  teste.

## Quanto rende
Varia muito por país e engajamento. O Brasil paga menos por anúncio que os EUA; nativo e vídeo
recompensado rendem bem mais que banner. Anúncio só compensa com muita gente usando — por isso o
Pro continua sendo a principal receita, e "sem anúncios" virou mais um motivo para assinar.
