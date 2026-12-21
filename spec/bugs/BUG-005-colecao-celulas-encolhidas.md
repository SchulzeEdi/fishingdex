# BUG-005: Coleção (Dex) vira faixas vazias no celular do primeiro usuário

- **Estado:** corrigido no código (`fix/feedback-primeiro-usuario`); entra no próximo build do app.
- **Severidade:** alta (a Coleção é o coração do app)
- **Reportado em:** 2026-12-18 pelo primeiro usuário externo (print enviado por WhatsApp), app 1.1.0
- **Origem (rastreavel):** SPRINT-006 / CHG-009 — grade da Coleção (`views/dex-screen.tsx`)

## Descricao
Na aba Coleção, cada linha da grade mostrava 3 faixas tracejadas finíssimas, sem foto nem nome: as
células perderam a largura e ficaram altas (o texto quebrava letra por letra). Acima da grade aparecia
um banner do AdMob. Celular Android real, tema escuro.

## Passos para reproduzir
Não reproduzido no emulador (Pixel 7, Android 16): tema escuro, conta Free com banner, fonte 1.3 e
densidade maior renderizaram normal. O print ampliado confirma 3 células por linha com largura ~0.

## Causa raiz (provável)
As células usavam `flex: 1` + `maxWidth` em porcentagem dentro da linha da `FlatList`. Se a linha não
recebe largura definida naquele aparelho, as células ficam com a largura mínima (só o padding e a
borda). Junto: o banner adaptativo não tinha `maxHeight`, então podia ter a altura da tela (no
emulador um vídeo ocupou meia Coleção).

## Correcao
- **Branch:** fix/feedback-primeiro-usuario
- `dex-screen.tsx`: largura explícita por célula, calculada pela largura medida da lista (`onLayout`;
  até a primeira medição, a da tela) — não depende mais de flex nem de porcentagem.
- `AdBanner`: `maxHeight` de 150.
- **Teste que garante:** não há teste de UI das telas RN (DT-01). Conferir no APK do próximo build
  (Coleção com banner, tema claro e escuro) e pedir ao primeiro usuário para confirmar no celular dele.
