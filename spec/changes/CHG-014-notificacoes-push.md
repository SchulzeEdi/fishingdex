# CHG-014 — Notificações push

- **Data:** 2026-12-10
- **Artefato afetado:** PRD (engajamento) + design system (Perfil › Notificações) + modelo de dados
  + Política de Privacidade
- **Tipo:** emenda in-place
- **Origem da mudança:** pedido do fundador — "faça tudo, até o de crescer depois".

## O que muda
- **Quando avisa** (texto no idioma do app de quem recebe):
  - alguém **curtiu** sua captura (abre a captura);
  - alguém começou a **seguir** você (abre o perfil);
  - alguém **passou você no topo do ranking do mês** da espécie no seu país (abre o Ranking) — só
    captura pública com foto de Pro;
  - seu **pesqueiro foi aprovado** (abre a ficha).
- Regras: nunca para si mesmo, respeita o liga/desliga, banido e bloqueio; no máximo uma por
  (tipo, referência) a cada 10 minutos.
- **App:** pede a permissão ao entrar (Android 13+), liga o aparelho à conta, **Perfil ›
  Notificações** liga/desliga, sair da conta desliga o aparelho, tocar abre a tela. No site não há
  push.
- **Banco:** `users.locale`, `users.notify`, `push_tokens` (RLS do dono + `register_push_token`, que
  passa o aparelho para a conta que entrou nele), `notifications` (caixa de saída, só leitura do
  dono) e triggers em curtidas, seguidores, capturas e pesqueiros. O envio sai do próprio banco para
  o Expo Push via `pg_net` (sem servidor extra).

## Impacto
- App: `features/push-notifications` (`push.ts` / `push.web.ts`, preferências), `app-init`
  (registro no login, idioma, abrir a tela tocada), Perfil; pt/es/en. `expo-notifications` e
  `expo-device` → build novo.
- Migration aditiva `20261210120000_push_notifications.sql` + `supabase/tests/07_push_notifications.sql`.
- Configuração externa: Firebase (FCM) do Android — `google-services.json` no app e a chave da conta
  de serviço do FCM nas credenciais do EAS (`docs/release/push-e-travamentos.md`). Sem isso, o
  aparelho não recebe token e nada quebra.
- Privacidade: token do aparelho e preferência de notificação.

## Aprovação
- Decidido por: Ederson (fundador) — 2026-12-08 ("faça tudo")
