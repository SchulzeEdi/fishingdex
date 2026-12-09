# CHG-017 — Tração: Free visível e sem limite, ranking do pesqueiro aberto, Pro com valor

- **Data:** 2026-12-09
- **Artefato afetado:** PRD-V1-01 (D-9, RF-7) + CHG-005 (cota e vídeo recompensado) + CHG-007
  (ranking do pesqueiro só no Parceiro) + `spec/monetization.md` (benefícios do Pro)
- **Tipo:** emenda in-place (o PRD-V1-01 continua valendo; as regras abaixo substituem as antigas)
- **Origem da mudança:** PRD-V1-02 (análise de viabilidade de 2026-12-09), aprovado pelo fundador
  ("desenvolva").

## O que muda
- **D-9 (antes, CHG-005):** Free vê feed/ranking com anúncios, mas não aparece para os outros;
  3 capturas/mês + até 3 por vídeo recompensado. Pro = sem anúncios, ilimitado e visível.
- **D-9 (agora, D-15 e D-16 do PRD-V1-02):**
  - **Free** aparece no feed, no ranking geral, no ranking do pesqueiro e no perfil público, como
    qualquer um. Registra **sem cota mensal**; o vídeo recompensado acaba. Continua com anúncios.
  - Anti-spam (não é cota): no máximo **20 capturas por usuário por dia**, no servidor.
  - **Pro** (D-19) = sem anúncios + **estatísticas do pescador** + **mapa dos meus pontos** +
    **selo Pro**. Preços mantidos (D-23).
- **RF-7 do PRD-V1-01:** passa a ser o RF-5..RF-8 do PRD-V1-02 (o Pro deixa de vender restrição).
- **CHG-007 (ranking do pesqueiro):** deixa de ser benefício do Parceiro. Aparece em **todo
  pesqueiro aprovado** para qualquer usuário logado, padrão "maiores do mês" (D-17). O Parceiro
  fica com topo da busca, selo, fotos, preços e estrutura.
- **Novo:** compartilhar a captura como imagem (D-20), painel de tração para o admin (RF-9) e meta
  de validação de 60 dias (D-22). Login continua obrigatório (D-18); foco BR/AR/EUA (D-21).
- **D-24 (congelamento):** proposta no PRD-V1-02 — fica registrada como **a confirmar** pelo
  fundador; não muda o que é construído nesta emenda.

## Por que
Produção em 2026-12-09: 4 contas internas, 4 capturas, 0 pesqueiros, 0 assinaturas. Com o feed e
o ranking filtrando `plan = 'pro'`, quem não paga não produz conteúdo visível e a rede nasce vazia —
o risco "Alto" já previsto no PRD-V1-01 §7 (plano B: afrouxar o Free).

## Impacto
- **Banco (migration aditiva, Fase A):** recriar `get_feed`, `get_ranking`, `get_fishery_ranking`
  e `get_public_profile` sem o filtro de plano; `validate_catch` sem cota e com o teto de 20/dia;
  `claim_ad_reward` responde sem erro (apps 1.0/1.1); `notify_ranking` sem o filtro de plano;
  RPC `log_catch_share`; RPCs Pro `my_catch_stats` e `my_catch_points`; RPC `admin_traction` e
  marcação de contas internas. Testes SQL novos.
- **App 1.2.0 (Fase B):** fim da cota/vídeo nas telas, ranking do mês na ficha de todo pesqueiro,
  compartilhar captura (dependências nativas novas → build), estatísticas, mapa dos pontos, selo Pro
  no feed/ranking, tela `/pro` nova, painel de tração; pt/es/en.
- **Site/lojas:** landing sem "3 capturas por mês", Termos e Privacidade (captura do Free pública)
  **publicados junto com a Fase A**, ficha da Play e notas da versão nos 3 idiomas.
- **Tasks:** novas em `spec/tasks/TASKS-PRD-V1-02.md`; nenhuma task do PRD-V1-01 reaberta. A
  RewardButton e a cota (CHG-005) saem do app; a tabela `ad_rewards` fica sem uso.

## Impacto real (atualizado em 2026-12-09, depois da release da Fase A)
- **Fase A em produção** — [DEPLOY-001](../deploys/DEPLOY-001-release-fase-a.md) (main `507b566`):
  9 migrations (`20261212120000`..`120900`), Termos/Privacidade no site, 4 contas internas marcadas.
  Smoke: o feed de uma conta Free passou a mostrar as capturas de outras contas Free.
- **Fase B mergeada na main** (T-17..T-24 — PRs #53, #55, #56, #58, #59, #60, #62, #63); chega às
  lojas no app 1.2.0 (T-26).
- **Pré-requisito que surgiu:** abrir as fotos de todos no feed tornou urgente o GPS do EXIF nas
  fotos públicas (BUG-002, achado na correção do BUG-001) → limpeza no servidor ([ADR-0011](../adr/0011-limpeza-exif-no-servidor.md), PR #61) e
  mitigação da janela da CDN (PR #64).
- **Decisões tomadas durante a execução** (índice no STATUS):
  - **D-25** — o anti-spam é de no máximo 20 capturas em **janela móvel de 24 h** (Free e Pro), no
    servidor (detalha o "20 por dia" acima).
  - **D-26** — `claim_ad_reward` **continua gravando** para os apps 1.0/1.1 (até 3/mês, 30 s; Pro
    recebe 0), para o vídeo não prometer e não entregar (política do AdMob); sem efeito na
    validação do servidor; some do app na 1.2.0. Corrige o "a tabela `ad_rewards` fica sem uso"
    acima.
  - **D-27** — foto de captura com "Local privado" fica escondida dos outros no feed na primeira
    hora (65 min pela criação do objeto), até o app limpar o EXIF no aparelho.
  - **D-28** — T-28 aprovada pelo fundador: localização opcional da captura + vara/molinete/linha
    no registro e na edição (acréscimo ao escopo, entra no 1.2.0).
- **Docs ainda não alinhados:** `spec/monetization.md` (linha do Free) e
  `docs/release/admob-setup.md` (DT-22).

## Aprovação
- Decidido por: Ederson (fundador) — 2026-12-09 ("desenvolva" sobre o PRD-V1-02)
