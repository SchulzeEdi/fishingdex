# CHG-007 — Ranking por pesqueiro e denúncia de pesqueiro

- **Data:** 2026-12-02
- **Artefato afetado:** PRD-V1-01 (RF-6, D-6, D-9) + CHG-006 (DT-13)
- **Tipo:** emenda in-place
- **Origem da mudança:** pedido do fundador — "desenvolve tudo e manda pra frente e atualiza o app".
  Fecha o principal argumento de venda do Parceiro (DT-13) e a exigência de denúncia de conteúdo
  publicado por usuários (política de UGC da Google Play) para as fichas de pesqueiro.

## O que muda
- **Captura marcada no pesqueiro:** ao registrar, o pescador pode marcar o pesqueiro (perto dele ou
  buscando pelo nome). Só pesqueiro aprovado; captura com "Local privado" nunca fica ligada a um
  pesqueiro (o servidor tira a marcação).
- **Ranking do pesqueiro** ("maiores peixes do Pesqueiro X") na ficha — benefício do **Parceiro**.
  Mesmas regras do ranking geral (D-6, D-9, D-13): com foto, não privada, sem denúncias acima do
  limite, só capturas de Pro (Free não aparece para os outros) e as do próprio usuário. Exige login.
  O dono e o admin veem mesmo no Básico (prévia do que o Parceiro libera).
- **Números do dono:** passam a mostrar quantas capturas foram marcadas no pesqueiro (30 dias).
- **Denunciar pesqueiro:** botão na ficha para quem está logado (informação falsa, golpe ou conteúdo
  impróprio). A moderação mostra quantas denúncias cada pesqueiro tem e coloca os denunciados no topo.
- Links de Privacidade e Termos no app passam a abrir `fishingdex.app` (antes, o GitHub).

## Por que
O ranking do local é propaganda feita pelos próprios clientes do pesqueiro — é o que faz o dono
pagar o Parceiro. A denúncia completa a moderação exigida pela Play para conteúdo de usuários.

## Impacto
- Banco (migration aditiva `20261202140000_fishery_ranking_reports.sql`): `catches.fishery_id`
  (validado por trigger), RPC `get_fishery_ranking`, tabela `fishery_reports`, `my_fishery_stats`
  e `admin_list_fisheries` com colunas novas (recriadas). Testes em `supabase/tests/03_fishery_ranking.sql`.
- App: seletor de pesqueiro no registro de captura (`features/fishery-search`), ranking e denúncia na
  ficha, contagem de capturas para o dono, denúncias na moderação; pt/es/en.
- Política de Privacidade: captura marcada no pesqueiro aparece no ranking dele.

## Aprovação
- Decidido por: Ederson (fundador) — 2026-12-02
