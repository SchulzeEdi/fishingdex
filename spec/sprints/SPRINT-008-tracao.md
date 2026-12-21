# SPRINT-008: tracao

- **PRD:** PRD-V1-02 (emenda CHG-017) · **Início:** 2026-12-09 · **Status:** ativa
- **Objetivo da sprint:** abrir o app para a comunidade — o Free aparece e registra sem cota (Fase A,
  vale na hora para os apps publicados), e o app 1.2.0 traz ranking do mês em todo pesqueiro,
  compartilhar captura e o Pro com estatísticas, mapa dos pontos e selo (Fase B). Prazo do PRD:
  ≤ 3 semanas a partir de 2026-12-09.
- **Situação em 2026-12-09:** Fase A em produção ([DEPLOY-001](../deploys/DEPLOY-001-release-fase-a.md),
  main `507b566`); T-12..T-24 mergeadas; faltam T-25 e T-28 (em andamento) e a T-26 (build 1.2.0).
  Retro parcial: [RETRO-008](RETRO-008-tracao.md).
- **Situação em 2026-12-18:** T-25 (#66) e T-28 (#67) mergeadas; T-26 com a versão 1.2.0 na main
  (#68) e o AAB versionCode 17 gerado no EAS (`0285d403`) — enviado à Play no mesmo dia, depois do teste no emulador. Entre
  uma data e outra o Supabase Free pausou por inatividade e derrubou app e site (BUG-003, resolvido).

## Tasks incluídas
| Task | Camada | Branch | Estado |
|------|--------|--------|--------|
| T-12 Visibilidade aberta (feed/ranking/pesqueiro/perfil) | DB | feature/free-visivel | done · PR #51 + #57 |
| T-13 Captura sem cota + anti-spam 20 em 24 h (D-25) | DB | feature/captura-sem-cota | done · PR #54 |
| T-14 Painel de tração (servidor) + `log_catch_share` | DB | feature/tracao-servidor | done · PR #52 |
| T-15 Termos e Privacidade (Free público) | Site | docs/termos-free-visivel | done · PR #50 |
| T-16 Release da Fase A (produção, com aprovação do fundador) | Ops | — | done · DEPLOY-001 |
| T-17 Fim da cota e do vídeo recompensado no app | Front | feature/app-sem-cota | done · PR #60 |
| T-18 Ranking do mês em todo pesqueiro aprovado | Full | feature/ranking-pesqueiro-aberto | done · PR #58 |
| T-19 Compartilhar captura como imagem | Full | feature/compartilhar-captura | done · PR #62 (roteiro nativo CA-1/CA-4 no APK preview da 1.2.0) |
| T-20 Estatísticas do pescador (Pro) ← receita | Full | feature/estatisticas-pro | done · PR #56 |
| T-21 Mapa dos meus pontos (Pro) | Full | feature/mapa-meus-pontos | done · PR #55 |
| T-22 Selo Pro no feed/ranking/perfil | Front | feature/selo-pro | done · PR #63 |
| T-23 Tela /pro com os 4 benefícios | Front | feature/pro-novo-valor | done · PR #53 |
| T-24 Tela do painel de tração (admin) | Front | feature/painel-tracao | done · PR #59 |
| T-25 Landing, ficha da Play e notas da 1.2.0 | Site | docs/landing-tracao | done · PR #66 |
| T-28 Localização opcional + vara/molinete/linha (D-28) | Full | feature/local-e-equipamento | done · PR #67 |
| T-26 Release do app 1.2.0 | Ops | chore/release-1-2-0 | done · PR #68 + AAB vc17 (EAS `0285d403`) testado no emulador e enviado à Play em 2026-12-18 (em revisão) |
| T-29 Autocompletar a cidade no "Local" (CHG-019, D-29) | Front + dados | feature/autocompletar-cidade | done · retorno do primeiro pescador; entra no próximo build do app |

T-27 (60 dias de operação) começa quando a T-26 fechar e fica fora desta sprint.

Fora das tasks, também nesta sprint: BUG-001 (PR #48), BUG-002 (PR #61 + #64, ADR-0011), BUG-003 (PR #70) e o
plano do PRD-V1-02 (PR #49).

## Ondas de execução
1. **Onda 1 (paralelo):** T-12, T-13, T-14, T-15, T-20, T-21, T-23 — sem dependências entre si. ✅
2. **Onda 2:** T-17 (após T-13), T-18 e T-22 (após T-12), T-19 e T-24 (após T-14), T-25 (após T-23).
   ✅
3. **Acréscimo (D-28):** T-28 (após T-20 e T-21) ✅
4. **Releases:** T-16 assim que a onda 1 de banco/site estiver na main (**aplicar em produção só com
   aprovação do fundador**) ✅ DEPLOY-001; T-26 depois da T-25 e da T-28.

## Critério de "sprint pronta"
- [x] T-12..T-26 e T-28 `done` (T-26 enviada à Play em 2026-12-18)
- [ ] Tudo mergeado na `main` via PR, com review (`sdd-reviewer`) antes de cada merge — PRs #48..#64
  mergeados via PR; conferir o registro de review de cada um ao fechar a sprint
- [x] Fase A aplicada em produção e Termos/Privacidade no ar no mesmo dia (DEPLOY-001, 2026-12-09)
- [ ] App 1.2.0 enviado à Play ✅ (2026-12-18); dia 0 da meta = data da publicação (aguardando a revisão da Google)

## Notas de execução
- Migrations com timestamps distintos por task (`2026121212NNNN_*`) para as ondas paralelas não
  colidirem; nenhuma task aplicou em produção sozinha — as 9 entraram juntas no DEPLOY-001.
- SPRINT-007 foi mantida aberta só pelo BUG-001 (foto no site); o fix foi mergeado (PR #48). O
  fechamento da SPRINT-007 (RETRO-007 ainda parcial) fica para decisão do fundador.
- D-24 (congelamento) está "a confirmar" pelo fundador. A T-28 (D-28) foi aprovada pelo fundador
  durante a sprint como acréscimo ao escopo.
- Decisões tomadas durante a sprint: D-25 (anti-spam em janela móvel de 24 h), D-26
  (`claim_ad_reward` segue para os apps 1.0/1.1), D-27 (foto privada escondida dos outros na primeira
  hora) e D-28 (T-28). Ver o índice de decisões do STATUS.
- 2026-12-18 — BUG-003 (Supabase Free pausado derrubou app e site): projeto reativado pela
  Management API e PR #70 (keep-alive diário + actions do CI atualizadas). Revisão do
  `sdd-reviewer`: aprovado sem bloqueantes; as sugestões (falhar com catálogo vazio, `jq -e`,
  timeout de 10 min, action do Sonar fixada por SHA, rastreabilidade) entraram no próprio PR.
- 2026-12-18 — CHG-018: SonarCloud e o job `deploy` do CI removidos por decisão do fundador
  (ADR-0012 substitui o ADR-0006); DT-16 e DT-02 encerrados.

---
Ao fechar: completar [RETRO-008](RETRO-008-tracao.md) e atualizar `spec/STATUS.md`.
