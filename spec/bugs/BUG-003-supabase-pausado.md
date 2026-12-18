# BUG-003: Supabase pausado por inatividade derrubou o app e o site inteiros

- **Estado:** resolvido em 2026-12-18 — projeto reativado (13:29 → `ACTIVE_HEALTHY` às 13:33,
  horário de Brasília) e keep-alive diário no GitHub Actions (PR #70, branch `fix/supabase-pausado`).
- **Severidade:** crítica (tudo fora do ar: login, feed, ranking, coleção, fotos, webhooks)
- **Reportado em:** 2026-12-18 pelo fundador ("deu um monte de pau em tudo")
- **Origem (rastreavel):** SPRINT-007 / CHG-004 / ADR-0008 — o app e o site falam direto com o
  Supabase, e o projeto `fishingdex` (org SchulzeTech) está no **plano Free**, que pausa o projeto
  depois de ~7 dias sem atividade. Nenhuma sprint previu monitoramento nem keep-alive.

## Descricao
Entre a release da Fase A (DEPLOY-001, 2026-12-09) e 2026-12-18 o projeto ficou sem tráfego (antes
do dia 0 da meta, sem usuários de fora) e o Supabase o pausou. Pausado, o endereço
`mfikwhzvkwdthfraghad.supabase.co` some do DNS, e com ele tudo o que o app (publicado na Play) e o
site `fishingdex.app` fazem: login, feed, ranking, coleção, registro de captura, upload de foto,
Edge Functions (`revenuecat-webhook`, `sync-subscription`, `strip-exif`).

Ao mesmo tempo, o CI estava vermelho em todo run por um motivo independente (SonarCloud 403, DT-16),
o que reforçou a impressão de "tudo quebrado".

## Passos para reproduzir
1. Deixar o projeto Free sem nenhuma requisição por ~7 dias.
2. `npx supabase projects list` → `fishingdex` com status `INACTIVE`.
3. `curl https://mfikwhzvkwdthfraghad.supabase.co/auth/v1/health` → `Could not resolve host`
   (NXDOMAIN também no 8.8.8.8 e no 1.1.1.1).

## Esperado x Atual
- Esperado: backend de produção sempre no ar.
- Atual (antes da correção): backend pausado, app e site sem funcionar.

## Causa raiz
Produção num plano que hiberna por inatividade, sem nada que gerasse atividade mínima nem que
avisasse o dono da queda. Nenhum aviso do Supabase foi visto antes da pausa.

## Correcao
- **Branch:** fix/supabase-pausado
- **O que mudou:**
  - Reativação pela Management API (`POST /v1/projects/{ref}/restore`, o mesmo do botão
    "Restore project"), mesma versão do Postgres (17.12.0.002). Dados, Storage, Auth, Edge
    Functions e segredos voltaram como estavam.
  - `.github/workflows/keepalive.yml`: todo dia lê o catálogo de espécies (conta como atividade)
    e confere `fishingdex.app`; se falhar (HTTP diferente de 200, catálogo vazio ou site fora), o
    run fica vermelho e o GitHub manda e-mail.
  - `docs/release/supabase-pausa.md`: como reconhecer, reativar e evitar.
  - No mesmo PR, o CI ganhou as actions atuais (checkout/setup-node/upload-artifact v7, que rodam
    em Node 24, e `sonarqube-scan-action` v9, sem a vulnerabilidade da v4). O 403 do SonarCloud
    continua dependendo do dono (DT-16: o projeto sumiu da organização `schulzeedi` e o
    `SONAR_TOKEN` é inválido). **Atualização (mesmo dia):** o fundador decidiu tirar o SonarCloud;
    saiu do pipeline no CHG-018 (ADR-0012).
- **Teste que garante:** o próprio `keepalive` (roda todo dia e falha alto se o backend cair).
  Conferência manual de 2026-12-18 depois da reativação: `auth/v1/health` 200, REST 200, serviços
  `db`/`auth`/`rest`/`storage`/`pooler` saudáveis, e, com a conta interna de revisão da Play
  (só leitura), login, perfil, feed, ranking, coleção, catálogo (113 espécies) e foto do Storage OK.
- **Merge:** PR #70 (`fix/supabase-pausado`), aprovado na revisão do `sdd-reviewer` em 2026-12-18

## Pendências
- **DT-27:** decidir o plano Pro do Supabase (US$ 25/mês, não pausa, backup diário) antes de haver
  assinantes — o keep-alive resolve a pausa, mas não substitui backup nem SLA.
- Webhooks da RevenueCat durante a queda: se houve compra no período, a RevenueCat reenvia por um
  tempo, e ao abrir o app (`reconcileSubscription`) compara o plano da loja com o do servidor e
  chama `sync-subscription` se divergirem; conferir no painel da RevenueCat se ficou algum evento
  com falha.
