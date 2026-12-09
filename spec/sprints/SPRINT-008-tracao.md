# SPRINT-008: tracao

- **PRD:** PRD-V1-02 (emenda CHG-017) · **Início:** 2026-12-09 · **Status:** ativa
- **Objetivo da sprint:** abrir o app para a comunidade — o Free aparece e registra sem cota (Fase A,
  vale na hora para os apps publicados), e o app 1.2.0 traz ranking do mês em todo pesqueiro,
  compartilhar captura e o Pro com estatísticas, mapa dos pontos e selo (Fase B). Prazo do PRD:
  ≤ 3 semanas a partir de 2026-12-09.

## Tasks incluídas
| Task | Camada | Branch | Estado |
|------|--------|--------|--------|
| T-12 Visibilidade aberta (feed/ranking/pesqueiro/perfil) | DB | feature/free-visivel | todo |
| T-13 Captura sem cota + anti-spam 20/dia | DB | feature/captura-sem-cota | todo |
| T-14 Painel de tração (servidor) + `log_catch_share` | DB | feature/tracao-servidor | todo |
| T-15 Termos e Privacidade (Free público) | Site | docs/termos-free-visivel | todo |
| T-16 Release da Fase A (produção, com aprovação do fundador) | Ops | — | todo |
| T-17 Fim da cota e do vídeo recompensado no app | Front | feature/app-sem-cota | todo |
| T-18 Ranking do mês em todo pesqueiro aprovado | Full | feature/ranking-pesqueiro-aberto | todo |
| T-19 Compartilhar captura como imagem | Full | feature/compartilhar-captura | todo |
| T-20 Estatísticas do pescador (Pro) ← receita | Full | feature/estatisticas-pro | todo |
| T-21 Mapa dos meus pontos (Pro) | Full | feature/mapa-meus-pontos | todo |
| T-22 Selo Pro no feed/ranking/perfil | Front | feature/selo-pro | todo |
| T-23 Tela /pro com os 4 benefícios | Front | feature/pro-novo-valor | todo |
| T-24 Tela do painel de tração (admin) | Front | feature/painel-tracao | todo |
| T-25 Landing, ficha da Play e notas da 1.2.0 | Site | docs/landing-tracao | todo |
| T-26 Release do app 1.2.0 | Ops | chore/release-1-2-0 | todo |

T-27 (60 dias de operação) começa quando a T-26 fechar e fica fora desta sprint.

## Ondas de execução
1. **Onda 1 (paralelo):** T-12, T-13, T-14, T-15, T-20, T-21, T-23 — sem dependências entre si.
2. **Onda 2:** T-17 (após T-13), T-18 e T-22 (após T-12), T-19 e T-24 (após T-14), T-25 (após T-23).
3. **Releases:** T-16 assim que a onda 1 de banco/site estiver na main (**aplicar em produção só com
   aprovação do fundador**); T-26 ao fim da onda 2.

## Critério de "sprint pronta"
- [ ] T-12..T-26 `done` (ou repactuadas com motivo)
- [ ] Tudo mergeado na `main` via PR, com review (`sdd-reviewer`) antes de cada merge
- [ ] Fase A aplicada em produção e Termos/Privacidade no ar no mesmo dia (DEPLOY registrado)
- [ ] App 1.2.0 enviado à Play; dia 0 da meta registrado

## Notas de execução
- Migrations com timestamps distintos por task (`2026121212NNNN_*`) para as ondas paralelas não
  colidirem; nenhuma task aplica em produção sozinha.
- SPRINT-007 continua aberta só pelo BUG-001 (foto no site), corrigido em paralelo em
  `fix/foto-site-nao-envia`.
- D-24 (congelamento) está "a confirmar" pelo fundador — não altera o escopo desta sprint.

---
Ao fechar: gerar `RETRO-008-tracao.md` e atualizar `spec/STATUS.md`.
