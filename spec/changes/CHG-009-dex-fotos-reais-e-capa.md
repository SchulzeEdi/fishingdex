# CHG-009 — Coleção com fotos reais e capa à escolha

- **Data:** 2026-12-07
- **Artefato afetado:** design system (Coleção/Dex, ficha da espécie, momento de desbloqueio) +
  modelo de dados (`dex_unlocks`) + ADR-0010 (novo)
- **Tipo:** emenda in-place
- **Origem da mudança:** pedido do fundador — "hoje na dex tá com ?, quero que fique o nome do peixe
  e a foto do peixe na vida real, mas em cinza quando não desbloqueou e colorido quando desbloqueou,
  e o usuário escolhe se quer deixar a foto padrão do peixe ou de capa a foto que ele tirou".

## O que muda
- **Coleção:** cada célula mostra **nome** e **foto real** da espécie. Bloqueada: foto em cinza,
  borda tracejada e cadeado (sai o "???" e a silhueta). Desbloqueada: a **capa** — por padrão a
  foto da espécie colorida; o pescador pode trocar por uma captura sua.
- **Ficha da espécie:** nome, nome científico e raridade sempre visíveis; foto cinza/colorida com
  o crédito ("Foto: autor · licença · fonte", toque abre a origem). Desbloqueada ganha **"Capa na
  coleção"**: "Foto da espécie" ou qualquer captura própria com foto; troca na hora e desfaz se o
  servidor recusar.
- **Desbloqueio:** a foto cinza da espécie ganha cor (antes: silhueta → foto da captura).
- **Banco:** `dex_unlocks.cover_catch_id` (null = foto da espécie; captura apagada volta para a
  foto da espécie) e a RPC `set_dex_cover(species, catch)` — só captura própria, da mesma espécie,
  com foto, e espécie desbloqueada. O app segue sem UPDATE direto em `dex_unlocks`.
- **Fotos:** ADR-0010 (licença livre, crédito, servidas pelo site, cinza pré-gerado).

## Por que
A foto real torna a coleção desejável ("quero colorir essa") e a escolha de capa deixa o álbum com
a cara do pescador, sem perder a vitrine padrão para quem prefere.

## Impacto
- App: `entities/catch` (capas no store, `fetchDexCovers`/`saveDexCover`, `coverPhotoUrl`),
  `entities/fish-species` (`speciesPhotoUrl`/`speciesPhotoCredit`), `features/dex-collection`
  (`DexCell` com foto cinza, `CoverPicker`), ficha da espécie e momento de desbloqueio; pt/es/en.
- Migration aditiva `20261207120000_dex_cover.sql` + teste `supabase/tests/04_dex_cover.sql`
  (o CI passa a rodar todos os testes SQL, não só o 01).
- Site: `public/species-photos/` + `creditos-fotos.html`. Build novo do app (versão 1.1.0).
- Privacidade: nenhuma mudança (as fotos vêm do próprio domínio).

## Aprovação
- Decidido por: Ederson (fundador) — 2026-12-07
