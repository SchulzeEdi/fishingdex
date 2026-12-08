# CHG-012 — "Esqueci minha senha" e login com Google

- **Data:** 2026-12-09
- **Artefato afetado:** PRD (conta, D-5) + design system (tela de login, nova tela de redefinir
  senha) + ADR-0003 (Supabase Auth)
- **Tipo:** emenda in-place (fecha DT-11 para o Google; DT-09 depende do SMTP próprio)
- **Origem da mudança:** pedido do fundador — "faça tudo, inclusive login com o Google".

## O que muda
- **Esqueci minha senha** (`/reset-password`, link na tela de entrar): e-mail → o Supabase manda um
  **código de 6 dígitos** (modelo "Reset Password" com `{{ .Token }}`) → código + senha nova →
  já entra na conta. Sem link mágico (funciona igual no Android e no site) e sem revelar se o
  e-mail existe. Erros: código errado/vencido, senha igual à anterior, senha fraca, limite.
- **Continuar com Google** (tela de entrar/criar conta), só quando o build tem
  `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`:
  - Android: seletor de contas nativo (`@react-native-google-signin/google-signin`) → ID token →
    `signInWithIdToken` no Supabase.
  - Site: `signInWithOAuth` com volta em `/auth` (PKCE, `detectSessionInUrl` só no web).
  - Conta nova pelo Google chega sem país: o app preenche com a região do aparelho (dá para trocar
    em Editar perfil). Sair também desconecta a conta Google do app.

## Por que
Sem recuperar a senha, quem esquece perde a conta (e as capturas). Login em um toque com a conta
Google do Android aumenta cadastros.

## Impacto
- App: `features/session` (`requestPasswordReset`, `confirmPasswordReset`, `google.ts` /
  `google.web.ts`), `shared/api` (cliente com PKCE; códigos `invalid_code`, `same_password`),
  `shared/config` (`googleWebClientId`), `app-init` (país da conta Google), views `auth-screen` e
  `reset-password-screen`; pt/es/en. Nova dependência nativa → build novo.
- Configuração externa (passo a passo em `docs/release/auth-setup.md`): SMTP próprio no Supabase
  (o envio padrão só entrega para a equipe do projeto), modelo de e-mail com o código, OAuth do
  Google (clientes Web e Android) e provedor Google no Supabase.

## Aprovação
- Decidido por: Ederson (fundador) — 2026-12-08 ("faça tudo")
