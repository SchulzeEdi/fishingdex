# BUG-006: "Adicionar foto" parece botão mas não faz nada

- **Estado:** corrigido no código (`fix/feedback-primeiro-usuario`); entra no próximo build do app.
- **Severidade:** média (confunde no primeiro registro; havia dois botões abaixo que funcionavam)
- **Reportado em:** 2026-12-18 pelo primeiro usuário externo (print + áudio)
- **Origem (rastreavel):** SPRINT-006 — registro de captura (`views/register-catch-screen.tsx`)

## Descricao
No registro de captura, o quadro da foto tem o selo "Adicionar foto" com ícone de câmera, mas tocar
nele não fazia nada; só os botões "Tirar foto" e "Galeria", embaixo, funcionavam. O usuário: tocar no
meio da foto é o gesto que os outros apps ensinam; tirar os dois botões.

## Correcao
- **Branch:** fix/feedback-primeiro-usuario
- O quadro da foto virou botão: abre a escolha "Tirar foto / Galeria / Cancelar" (`chooseOption`,
  novo em `shared/device`, com testes). No site vai direto para escolher o arquivo.
- Saem os botões "Tirar foto" e "Galeria"; o selo mostra "Adicionar foto" ou "Trocar foto".
- **Teste que garante:** `shared/device/choose.test.ts` (5 casos: ordem dos botões, valor escolhido,
  cancelar, limite de duas opções, site). A tela em si sem teste de UI (DT-01).
