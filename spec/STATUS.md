# STATUS — fishingdex

> **Fonte da verdade** do estado atual, do comeco ao fim do projeto.
> Toda skill atualiza este arquivo ao concluir (ver `reference/documentation-standards.md`).
> Fase atual: loop de entrega (SPRINT-007) · Ultima atualizacao: 2026-11-27

<!-- AUTO:START — gerado por scripts/render-status.mjs; nao editar a mao -->
**Fase atual:** loop · **Proximo:** rode sdd-sprint / sdd-implement
**Profile:** billing=true · cloud=none · markets=USD/BRL

| Indicador | Valor |
|-----------|-------|
| PRDs | 2 |
| Sprints | 8 |
| Bugs em aberto | 1 |
| Deploys | 0 |
| Load tests | 0 |
| Emendas (CHG) | 6 |
| Logbook — interacoes | 2 |
| Logbook — custo USD | 0 |
| Logbook — tempo (min) | 55 |
<!-- AUTO:END -->

## Resumo executivo
- **Fase atual:** loop de entrega — SPRINT-007 (online-supabase)
- **Proximo passo:** testar o APK online no emulador, subir o AAB no teste interno/fechado da Play. Depois: Play Billing via RevenueCat (DT-07) e SMTP próprio (DT-09) antes da produção.
- **Online:** Supabase `fishingdex` (`mfikwhzvkwdthfraghad`, sa-east-1) — Auth, Postgres com RLS, Storage. Ver ADR-0008.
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
- **Infra do trabalho:** repo GitHub + pipeline GitHub Actions (gates) + SonarCloud (scanner) verdes; deploy Vercel não-bloqueante (pendência: escopo do token — ver `docs/ci/sonarcloud-setup.md`).

## PRDs
| PRD | Titulo | Status |
|-----|--------|--------|
| PRD-V1-01 | fishingdex MVP (diario + ranking + marketplace) | aprovado (emendado por CHG-017) |
| PRD-V1-02 | Tração — abrir o app para a comunidade (Free visível e sem limite, ranking do mês no pesqueiro, compartilhar captura, Pro com estatísticas/mapa/selo, meta de 60 dias) | aprovado (CHG-017) — tasks em `spec/tasks/TASKS-PRD-V1-02.md` |

## Sprint atual
- **SPRINT-008 (tracao)** — PRD-V1-02 / CHG-017: Free visível e sem cota (Fase A, banco + Termos), app 1.2.0 com ranking do mês em todo pesqueiro, compartilhar captura e Pro com estatísticas/mapa/selo (Fase B). Tasks T-12..T-26. Ver `spec/sprints/SPRINT-008-tracao.md`.
- **SPRINT-007 (online-supabase)** — contas reais, regras no banco (RLS/triggers/RPC), feed e ranking entre usuários, exclusão de conta, denúncia, termos, preferências de idioma/moeda. Ver `spec/sprints/SPRINT-007-online-supabase.md`.
- **SPRINT-006 (ui-design-system-android)** — design system v2 em todas as telas, fluxos do MVP no app com dados locais, Expo SDK 58 (targetSdk 36) e Android pronto para a Play (EAS apk/aab, ícones, ficha da loja, política de privacidade). Ver `spec/sprints/SPRINT-006-ui-design-system-android.md`.

## Estado do backend (tudo com teste automatizado)
- **Banco:** Postgres 16 + PostGIS local (Docker, `docker-compose up`); `npm run db:reset` (migrate+seed).
- **Testes:** `npm test` (unidade/domínio) e `npm run test:integration` (contra o DB). ~33 unidade + 22 integração.
- **Features:** auth local (bcrypt+JWT) · registrar captura + desbloqueio Dex + anti-cheat · ranking + denúncia · feed/seguir/curtir · pesqueiros por raio (PostGIS) · gating Free/Pro + assinatura.
- **CI:** gates + job `integration` (serviço PostGIS) + SonarCloud, todos verdes.

