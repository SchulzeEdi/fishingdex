# CHG-018 — Remover o SonarCloud do pipeline

- **Data:** 2026-12-18
- **Artefato afetado:** ADR-0006 (substituído pelo ADR-0012) + architecture (CI/CD) + docs e README
- **Tipo:** supersede (ADR-0006 → ADR-0012)
- **Origem da mudança:** pedido do fundador — "não quero rodar o sonar, exclui fora tudo
  relacionado ao sonar" (2026-12-18). Veio logo depois do BUG-003, quando o 403 do SonarCloud
  (DT-16) já deixava o CI vermelho em todo run.

## O que muda
- Sai o job `security` (scan do SonarCloud + Quality Gate) do `.github/workflows/ci.yml`. O
  `npm audit` vira um passo informativo no job `gates` (deixa aviso, não bloqueia), e o scan de
  segredos do harness (`scripts/sdd/security-scan.sh`) entra no `gates` e reprova o PR se achar
  segredo — antes ele só rodava no pre-push feito pelo agente.
- Sai o job `deploy` (CLI da Vercel). Sem o `security` ele voltaria a rodar, e falhou nas 14 vezes
  que rodou (20 e 21/09/2026; token sem o escopo do time, DT-02). A produção continua com a
  integração Git da Vercel, que é quem sempre publicou o site.
- Apagados: `sonar-project.properties`, `docs/ci/sonarcloud-setup.md` (substituído por
  `docs/ci/pipeline.md`) e o secret `SONAR_TOKEN` do repositório (apagado em 2026-12-18).
- Textos que citavam o SonarCloud: `README.md`, `vitest.config.ts`, `scripts/sdd/security-scan.sh`,
  `spec/architecture.md`.
- Registros históricos (SPRINT/RETRO-001 e 002, TASKS-PRD-V1-01, SPRINT-008, BUG-003) ficam como
  estão: descrevem o que aconteceu na época.

## Impacto
- **Tasks reabertas:** nenhuma. **Fases:** nenhuma reaberta — troca de ferramenta de CI, sem
  mudança na arquitetura do produto; a Fase 4 fica emendada pelo ADR-0012.
- **Débitos:** DT-16 e DT-02 encerrados. Novos:
  - DT-29: os 5 CVEs críticos do `npm audit` estão em ferramentas de desenvolvimento e não vão
    para o app nem para o site. Quatro somem com o vitest 5.x (vitest, vite, tinypool,
    coverage-v8); o `cross-spawn` 7.0.6 (via eslint, `@expo/cli` e vitest) sai com
    `npm audit fix`, sem quebra.
  - DT-30: sem SAST (CodeQL).
  - DT-31: `main` sem proteção exigindo o CI verde.
- **Segurança:** sem SAST nem Quality Gate no PR. Fica: lint, testes, testes de RLS, o scan de
  segredos do harness no CI (bloqueia) e o `npm audit` como aviso. Alternativa futura sem conta
  externa: CodeQL (grátis em repositório público, DT-30).
- **Rubrica acadêmica:** o item 5 ("scanner de segurança no deploy") era coberto pelo SonarCloud.
- **Constitution:** sem mudança (a P6 pede deps sem CVE crítico via `security-scan.sh`, que segue).
- **Secrets da Vercel no GitHub** (`VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`): ficam sem
  uso; o dono pode apagar.

## Aprovação
- Decidido por: Ederson (fundador) — 2026-12-18
