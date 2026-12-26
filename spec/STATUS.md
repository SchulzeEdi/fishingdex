# STATUS — fishingdex

> **Fonte da verdade** do estado atual, do comeco ao fim do projeto.
> Toda skill atualiza este arquivo ao concluir (ver `reference/documentation-standards.md`).
> Fase atual: loop de entrega (SPRINT-008) · Ultima atualizacao: 2026-12-18

<!-- AUTO:START — gerado por scripts/render-status.mjs; nao editar a mao -->
**Fase atual:** loop · **Proximo:** rode sdd-sprint / sdd-implement
**Profile:** billing=true · cloud=none · markets=USD/BRL

| Indicador | Valor |
|-----------|-------|
| PRDs | 2 |
| Sprints | 8 |
| Bugs em aberto | 0 |
| Deploys | 1 |
| Load tests | 0 |
| Emendas (CHG) | 19 |
| Logbook — interacoes | 2 |
| Logbook — custo USD | 0 |
| Logbook — tempo (min) | 55 |
<!-- AUTO:END -->

## Resumo executivo
- **Fase atual:** loop de entrega — SPRINT-008 (tração, PRD-V1-02). **Fase A em produção** desde 2026-12-09 ([DEPLOY-001](deploys/DEPLOY-001-release-fase-a.md), main `507b566`): Free visível no feed/rankings/perfil e sem cota (anti-spam 20 em 24 h), painel de tração no servidor, Termos/Privacidade novos, limpeza do EXIF das fotos no servidor (ADR-0011). Fase B (T-17..T-24) e T-25/T-28 mergeadas na main; AAB 1.2.0 (versionCode 17, EAS `0285d403`) gerado em 2026-12-09.
- **Proximo passo:** app **1.2.0 publicado em 2026-12-18** (dia 0 da meta de 60 dias; dia 60 = 2027-02-16). **1.2.1 (versionCode 18) enviada à Play em 2026-12-21**, testada no emulador: correções do primeiro pescador (BUG-004/005/006). Depois de publicada, pedir ao primeiro usuário um print da Coleção — o BUG-005 não reproduziu no emulador. Antes de escalar: decidir o Supabase Pro (DT-27), o SMTP próprio (DT-09) e a otimização do R8 (DT-34, prazo 2027-02-15).
- **Online:** Supabase `fishingdex` (`mfikwhzvkwdthfraghad`, sa-east-1) — Auth, Postgres com RLS, Storage (EXIF limpo por gatilho → Edge Function `strip-exif`). Ver ADR-0008 e ADR-0011. Login com Google com a marca "fishingdex" verificada e publicada no Google Auth Platform (2026-12-09). **Plano Free:** pausou por inatividade e derrubou app e site até 2026-12-18 ([BUG-003](bugs/BUG-003-supabase-pausado.md)); reativado e com keep-alive diário (`.github/workflows/keepalive.yml`, runbook em `docs/release/supabase-pausa.md`).
- **Catálogo:** 113 espécies esportivas (BR 81 · AR 39 · US 65), doce e salgada.
- **Saude da doc:** ok
- **Arquitetura:** Feature-Sliced Design (FSD) — ver `docs/architecture/feature-sliced-design.md` e `CLAUDE.md` (override do default Modular Monolith do harness).
- **Deploy/infra:** Vercel + Postgres gerenciado (Supabase/Neon) — `profile.cloud = none` (nao-AWS). Cobertura de dominio: 80%.

## Fases concluidas
- **Fase 0 — Opportunity:** ✅ aprovada (go). Veredito: **vale a pena seguir**. Diario+rede social de pesca com IA de identificacao de especie, ranking e marketplace de pesqueiros. Modelo hibrido freemium (Pro US$ 6,99 / R$ 19,90 mes) + listagem B2B (US$ 29 / R$ 79 mes). Dois mercados (USD+BRL). Artefato: `spec/opportunity.md`.
- **Fase 1 — Constitution:** ✅ aprovada (emendada por CHG-001). Regras inegociaveis: TS strict, 80% cobertura de dominio, ADR obrigatorio, design system, seguranca, cobranca USD+BRL, git branch-per-feature, doc gate, **arquitetura FSD com lint de fronteiras** e **plataforma React Native + Expo** (app nas lojas; backend em Vercel/Supabase; i18n pt/es/en). Artefato: `spec/constitution.md`.
- **Fase 2 — PRD:** ✅ PRD-V1-01 aprovado (D-1..D-11). Artefato: `spec/prds/PRD-V1-01.md`.
- **Fase 3 — Design:** ✅ aprovada. Identidade "Aguas Profundas" (2 temas), tokens, playbook e prototipo (Claude Design em `docs/design/prototype/`). Artefatos: `spec/design-system.md`, `spec/design-tokens.json`.
- **Fase 4 — Architect:** ✅ aprovada. App Expo + backend Vercel + Supabase, FSD, B2C (nao multi-tenant). 7 ADRs. Artefato: `spec/architecture.md`.
- **Fase 5 — Monetize:** ✅ aprovada. Tiers USD/BRL; RevenueCat/IAP p/ Pro + Stripe (USD e BRL/Pix) p/ listagem; camada `PaymentProvider`. Artefato: `spec/monetization.md`.
- **Fase 6 — Tasks:** ✅ aprovada. PRD quebrado em T-01..T-11 (M0 fundação, M1 MVP pagável, M2 publicação). Artefato: `spec/tasks/TASKS-PRD-V1-01.md`.
- **Infra do trabalho:** repo GitHub + pipeline GitHub Actions (gates + integração com o banco) verdes; o site é publicado pela integração Git da Vercel. O SonarCloud e o job `deploy` do CI saíram no CHG-018 (ADR-0012) — ver `docs/ci/pipeline.md`.

