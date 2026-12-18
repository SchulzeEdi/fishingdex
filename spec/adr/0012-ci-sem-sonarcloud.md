# ADR-0012: CI sem SonarCloud; site publicado pela integração Git da Vercel

- **Status:** aceito
- **Data:** 2026-12-18
- **Substitui:** ADR-0006 (CI/CD — GitHub Actions + SonarCloud + Vercel/EAS)
- **Origem:** CHG-018 — decisão do fundador ("não quero rodar o sonar").

## Contexto
O ADR-0006 montou o CI com os `gates`, um job `security` (`npm audit` + SonarCloud com Quality Gate)
e um job `deploy` (CLI da Vercel) que dependia dos outros; o job `integration` entrou depois, na
SPRINT-002. Na prática:
- O SonarCloud respondeu 403 desde o PR #45: `SONAR_TOKEN` inválido e, em 2026-12-18, o projeto nem
  existia mais na organização `schulzeedi`. O job ficou vermelho em todo run sem dar resultado
  nenhum (DT-16).
- O `deploy` falhou nas 14 vezes que rodou (20 e 21/09/2026; token sem o escopo do time, DT-02) e
  depois ficou sempre pulado, porque dependia do `security`. Mesmo assim o site sempre foi
  publicado, pela integração Git da Vercel (preview em cada PR, produção no merge da `main`).
- O fundador decidiu não usar o SonarCloud.

## Opções consideradas
1. Refazer o projeto e o token do SonarCloud — mantém o scanner, mas exige conta externa e
   manutenção. Descartada pelo fundador.
2. SonarQube self-hosted — servidor para manter. Mesmo motivo.
3. **Tirar o SonarCloud e o job `deploy`**, deixar o `npm audit` como aviso no job `gates` e a
   publicação com a integração Git da Vercel, que é quem já publica.

## Decisão
Opção 3. O CI (`.github/workflows/ci.yml`) fica com:
- `gates`: scan de segredos do harness (bloqueia), `npm audit` informativo, typecheck, lint (com as
  fronteiras do FSD), testes com cobertura, build do site, `validate-state` e `check-docs`;
- `integration`: Postgres/PostGIS com migrations e testes de integração, e as migrations do Supabase
  com os testes SQL de regras e RLS.

Site: integração Git da Vercel. App: EAS. O keep-alive diário do Supabase (BUG-003) segue no
workflow próprio. Detalhes em `docs/ci/pipeline.md`.

## Consequências
- Positivas: o CI fica verde quando o código está bom (sem depender de credencial externa), com
  menos segredos e um único caminho de deploy (o que já funcionava).
- Negativas: sem análise estática de segurança (SAST) nem Quality Gate no PR. A segurança fica com
  lint, testes, testes de RLS, o scan de segredos do harness no CI (bloqueia) e o `npm audit` (só
  aviso). O item 5 da rubrica acadêmica ("scanner de segurança no deploy") era coberto pelo
  SonarCloud.
- A Vercel publica no merge da `main` sem esperar o CI (já era assim antes), e a `main` não tem
  proteção que exija o CI verde (DT-31).
- Reavaliar se: o projeto precisar de SAST ou a entrega acadêmica ainda depender do item 5 — o
  CodeQL do GitHub é grátis em repositório público e liga em Settings, sem workflow nem conta
  externa (DT-30).
