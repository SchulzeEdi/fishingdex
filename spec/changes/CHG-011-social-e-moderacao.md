# CHG-011 — Perfil público, seguir, bloquear e moderação de capturas

- **Data:** 2026-12-09
- **Artefato afetado:** PRD (social, D-10 "seguir") + design system (perfil público, aba do Feed,
  moderação) + modelo de dados (`users`, `user_blocks`, RPCs do feed/ranking)
- **Tipo:** emenda in-place (fecha DT-10)
- **Origem da mudança:** pedido do fundador — "faça tudo" (moderação de capturas, seguir
  pescadores) depois da revisão do que faltava para o app ficar 100%.

## O que muda
- **Perfil público** (`/u/<id>`): nome, país, selo Pro, capturas, espécies, recorde, seguidores e
  seguindo, botão **Seguir** e **Bloquear**, e as capturas públicas do pescador. Abre tocando no
  autor no Feed, numa linha do Ranking ou em Perfil › "Meu perfil público". Só aparece quem é Pro,
  não está banido e não bloqueou você (o seu sempre aparece).
- **Feed**: **Comunidade | Seguindo** (Seguindo = quem você segue + as suas).
- **Bloquear** (qualquer usuário, política de UGC): os dois deixam de ver as capturas um do outro
  no feed, no ranking e no perfil; bloquear também deixa de seguir.
- **Moderação de capturas** (admin, Perfil › "Moderar capturas"): fila das capturas denunciadas
  (mais denúncias primeiro, com os motivos) com **Apagar captura** (e a foto), **Liberar** (denúncia
  sem fundamento: volta ao feed/ranking) e **Banir autor** / readmitir.
- **Banido**: some do feed, do ranking e do perfil público para todos e não registra mais capturas
  (mensagem "conta suspensa").
- **Banco**: `users.banned_at`, `user_blocks` (RLS do dono), `is_hidden_author()`, `get_feed` com
  `p_following`/`p_author`, ranking e ranking do pesqueiro sem ocultos, `get_public_profile`,
  RPCs `admin_*` de moderação e política do Storage para o admin apagar fotos de captura.

## Por que
A Play exige agir contra conteúdo abusivo de usuários (denunciar, remover, bloquear); antes só havia
o ocultamento automático com 3 denúncias. Seguir dá motivo para voltar ao app (o feed de quem
interessa) e o perfil público dá vitrine ao pescador.

## Impacto
- App: `entities/user` (`fetchPublicProfile`, `setFollowing`, `setBlocked`), `entities/catch`
  (`fetchFeed` com filtros, autor tocável no card), `features/catch-moderation`, ranking tocável,
  views `user-screen` e `admin-catches-screen`; pt/es/en.
- Migration aditiva `20261209120000_social_moderation.sql` + `supabase/tests/06_social_moderation.sql`.
- Termos/Privacidade: bloqueio e seguidores entram na revisão legal junto com os próximos recursos.
- Build novo do app.

## Aprovação
- Decidido por: Ederson (fundador) — 2026-12-08 ("faça tudo")