## PRDs
| PRD | Titulo | Status |
|-----|--------|--------|
| PRD-V1-01 | fishingdex MVP (diario + ranking + marketplace) | aprovado (emendado por CHG-017) |
| PRD-V1-02 | Tração — abrir o app para a comunidade (Free visível e sem limite, ranking do mês no pesqueiro, compartilhar captura, Pro com estatísticas/mapa/selo, meta de 60 dias) | aprovado (CHG-017) — Fase A em produção (DEPLOY-001); Fase B mergeada, falta o app 1.2.0. Tasks em `spec/tasks/TASKS-PRD-V1-02.md` |

## Sprint atual
- **SPRINT-008 (tracao)** — PRD-V1-02 / CHG-017: Free visível e sem cota (Fase A, banco + Termos), app 1.2.0 com ranking do mês em todo pesqueiro, compartilhar captura e Pro com estatísticas/mapa/selo (Fase B). Tasks T-12..T-26 + T-28. Ver `spec/sprints/SPRINT-008-tracao.md` · retro parcial `spec/sprints/RETRO-008-tracao.md`.
  - **done (2026-12-09):** T-12 (PR #51 + #57) · T-13 (#54) · T-14 (#52) · T-15 (#50) · **T-16 (DEPLOY-001)** · T-17 (#60) · T-18 (#58) · T-19 (#62; roteiro nativo CA-1/CA-4 no APK preview da 1.2.0) · T-20 (#56) · T-21 (#55) · T-22 (#63) · T-23 (#53) · T-24 (#59)
  - **done (2026-12-09, depois):** T-25 (#66) · T-28 (#67, D-28) · T-26 em parte (#68: versão 1.2.0 + `expo install --fix`; AAB versionCode 17 gerado no EAS)
  - **done (2026-12-18):** T-26 — AAB 1.2.0 (vc17) testado no emulador e enviado à Play (em revisão) · T-27 (60 dias, fora da sprint) começa no dia da publicação
  - **done (2026-12-21):** T-29 — autocompletar a cidade no "Local" (CHG-019, D-29), entra no próximo build do app
- **SPRINT-007 (online-supabase)** — contas reais, regras no banco (RLS/triggers/RPC), feed e ranking entre usuários, exclusão de conta, denúncia, termos, preferências de idioma/moeda. Ver `spec/sprints/SPRINT-007-online-supabase.md`.
- **SPRINT-006 (ui-design-system-android)** — design system v2 em todas as telas, fluxos do MVP no app com dados locais, Expo SDK 58 (targetSdk 36) e Android pronto para a Play (EAS apk/aab, ícones, ficha da loja, política de privacidade). Ver `spec/sprints/SPRINT-006-ui-design-system-android.md`.

## Estado do backend (tudo com teste automatizado)
- **Banco:** Postgres 16 + PostGIS local (Docker, `docker-compose up`); `npm run db:reset` (migrate+seed).
- **Testes:** `npm test` (unidade/domínio) e `npm run test:integration` (contra o DB). ~33 unidade + 22 integração.
- **Features:** auth local (bcrypt+JWT) · registrar captura + desbloqueio Dex + anti-cheat · ranking + denúncia · feed/seguir/curtir · pesqueiros por raio (PostGIS) · gating Free/Pro + assinatura.
- **Supabase (produção):** regras em `supabase/migrations/` (última aplicada: `20261212120900`, DEPLOY-001) com testes SQL em `supabase/tests/` (00–16); Edge Functions `revenuecat-webhook`, `stripe-webhook`, `sync-subscription` e `strip-exif`.
- **CI:** gates (com scan de segredos, que reprova o PR, e `npm audit` informativo) + job `integration` (serviço PostGIS); SonarCloud removido no CHG-018 (ADR-0012). Workflow `keepalive` diário: mantém o Supabase acordado e avisa por e-mail se ele ou o site caírem (BUG-003).

## Historico de sprints
| Sprint | Retro | Resultado | Debitos gerados |
|--------|-------|-----------|-----------------|
| SPRINT-001 (dex-catalogo) | RETRO-001 | ✅ T-04 + T-10 done, merge na main, CI verde | DT-01, DT-02 |
| SPRINT-002 (backend-fundacao) | embutido | ✅ T-02/T-03/T-05 (DB+auth+captura) | DT-03 |
| SPRINT-003 (nucleo-social) | embutido | ✅ T-06/T-07/T-09 (feed/ranking/pesqueiros) | DT-04 |
| SPRINT-004 (monetizacao) | embutido | ✅ T-08 (Free/Pro + assinatura) | DT-05 |
| SPRINT-005 (app-shell) | RETRO-005 | ✅ abas + telas (Feed/Ranking/Dex/Perfil) | DT-06 |
| SPRINT-006 (ui-design-system-android) | RETRO-006 (parcial) | ✅ UI v2 + fluxos + Android/EAS (PR #16) | DT-07, DT-08 |
| SPRINT-007 (online-supabase) | RETRO-007 (parcial) | 🔄 ativa: Supabase + login + social real (BUG-001 resolvido no PR #48; fechamento a decidir) | DT-09, DT-10, DT-11, DT-14..DT-17 |
| SPRINT-008 (tracao) | RETRO-008 (parcial) | 🔄 ativa: Fase A em produção (DEPLOY-001); T-12..T-25 e T-28 done; T-26 enviada à Play em 2026-12-18 (em revisão); BUG-003 (PR #70) | DT-18..DT-24, DT-27, DT-28 |

## Indice de decisoes (ADRs + D-N)
> Toda decisao de arquitetura vira ADR e aparece aqui. Decisoes de produto (D-N) do PRD entram quando relevantes.

| ID | Decisao | Origem | Status |
|----|---------|--------|--------|
| ADR-0001 | Hospedagem Vercel + Supabase (nao AWS) | architect | aceito |
| ADR-0002 | ORM Drizzle | architect | aceito |
| ADR-0003 | Auth Supabase (e-mail+Google+Apple) | architect | aceito |
| ADR-0004 | Pagamentos IAP (RevenueCat) p/ Pro + Stripe p/ listagem | architect | aceito |
| ADR-0005 | B2C sem multi-tenant; isolamento por dono + RLS | architect | aceito |
| ADR-0006 | CI/CD GitHub Actions + SonarCloud + Vercel/EAS | architect | substituído (ADR-0012) |
| ADR-0007 | PostGIS para dados espaciais (raio/mapa) | architect / CHG-002 | aceito |
| ADR-0008 | App direto no Supabase (RLS + RPC); Vercel para web e webhooks | SPRINT-007 / CHG-004 | aceito |
| ADR-0009 | Mapa com MapLibre GL em WebView + OpenFreeMap (sem Google Maps) | CHG-008 | aceito |
| ADR-0010 | Fotos reais das espécies (iNaturalist/Wikimedia, licença livre) servidas pelo site | CHG-009 | aceito |
| ADR-0011 | Limpeza do EXIF/GPS das fotos públicas no servidor (gatilho `objects_strip_exif` → `pg_net` → Edge Function `strip-exif`) — `spec/adr/0011-limpeza-exif-no-servidor.md` | BUG-002 / T-16 | aceito (em produção pelo DEPLOY-001) |
| ADR-0012 | CI sem SonarCloud; site publicado pela integração Git da Vercel (job `deploy` do CI removido) — `spec/adr/0012-ci-sem-sonarcloud.md` | CHG-018 | aceito |
| D-1 | Plataforma React Native + Expo (app nas lojas) | PRD-V1-01 / CHG-001 | vigente |
| D-2 | Identificacao de especie manual na V1 (IA depois) | PRD-V1-01 | vigente |
| D-3 | App trilingue pt/es/en desde a V1 | PRD-V1-01 | vigente |
| D-4 | Escopo V1 amplo, entrega faseada | PRD-V1-01 | vigente |
| D-5 | Login e-mail+senha, Google, Apple | PRD-V1-01 | vigente |
| D-6 | Ranking por tamanho (foto obrigatoria); recortes global/especie/periodo/pais | PRD-V1-01 | vigente |
| D-7 | Social = seguir + curtir, sem comentarios | PRD-V1-01 | vigente |
| D-8 | Marketplace so contato WhatsApp, sem agendamento interno na V1 | PRD-V1-01 | vigente |
| D-9 | ~~Free = 3 capturas/mes isolado~~ → **Free vê feed/ranking com anúncios + até 3 capturas extras por vídeo; Pro = sem anúncios, ilimitado e visível** (CHG-005) → **Free visível e sem cota (anti-spam 20 em 24 h, D-25), sem vídeo recompensado; Pro = sem anúncios + estatísticas + mapa dos pontos + selo** (CHG-017, D-15/D-16/D-19); ~~listagem de pesqueiro paga~~ → **pesqueiro Básico grátis (moderado) + Parceiro pago R$ 79 / US$ 29 por mês, vendido fora do app** (CHG-006) | PRD-V1-01 / CHG-005 / CHG-006 / CHG-017 | vigente |
| D-10 | Online-only na V1 (sem offline/sync) | PRD-V1-01 | vigente |
| D-11 | Catalogo de especies por curadoria posterior | PRD-V1-01 | vigente |
| D-12 | Colecao de especies (Dex/Pokedex) | PRD-V1-01 / CHG-002 | vigente |
| D-13 | Integridade do ranking: tetos por especie + denuncia | PRD-V1-01 / CHG-002 | vigente |
| D-14 | Catalogo regionalizado (regions[] por mercado) | PRD-V1-01 / CHG-002 | vigente |
| D-15 | Free aparece no feed e no ranking (altera D-9) | PRD-V1-02 / CHG-017 | vigente |
| D-16 | Captura sem limite no Free (anti-spam: ver D-25); fim do vídeo recompensado no app 1.2.0 (ver D-26) (altera D-9) | PRD-V1-02 / CHG-017 | vigente |
| D-17 | Ranking do pesqueiro aberto em todo pesqueiro aprovado, padrão "do mês" (altera CHG-007) | PRD-V1-02 / CHG-017 | vigente |
| D-18 | Login continua obrigatório (sem modo visitante) | PRD-V1-02 / CHG-017 | vigente |
| D-19 | Pro = sem anúncios + estatísticas + mapa dos meus pontos + selo | PRD-V1-02 / CHG-017 | vigente |
| D-20 | Compartilhar captura como imagem (WhatsApp/Instagram) com marca e link | PRD-V1-02 / CHG-017 | vigente |
| D-21 | BR, AR e EUA com o mesmo esforço | PRD-V1-02 / CHG-017 | vigente |
| D-22 | Meta de 60 dias: 10 pesqueiros e 50 pescadores com 2+ capturas | PRD-V1-02 / CHG-017 | vigente |
| D-23 | Preços do Pro e do Parceiro mantidos | PRD-V1-02 / CHG-017 | vigente |
| D-24 | Congelar recursos fora do PRD-V1-02 até ler a meta | PRD-V1-02 / CHG-017 | a confirmar |
| D-25 | Anti-spam: no máximo 20 capturas em janela móvel de 24 h (Free e Pro), no servidor (`daily_limit_reached`) | PRD-V1-02 / CHG-017 · SPRINT-008 (T-13) | vigente |
| D-26 | `claim_ad_reward` continua gravando para os apps 1.0/1.1 (até 3/mês, 30 s; Pro recebe 0) para o vídeo não prometer e não entregar (política do AdMob); sem efeito na validação do servidor; some do app na 1.2.0 | PRD-V1-02 / CHG-017 · SPRINT-008 (T-13, revisão do PR #54) | vigente |
| D-27 | Foto de captura com "Local privado" escondida dos outros no feed na primeira hora (65 min pela criação do objeto) — mitigação da janela da CDN até o app limpar o EXIF no aparelho | PRD-V1-02 / CHG-017 · SPRINT-008 (BUG-002, PR #64) | vigente (temporária, até DT-20) |
| D-28 | T-28 aprovada pelo fundador: localização opcional da captura + vara/molinete/linha no registro e na edição | PRD-V1-02 / CHG-017 · SPRINT-008 | vigente (em andamento) |
| D-29 | Autocompletar a cidade no "Local" da captura (BR/AR/US, listas oficiais IBGE/Georef/Census servidas pelo site); exceção do fundador ao D-24 | PRD-V1-02 / CHG-019 · SPRINT-008 (T-29) | vigente |

## Bugs
**Em aberto:** nenhum.

**Resolvidos:**
- BUG-005: Coleção (Dex) virava faixas vazias no celular do primeiro usuário — células sem largura (origem: SPRINT-006 / CHG-009 · alta) → corrigido no código em 2026-12-21 (largura explícita por célula + banner com altura máxima); entra no próximo build — `spec/bugs/BUG-005-colecao-celulas-encolhidas.md`
- BUG-006: "Adicionar foto" parecia botão mas não fazia nada (origem: SPRINT-006 · média) → corrigido no código em 2026-12-21 (o quadro da foto abre câmera/galeria; saem os dois botões); entra no próximo build — `spec/bugs/BUG-006-adicionar-foto-nao-toca.md`
- BUG-004: preenchimento automático do Android punha o nome da conta na vara e no molinete do registro (origem: SPRINT-008 / T-28 · baixa) → corrigido no código em 2026-12-18 (`autoComplete="off"` nos campos de equipamento); entra no próximo build do app — `spec/bugs/BUG-004-autofill-equipamento.md`
- BUG-003: Supabase (plano Free) pausado por inatividade derrubou app e site inteiros (origem: SPRINT-007 / CHG-004 / ADR-0008 · crítica) → **resolvido em 2026-12-18**: projeto reativado pela Management API e keep-alive diário no GitHub Actions (PR #70); decisão do plano Pro no DT-27 — `spec/bugs/BUG-003-supabase-pausado.md`
- BUG-002: fotos no bucket público podiam levar o GPS do EXIF — fotos antigas do site e todas do app Android (origem: SPRINT-007 / CHG-004 · alta) → **resolvido no servidor** em SPRINT-008 (fix/exif-gps-servidor PR #61 + fix/foto-privada-cdn PR #64, ADR-0011, em produção pelo DEPLOY-001 em 2026-12-09). Próximo passo: limpeza no aparelho no app 1.2.0 (DT-20) e retentativa no servidor (DT-19) — `spec/bugs/BUG-002-exif-gps-foto-publica.md`
- BUG-001: no site, salvar captura com foto real não envia e fica carregando (corrigido em SPRINT-007 · fix/foto-site-nao-envia · PR #48, mergeado em 2026-12-09) — `spec/bugs/BUG-001-foto-site-nao-envia.md`

## Debitos tecnicos
| ID | Descricao | Origem | Prioridade |
|----|-----------|--------|-----------|
| DT-01 | Sem testes de UI (componente/e2e) das telas RN | SPRINT-001 | media |
| DT-02 | ✅ Encerrado no CHG-018: o job `deploy` do CI (falhou nas 14 vezes que rodou) saiu; o site é publicado pela integração Git da Vercel | SPRINT-001 | — |
| DT-03 | ✅ RLS por auth.uid() no Postgres — feito na SPRINT-007 | SPRINT-002 | — |
| DT-04 | ✅ Acesso a dados via RLS + RPC no Supabase (ADR-0008) — SPRINT-007 | SPRINT-003 | — |
| DT-05 | Adapters RevenueCat/Stripe + checkout real | SPRINT-004 | alta |
| DT-06 | ✅ UI dos fluxos — pesqueiros feitos no CHG-006 (busca, ficha, cadastro do dono, moderação) | SPRINT-003/004 | — |
| DT-07 | ✅ Cobrança real validada ponta a ponta em 2026-12-18: compra de teste (testador de licença) no app 1.1.0 instalado da Play → RevenueCat → webhook (a renovação automática das 19:05 UTC gravou o evento sozinha) → Supabase → selo PRO no app | SPRINT-006 | — |
| DT-08 | ✅ Feed/ranking reais (sem exemplos locais) — SPRINT-007 | SPRINT-006 | — |
| DT-09 | SMTP próprio (confirmação de cadastro, esqueci a senha) | SPRINT-007 | alta |
| DT-10 | ✅ Seguir pescadores — feito no CHG-011 (perfil público + aba Seguindo) | SPRINT-007 | — |
| DT-11 | Login com Google ✅ no código (CHG-012) e marca "fishingdex" verificada e publicada no Google Auth Platform (2026-12-09); Apple quando houver app iOS | SPRINT-007 | media |
| DT-12 | ✅ Checkout automático do Parceiro (Stripe) — feito no CHG-015; falta configurar a conta | CHG-006 | — |
| DT-13 | ✅ Ranking por pesqueiro (captura marcada no pesqueiro) — feito no CHG-007 | CHG-006 | — |
| DT-14 | Timeout libera o botão mas não cancela a requisição; idempotência da captura com id gerado no cliente (23505/409 como sucesso) | BUG-001 / PR #48 | media |
| DT-15 | `editCatch` sem timeout no update (no erro ele apaga a foto nova; com timeout poderia apagar a de um update que gravou) | BUG-001 / PR #48 | baixa |
| DT-16 | ✅ Encerrado no CHG-018: SonarCloud removido do pipeline por decisão do fundador (o 403 vinha do `SONAR_TOKEN` inválido e do projeto apagado na organização) | CI / PR #45 | — |
| DT-17 | Erros de salvar (unknown, timeouts, photo_*) não vão para o Sentry | BUG-001 / PR #48 | media |
| DT-18 | Atualizar Zod para ^4.6.7 (alerta do `npm audit`); hoje só valida a resposta da própria RPC | SPRINT-008 | baixa |
| DT-19 | EXIF: retentativa da limpeza no servidor (o `pg_net` não repete) — pg_cron horário ou `strip-exif-existing.mjs --since` depois de cada release | BUG-002 / DEPLOY-001 | media |
| DT-20 | EXIF: limpar a foto no aparelho no app 1.2.0 (fecha a janela da CDN e o GPS de captura pública; depois disso o D-27 pode sair) | BUG-002 / DEPLOY-001 | alta |
| DT-21 | Hook de pre-push do harness roda os gates no repositório principal e não no worktree (EPERM/EEXIST em `dist/` com worktrees paralelos) | SPRINT-008 | media |
| DT-22 | `spec/monetization.md` (linha do Free: "3 capturas/mês, isolado") e `docs/release/admob-setup.md` (diz que o Free não aparece no feed) desatualizados frente ao CHG-017 | CHG-017 / SPRINT-008 | media |
| DT-23 | ✅ `npx expo install --fix` feito na release 1.2.0 (PR #68) | SPRINT-008 / T-26 | — |
| DT-25 | **Google Play — DEX (prazo 15/02/2027):** apps com > 10 MB de DEX precisam de ≥ 25% de otimização (R8). O build saía sem R8; ligado `enableMinifyInReleaseBuilds` + `enableShrinkResourcesInReleaseBuilds` (expo-build-properties) para a 1.2.1 — testar APK de prévia no emulador (anúncio, compra, login Google, Sentry, mapa, compartilhar) e conferir o tamanho do DEX no Explorador de pacotes da Play | Developer update Google Play (2026-12-09) | alta |
| DT-26 | **Google Play — memória (prazo 15/02/2027):** RSS anônimo + swap e memória de bitmap abaixo do P90. Acompanhar Android vitals depois da 1.2.0; suspeitos: fotos do feed, mapa (WebView) e o card de compartilhar | Developer update Google Play (2026-12-09) | média |
| DT-24 | `log_catch_share` recusa captura privada alheia que o feed mostra — decidir antes de levar o botão de compartilhar para capturas alheias | T-14 / T-19 | baixa |
| DT-27 | Supabase no plano Free pausa por inatividade (BUG-003): o keep-alive evita a pausa, mas sem backup diário nem SLA. Decidir o Pro (US$ 25/mês) antes de haver assinantes | BUG-003 | alta |
| DT-28 | ✅ `www.fishingdex.app` adicionado ao projeto da Vercel em 2026-12-18 com redirecionamento 308 para `fishingdex.app` (sem a opção "raiz → www", que quebraria `app-ads.txt`, links da Play e OAuth) | BUG-003 (verificação) | — |
| DT-29 | `npm audit`: 5 CVEs críticos em ferramentas de desenvolvimento (não vão para o app nem para o site): vitest 1.6, vite, tinypool e coverage-v8 saem com o vitest 5.x; o `cross-spawn` 7.0.6 (via eslint, `@expo/cli` e vitest) sai com `npm audit fix`, sem quebra. A P6 da constitution pede deps sem CVE crítico | CHG-018 (verificação) | media |
| DT-30 | Sem análise estática de segurança (SAST) depois do CHG-018: o CodeQL (default setup) é grátis em repositório público e liga em Settings → Code security, sem conta externa — decidir com o fundador | CHG-018 (revisão) | media |
| DT-31 | `main` sem proteção: o merge não exige o CI verde e a Vercel publica produção no merge. Tornar `gates` e `integration` checks obrigatórios (Settings → Rules) | CHG-018 (revisão) | media |
| DT-32 | `sync-subscription` apaga o `last_event_id` gravado pelo webhook (`saveSubscription` sem `eventId` grava `null`): perde o rastro do último evento da RevenueCat, sem efeito no plano. Gravar o campo só quando houver evento | Compra de teste (2026-12-18) | baixa |
| DT-33 | Contas externas pendentes do dono: Vercel com endereço de cobrança incompleto (a renovação do domínio `fishingdex.app`, comprado lá, depende dele) e 2FA obrigatório até 2027-01-20; AdMob vinculado à ficha da Play em 2026-12-18, em revisão (2–3 dias; veiculação limitada até lá) | Verificação de produção (2026-12-18) | alta |
| DT-34 | A Play recomenda "otimização do R8" para a versão 14 (Produção › Painel da versão): o R8 roda (encolhe e ofusca), mas a otimização pode estar desligada por alguma regra de biblioteca (`-dontoptimize`). Investigar no build e decidir o PR #69 (que partiu da premissa de "R8 desligado"); prazo da Google para DEX > 10 MB: 2027-02-15 | Play Console (2026-12-18) | alta |
| DT-35 | `fishery-edit-screen` (cadastro de pesqueiro) ainda usa os botões "Tirar foto" e "Galeria"; levar para o padrão do registro (tocar na foto abre a escolha, BUG-006) | Revisão do PR #76 | baixa |
| DT-36 | Autocompletar da cidade (T-29): conferir no APK do próximo build se o teclado esconde a lista de sugestões (fica abaixo do campo; a tela só rola até o campo) e, se esconder, rolar a tela até a lista ou mostrá-la acima | Revisão do PR #79 | media |

## Deploys
| Deploy | Data | Ambiente | Commit | Resultado |
|--------|------|----------|--------|-----------|
| [DEPLOY-001](deploys/DEPLOY-001-release-fase-a.md) | 2026-12-09 | producao | `507b566` | ok — release da Fase A (T-16): 9 migrations, `strip-exif` + Vault, limpeza das fotos existentes, 4 contas internas, Termos/Privacidade no site |

## Load tests
| Teste | Data | Ambiente | p95 | RPS | Erro % | Metas batidas |
|-------|------|----------|-----|-----|--------|---------------|
| — | nenhum registrado | | | | | |

## Emendas (change requests)
| ID | Artefato alterado | Motivo | Impacto |
|----|-------------------|--------|---------|
| CHG-001 | constitution (P4/P5/P12/aditivos) | Stack de UI/deploy: Next.js web -> React Native + Expo (app nas lojas) | Sem tasks reabertas (Fase 2); Fase 4 nasce com stack Expo. Ver `spec/changes/CHG-001-*.md` |
| CHG-002 | PRD-V1-01 (D-12/D-13/D-14) + architecture + ADR-0007 | Dex, integridade do ranking (anti "mentira de pescador"), catálogo regionalizado, PostGIS | Backlog da Fase 6 cobre; refletido no scaffold. Ver `spec/changes/CHG-002-*.md` |
| CHG-005 | PRD-V1-01 (D-9) + monetization | Modelo híbrido: anúncios AdMob no Free + Pro sem anúncios | Migration `hybrid_ads`, slice `features/ads`; Play: contém anúncios + Data safety. Ver `spec/changes/CHG-005-*.md` |
| CHG-008 | design system (navegação) + CHG-006 + ADR-0009 | Aba Pesqueiros (5 abas + Registrar no centro) com Lista/Mapa e prévia do mapa na ficha | `shared/map` (react-native-webview), rota `(tabs)/fisheries`, build novo. Ver `spec/changes/CHG-008-*.md` |
| CHG-009 | design system (Coleção) + dex_unlocks + ADR-0010 | Coleção com nome e foto real (cinza bloqueada, colorida desbloqueada) e capa à escolha (foto da espécie ou captura própria) | migration `dex_cover` + RPC `set_dex_cover`, `public/species-photos`, build 1.1.0. Ver `spec/changes/CHG-009-*.md` |
| CHG-010 | PRD (diário) + design system + catches | Editar e excluir a própria captura (tela "Sua captura"; edição com as mesmas regras do registro; exclusão leva a foto) | migration `catch_edit` (grant update por coluna + triggers), rota `catch/[id]`, build novo. Ver `spec/changes/CHG-010-*.md` |
| CHG-011 | PRD (social) + design system + users/user_blocks | Perfil público, seguir (aba Seguindo), bloquear e moderação de capturas (apagar, liberar, banir) | migration `social_moderation`, rotas `u/[id]` e `admin-catches`, build novo. Ver `spec/changes/CHG-011-*.md` |
| CHG-012 | PRD (conta) + ADR-0003 | Esqueci minha senha (código de 6 dígitos) e Continuar com Google (Android nativo, site OAuth) | dependência @react-native-google-signin, SMTP próprio + OAuth do Google (docs/release/auth-setup.md), build novo. Ver `spec/changes/CHG-012-*.md` |
| CHG-013 | constitution (observabilidade) + Privacidade | Relatório de travamentos (Sentry), ligado só com DSN no build | @sentry/react-native, build novo. Ver `spec/changes/CHG-013-*.md` |
| CHG-014 | PRD (engajamento) + modelo de dados + Privacidade | Notificações push: curtida, seguidor, passou no ranking, pesqueiro aprovado; liga/desliga no Perfil | migration `push_notifications` (pg_net → Expo Push), expo-notifications, FCM (docs/release/push-e-travamentos.md), build novo. Ver `spec/changes/CHG-014-*.md` |
| CHG-015 | CHG-006 + monetização B2B + ADR-0004 | Plano Parceiro assinado pelo site (Stripe) e ativado/renovado sozinho pelo webhook | migration `partner_billing`, função `stripe-webhook`, links públicos (docs/release/parceiro-stripe.md). Ver `spec/changes/CHG-015-*.md` |
| CHG-016 | CHG-001 + ADR-0004 + D-5 | Preparo do iPhone: config iOS, Entrar com Apple, cobrança App Store (RevenueCat) e AdMob iOS | expo-apple-authentication; falta conta Apple (docs/release/ios.md). Ver `spec/changes/CHG-016-*.md` |
| CHG-017 | PRD-V1-01 (D-9, RF-7) + CHG-005 + CHG-007 + monetization | PRD-V1-02 (tração): Free visível e sem cota, ranking do pesqueiro aberto, compartilhar captura, Pro com estatísticas/mapa/selo, painel de tração | Fase A (banco + Termos/Privacidade, vale para os apps publicados) e Fase B (app 1.2.0). Tasks em `spec/tasks/TASKS-PRD-V1-02.md`. **Impacto real (2026-12-09):** Fase A em produção pelo DEPLOY-001 (9 migrations, 4 contas internas, Termos/Privacidade no site); T-17..T-24 mergeadas para o 1.2.0; pré-requisito novo BUG-002 → ADR-0011 (PR #61) + mitigação da CDN (PR #64); decisões D-25..D-28 na execução (D-26 corrige o "ad_rewards sem uso"; D-28 acrescenta a T-28); DT-18..DT-24. Ver `spec/changes/CHG-017-*.md` |
| CHG-018 | ADR-0006 (substituído pelo ADR-0012) + architecture (CI/CD) | Fundador não quer o SonarCloud (403 desde o PR #45); o job `deploy` do CI, que só falhava, sai junto | Sem tasks nem fases reabertas; DT-16 e DT-02 encerrados, DT-29..DT-31 novos; CI = gates (com scan de segredos) + integração; site pela integração Git da Vercel. Ver `spec/changes/CHG-018-remover-sonarcloud.md` |
| CHG-019 | PRD-V1-02 (D-24) + registro de captura | Pedido do primeiro pescador: sugerir a cidade enquanto digita o "Local" | Nova T-29; sem banco nem servidor; listas em `public/places` servidas pelo site; app no próximo build. Ver `spec/changes/CHG-019-autocompletar-cidade.md` |
| CHG-007 | PRD-V1-01 (RF-6, D-6) + CHG-006 | Ranking por pesqueiro (captura marcada no pesqueiro, benefício do Parceiro) + denúncia de pesqueiro (UGC) + links legais em fishingdex.app | Migration `fishery_ranking_reports`; seletor de pesqueiro no registro. Ver `spec/changes/CHG-007-*.md` |
| CHG-006 | PRD-V1-01 (RF-6, D-9) + monetization + ADR-0004 | Pesqueiros: pesque-pague/esportiva/camping, Básico grátis + Parceiro pago (fora do app), moderação | Migration `fisheries_marketplace` (corrige ativação sem pagar), slices `fishery*`, `expo-location` (build 1.1 + Segurança dos dados). Ver `spec/changes/CHG-006-*.md` |
| CHG-004 | architecture (camada de API) + ADR-0008 | App online direto no Supabase; feed da comunidade Pro; moderação; exclusão de conta | DT-03/04/08 resolvidos; DT-09/10/11 novos. Ver `spec/changes/CHG-004-*.md` |
| CHG-003 | design-tokens (aditivo) + versão do Expo | Design system v2 (Claude Design) + SDK 58 para a Play (targetSdk 36) | Sem tasks reabertas; DT-07/DT-08 novos. Ver `spec/changes/CHG-003-*.md` |

## Logbook (resumo acumulado)
> Detalhe por interacao em `spec/logbook/`. Aqui so o agregado, para o TCC.

| Metrica | Acumulado |
|---------|-----------|
| Interacoes registradas | 2 |
| Tokens de entrada | 0 (não medidos) |
| Tokens de saida | 0 (não medidos) |
| Custo (USD) | 0.00 (não medido) |
| Tempo total | 0h55 |

> Em atraso: as tasks T-12..T-24, o DEPLOY-001 e a consolidação da doc da SPRINT-008 ainda não têm linha em `spec/logbook/logbook.csv`.

## Experimentos (vibe coding x SDD)
| ID | Feature | Vencedor | Link |
|----|---------|----------|------|
| — | nenhum registrado | | |
