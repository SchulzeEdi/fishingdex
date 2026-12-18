# Pipeline (GitHub Actions)

O CI fica em `.github/workflows/ci.yml` e roda em todo PR para a `main` e em todo push na `main`.
Decisão: ADR-0012 (substitui o ADR-0006).

## Jobs
1. **gates** — scan de segredos (reprova o PR se achar segredo), `npm audit` (informativo: deixa
   um aviso no run, não bloqueia), typecheck, lint (inclui as fronteiras do FSD), testes com
   cobertura (Vitest), build do site e os checks do harness (`validate-state`, `check-docs`). O
   relatório de cobertura fica no artefato `coverage`.
2. **integration** — sobe um Postgres/PostGIS, roda migrations + seed e os testes de integração, e
   aplica as migrations do Supabase com os testes SQL de regras e RLS (`supabase/tests/`).

## Keep-alive
`.github/workflows/keepalive.yml` roda todo dia (e sob demanda em Actions → keepalive → *Run
workflow*): mantém o Supabase acordado e confere o site. Ver `docs/release/supabase-pausa.md`.

## Deploy
- **Site (Vercel):** a integração Git da Vercel publica sozinha — preview em cada PR e produção a
  cada merge na `main`. O resultado aparece no commit como o status "Vercel". Não há passo de
  deploy no CI.
- **App (EAS):** `npm run build:aab` e `npm run submit:android` (ver
  `docs/release/android-play-store.md`).

## Segurança
- **Segredos no código:** `scripts/sdd/security-scan.sh` (harness) roda no job `gates` e reprova o
  PR se achar segredo. O hook de pre-push do harness roda uma cópia desse script que fica no plugin,
  e só quando quem faz o push é o agente; não há git hook no repositório.
- **Dependências:** `npm audit` no job `gates` (só avisa; o scan do harness também avisa).
- **Regras do banco:** testes SQL de RLS no job `integration`.
- **O que não há:** análise estática de segurança (SAST) e proteção da `main` exigindo o CI verde
  (DT-30 e DT-31).

## Histórico
Até 2026-12-18 havia um job `security` com SonarCloud (scan + Quality Gate) e um job `deploy` com
a CLI da Vercel. O SonarCloud saiu por decisão do fundador; o `deploy` saiu junto porque falhou em
todas as vezes que rodou (o token não tinha o escopo do time) e a produção já era publicada pela
integração Git da Vercel. Ver CHG-018.
