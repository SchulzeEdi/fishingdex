# CHG-010 — Editar e excluir a própria captura

- **Data:** 2026-12-08
- **Artefato afetado:** PRD (diário de capturas) + design system (nova tela "Sua captura") +
  modelo de dados (`catches`)
- **Tipo:** emenda in-place
- **Origem da mudança:** pedido do fundador — "preciso conseguir excluir captura, fotos de peixes
  caso eu faça um post sem querer, ou editar um post".

## O que muda
- **Tela "Sua captura"** (`/catch/<id>`): foto, espécie, tamanho, peso, isca, local, privado e
  quando foi registrada, com **Editar captura**, **Ver espécie** e **Excluir captura**. Abre pelo
  Perfil ("Minhas capturas") e pela seta da própria captura no Feed.
- **Excluir:** confirmação ("não dá para desfazer"); sai a captura (curtidas e denúncias juntas, no
  banco) e o arquivo da foto no Storage.
- **Editar:** o formulário do registro já preenchido. Muda espécie, tamanho, peso, isca, local,
  privado e a foto (trocar ou remover). **Não mudam** a data (é o carimbo do servidor) nem o
  pesqueiro marcado (só sai, se a captura virar privada). Sem cota do mês e sem momento de
  desbloqueio. Foto trocada: a nova sobe antes e a antiga é apagada depois de salvar.
- **Banco:** `grant update` só nas colunas do formulário + política "edita as próprias"; trigger
  `validate_catch_edit` repete o anti "mentira de pescador" (teto de tamanho/peso, espécie
  existente) e tira o pesqueiro de captura privada; trigger `sync_dex_after_catch_edit` desbloqueia a
  nova espécie e solta a capa da Coleção que deixou de valer (outra espécie ou sem foto).

## Por que
Post errado (foto errada, espécie trocada, captura repetida) precisa ter conserto sem suporte.
Editar sob as mesmas regras do registro mantém o ranking honesto.

## Impacto
- App: `entities/catch` (`updateCatch`, `deleteCatch`, `catchActions.update`), `features/register-catch`
  (`editCatch`, `deleteMyCatch`, `resolvePhotoEdit`, `decimalText`), views `catch-screen` e o modo
  edição do registro, rotas `catch/[id]` e `register?edit=<id>`; pt/es/en.
- Migration aditiva `20261208120000_catch_edit.sql` + teste `supabase/tests/05_catch_edit.sql`.
- Cota do Free: apagar uma captura do mês libera a vaga (o Free continua com no máximo 3 por mês
  guardadas + as do vídeo); aceito.
- Build novo do app.

## Aprovação
- Decidido por: Ederson (fundador) — 2026-12-08
