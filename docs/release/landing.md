# Landing page (fishingdex.app)

Página de marketing para quem chega por placa, QR code, post ou anúncio. Estática, rápida,
trilíngue (pt por padrão; `?lang=es` / `?lang=en` ou o idioma do navegador).

## Onde mora e como sobe

| Peça             | Arquivo                                                                                                                           |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Página           | `public/landing.html` (textos pt no HTML; es/en no dicionário do `<script>`)                                                      |
| Imagens          | `public/landing/` (capturas em WebP + `og.png` para prévia em WhatsApp/redes)                                                     |
| Raiz do site     | `scripts/web/promote-landing.mjs` roda depois do `expo export`: `dist/index.html` vira a landing e o app web vira `dist/app.html` |
| Rotas do app web | `vercel.json` reescreve tudo que não é arquivo para `/app.html` (`/auth`, `/fisheries/<id>`, `/ranking`...)                       |

Resultado: `fishingdex.app/` = landing; `fishingdex.app/auth` = app web (deslogado cai no
cadastro, logado vai para o Feed); `/parceiros.html`, `/privacy.html`, `/terms.html` continuam iguais.

## Links para divulgar (com UTM)

Os parâmetros `utm_*` do link da landing são repassados ao botão da Google Play como `referrer`,
e as instalações aparecem por origem/campanha nos relatórios de aquisição do Play Console.

| Onde                   | Link                                                                               |
| ---------------------- | ---------------------------------------------------------------------------------- |
| Placa/QR num pesqueiro | `https://fishingdex.app/?utm_source=<pesqueiro>&utm_medium=qr&utm_campaign=placas` |
| Bio do Instagram       | `https://fishingdex.app/?utm_source=instagram&utm_medium=bio`                      |
| Grupo de WhatsApp      | `https://fishingdex.app/?utm_source=whatsapp&utm_medium=grupo`                     |
| Loja de pesca (balcão) | `https://fishingdex.app/?utm_source=<loja>&utm_medium=qr&utm_campaign=lojas`       |
| Público da Argentina   | acrescente `&lang=es`                                                              |

Regras: `<pesqueiro>`/`<loja>` em minúsculas, sem espaço nem acento (ex.: `pesque-pague-do-ze`).
Sem UTM, o botão manda `utm_source=site&utm_medium=landing`. Teste o QR no celular antes de imprimir.

## Cuidados

- O botão da Google Play só abre a ficha para o público depois que a versão de produção for aprovada.
- Planos citados seguem o PRD-V1-02 (CHG-017) e `spec/monetization.md` — mudou lá, mude aqui:
  Free registra sem limite, com anúncios, e aparece no feed e nos rankings (D-15, D-16); Pro = sem
  anúncios + estatísticas + mapa dos meus pontos + selo (D-19), R$ 19,90/mês ou R$ 149/ano;
  US$ 6,99 / 49,99 (D-23). A lista do Pro na landing usa os mesmos textos da tela `/pro`
  (`paywall.perk*` em `src/shared/i18n/messages.ts`); o teste `scripts/release/release-texts.test.ts`
  confere os 3 idiomas, os preços e que IA por foto, comentários e notificações não aparecem.
- Nada de "avalie com 5 estrelas" ou prêmio por avaliação na página (política da Play).