## Historico de sprints
| Sprint | Retro | Resultado | Debitos gerados |
|--------|-------|-----------|-----------------|
| SPRINT-001 (dex-catalogo) | RETRO-001 | ✅ T-04 + T-10 done, merge na main, CI verde | DT-01, DT-02 |
| SPRINT-002 (backend-fundacao) | embutido | ✅ T-02/T-03/T-05 (DB+auth+captura) | DT-03 |
| SPRINT-003 (nucleo-social) | embutido | ✅ T-06/T-07/T-09 (feed/ranking/pesqueiros) | DT-04 |
| SPRINT-004 (monetizacao) | embutido | ✅ T-08 (Free/Pro + assinatura) | DT-05 |
| SPRINT-005 (app-shell) | RETRO-005 | ✅ abas + telas (Feed/Ranking/Dex/Perfil) | DT-06 |
| SPRINT-006 (ui-design-system-android) | RETRO-006 (parcial) | ✅ UI v2 + fluxos + Android/EAS (PR #16) | DT-07, DT-08 |
| SPRINT-007 (online-supabase) | RETRO-007 (parcial) | 🔄 ativa: Supabase + login + social real | DT-09, DT-10, DT-11 |

## Indice de decisoes (ADRs + D-N)
> Toda decisao de arquitetura vira ADR e aparece aqui. Decisoes de produto (D-N) do PRD entram quando relevantes.

| ID | Decisao | Origem | Status |
|----|---------|--------|--------|
| ADR-0001 | Hospedagem Vercel + Supabase (nao AWS) | architect | aceito |
| ADR-0002 | ORM Drizzle | architect | aceito |
| ADR-0003 | Auth Supabase (e-mail+Google+Apple) | architect | aceito |
| ADR-0004 | Pagamentos IAP (RevenueCat) p/ Pro + Stripe p/ listagem | architect | aceito |
| ADR-0005 | B2C sem multi-tenant; isolamento por dono + RLS | architect | aceito |
| ADR-0006 | CI/CD GitHub Actions + SonarCloud + Vercel/EAS | architect | aceito |
| ADR-0007 | PostGIS para dados espaciais (raio/mapa) | architect / CHG-002 | aceito |
| ADR-0008 | App direto no Supabase (RLS + RPC); Vercel para web e webhooks | SPRINT-007 / CHG-004 | aceito |
| ADR-0009 | Mapa com MapLibre GL em WebView + OpenFreeMap (sem Google Maps) | CHG-008 | aceito |
| ADR-0010 | Fotos reais das espécies (iNaturalist/Wikimedia, licença livre) servidas pelo site | CHG-009 | aceito |
| D-1 | Plataforma React Native + Expo (app nas lojas) | PRD-V1-01 / CHG-001 | vigente |
| D-2 | Identificacao de especie manual na V1 (IA depois) | PRD-V1-01 | vigente |
| D-3 | App trilingue pt/es/en desde a V1 | PRD-V1-01 | vigente |
| D-4 | Escopo V1 amplo, entrega faseada | PRD-V1-01 | vigente |
| D-5 | Login e-mail+senha, Google, Apple | PRD-V1-01 | vigente |
| D-6 | Ranking por tamanho (foto obrigatoria); recortes global/especie/periodo/pais | PRD-V1-01 | vigente |
| D-7 | Social = seguir + curtir, sem comentarios | PRD-V1-01 | vigente |
| D-8 | Marketplace so contato WhatsApp, sem agendamento interno na V1 | PRD-V1-01 | vigente |
| D-9 | ~~Free = 3 capturas/mes isolado~~ → **Free vê feed/ranking com anúncios + até 3 capturas extras por vídeo; Pro = sem anúncios, ilimitado e visível** (CHG-005) → **Free visível e sem cota (anti-spam 20/dia), sem vídeo recompensado; Pro = sem anúncios + estatísticas + mapa dos pontos + selo** (CHG-017, D-15/D-16/D-19); ~~listagem de pesqueiro paga~~ → **pesqueiro Básico grátis (moderado) + Parceiro pago R$ 79 / US$ 29 por mês, vendido fora do app** (CHG-006) | PRD-V1-01 / CHG-005 / CHG-006 / CHG-017 | vigente |
| D-10 | Online-only na V1 (sem offline/sync) | PRD-V1-01 | vigente |
| D-11 | Catalogo de especies por curadoria posterior | PRD-V1-01 | vigente |
| D-12 | Colecao de especies (Dex/Pokedex) | PRD-V1-01 / CHG-002 | vigente |
| D-13 | Integridade do ranking: tetos por especie + denuncia | PRD-V1-01 / CHG-002 | vigente |
| D-14 | Catalogo regionalizado (regions[] por mercado) | PRD-V1-01 / CHG-002 | vigente |
| D-15 | Free aparece no feed e no ranking (altera D-9) | PRD-V1-02 / CHG-017 | vigente |
| D-16 | Captura sem limite no Free (anti-spam 20/dia); fim do vídeo recompensado (altera D-9) | PRD-V1-02 / CHG-017 | vigente |
| D-17 | Ranking do pesqueiro aberto em todo pesqueiro aprovado, padrão "do mês" (altera CHG-007) | PRD-V1-02 / CHG-017 | vigente |
| D-18 | Login continua obrigatório (sem modo visitante) | PRD-V1-02 / CHG-017 | vigente |
| D-19 | Pro = sem anúncios + estatísticas + mapa dos meus pontos + selo | PRD-V1-02 / CHG-017 | vigente |
| D-20 | Compartilhar captura como imagem (WhatsApp/Instagram) com marca e link | PRD-V1-02 / CHG-017 | vigente |
| D-21 | BR, AR e EUA com o mesmo esforço | PRD-V1-02 / CHG-017 | vigente |
| D-22 | Meta de 60 dias: 10 pesqueiros e 50 pescadores com 2+ capturas | PRD-V1-02 / CHG-017 | vigente |
| D-23 | Preços do Pro e do Parceiro mantidos | PRD-V1-02 / CHG-017 | vigente |
| D-24 | Congelar recursos fora do PRD-V1-02 até ler a meta | PRD-V1-02 / CHG-017 | a confirmar |

## Bugs
**Em aberto:**
- BUG-002: fotos no bucket público podem levar o GPS do EXIF — fotos antigas do site e todas do app Android (origem: SPRINT-007 / CHG-004 · alta) — `spec/bugs/BUG-002-exif-gps-foto-publica.md`

**Resolvidos:**
- BUG-001: no site, salvar captura com foto real não envia e fica carregando (corrigido em SPRINT-007 · fix/foto-site-nao-envia · PR #48) — `spec/bugs/BUG-001-foto-site-nao-envia.md`

## Debitos tecnicos
| ID | Descricao | Origem | Prioridade |
|----|-----------|--------|-----------|
| DT-01 | Sem testes de UI (componente/e2e) das telas RN | SPRINT-001 | media |
| DT-02 | Deploy Vercel não-bloqueante (token sem escopo do time) | SPRINT-001 | media |
| DT-03 | ✅ RLS por auth.uid() no Postgres — feito na SPRINT-007 | SPRINT-002 | — |
| DT-04 | ✅ Acesso a dados via RLS + RPC no Supabase (ADR-0008) — SPRINT-007 | SPRINT-003 | — |
| DT-05 | Adapters RevenueCat/Stripe + checkout real | SPRINT-004 | alta |
| DT-06 | ✅ UI dos fluxos — pesqueiros feitos no CHG-006 (busca, ficha, cadastro do dono, moderação) | SPRINT-003/004 | — |
| DT-07 | Cobrança real: **código pronto** (RevenueCat no app + webhook/sync no Supabase); falta configurar Play Console + RevenueCat (`docs/release/revenuecat-setup.md`) e desligar a demo | SPRINT-006 | alta |
| DT-08 | ✅ Feed/ranking reais (sem exemplos locais) — SPRINT-007 | SPRINT-006 | — |
| DT-09 | SMTP próprio (confirmação de cadastro, esqueci a senha) | SPRINT-007 | alta |
| DT-10 | ✅ Seguir pescadores — feito no CHG-011 (perfil público + aba Seguindo) | SPRINT-007 | — |
| DT-11 | Login com Google ✅ no código (CHG-012; falta configurar OAuth); Apple quando houver app iOS | SPRINT-007 | media |
| DT-12 | ✅ Checkout automático do Parceiro (Stripe) — feito no CHG-015; falta configurar a conta | CHG-006 | — |
| DT-13 | ✅ Ranking por pesqueiro (captura marcada no pesqueiro) — feito no CHG-007 | CHG-006 | — |
| DT-14 | Timeout libera o botão mas não cancela a requisição; idempotência da captura com id gerado no cliente (23505/409 como sucesso) | BUG-001 / PR #48 | media |
| DT-15 | `editCatch` sem timeout no update (no erro ele apaga a foto nova; com timeout poderia apagar a de um update que gravou) | BUG-001 / PR #48 | baixa |
| DT-16 | SonarCloud responde 403 (SONAR_TOKEN/permissão): job `security` vermelho e `deploy` do CI pulado desde o PR #45 | CI / PR #45 | alta |
| DT-17 | Erros de salvar (unknown, timeouts, photo_*) não vão para o Sentry | BUG-001 / PR #48 | media |

## Deploys
| Deploy | Data | Ambiente | Commit | Resultado |
|--------|------|----------|--------|-----------|
| DEPLOY-001 | <ISO> | staging / producao | <sha> | ok / rollback |

## Load tests
| Teste | Data | Ambiente | p95 | RPS | Erro % | Metas batidas |
|-------|------|----------|-----|-----|--------|---------------|
| LOAD-001 | <ISO> | staging | | | | sim / nao |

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
| CHG-017 | PRD-V1-01 (D-9, RF-7) + CHG-005 + CHG-007 + monetization | PRD-V1-02 (tração): Free visível e sem cota, ranking do pesqueiro aberto, compartilhar captura, Pro com estatísticas/mapa/selo, painel de tração | Fase A (banco + Termos/Privacidade, vale para os apps publicados) e Fase B (app 1.2.0). Tasks em `spec/tasks/TASKS-PRD-V1-02.md`. Ver `spec/changes/CHG-017-*.md` |
| CHG-007 | PRD-V1-01 (RF-6, D-6) + CHG-006 | Ranking por pesqueiro (captura marcada no pesqueiro, benefício do Parceiro) + denúncia de pesqueiro (UGC) + links legais em fishingdex.app | Migration `fishery_ranking_reports`; seletor de pesqueiro no registro. Ver `spec/changes/CHG-007-*.md` |
| CHG-006 | PRD-V1-01 (RF-6, D-9) + monetization + ADR-0004 | Pesqueiros: pesque-pague/esportiva/camping, Básico grátis + Parceiro pago (fora do app), moderação | Migration `fisheries_marketplace` (corrige ativação sem pagar), slices `fishery*`, `expo-location` (build 1.1 + Segurança dos dados). Ver `spec/changes/CHG-006-*.md` |
| CHG-004 | architecture (camada de API) + ADR-0008 | App online direto no Supabase; feed da comunidade Pro; moderação; exclusão de conta | DT-03/04/08 resolvidos; DT-09/10/11 novos. Ver `spec/changes/CHG-004-*.md` |
| CHG-003 | design-tokens (aditivo) + versão do Expo | Design system v2 (Claude Design) + SDK 58 para a Play (targetSdk 36) | Sem tasks reabertas; DT-07/DT-08 novos. Ver `spec/changes/CHG-003-*.md` |

## Logbook (resumo acumulado)
> Detalhe por interacao em `spec/logbook/`. Aqui so o agregado, para o TCC.

| Metrica | Acumulado |
|---------|-----------|
| Interacoes registradas | 0 |
| Tokens de entrada | 0 |
| Tokens de saida | 0 |
| Custo (USD) | 0.00 |
| Tempo total | 0h00 |

## Experimentos (vibe coding x SDD)
| ID | Feature | Vencedor | Link |
|----|---------|----------|------|
| EXP-001 | ... | vibe / SDD / empate | spec/experiments/EXP-001-*.md |
