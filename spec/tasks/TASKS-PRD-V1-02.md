# TASKS-PRD-V1-02: Tração — abrir o app para a comunidade

> Quebra do PRD-V1-02 (aprovado, emenda CHG-017) em tasks executáveis. Fatias verticais; ordem
> Banco → Backend → Frontend dentro de cada fatia (cada fatia = uma slice FSD, ver `CLAUDE.md`).
> Stack: Expo (RN) + Supabase direto (RLS + RPC, ADR-0008) + Vercel (site). Numeração continua a
> do PRD-V1-01 (T-01..T-11) para os ids serem únicos no projeto.

## Convenção (bloco de metadados por task)
```
### [T-NN] <título>
- estado: todo | doing | done | blocked
- camada: DB | Back | Front | Full | Site | Ops
- estimativa: P/M/G
- depende_de: [T-..]
- branch: feature/<slug> | fix/<slug>
- criterios_de_aceite (CA-N rastreável até o teste):
  - [ ] CA-N: ...
- teste: cada CA-N vira um teste cujo título começa com "CA-N:" (Vitest no domínio/RN, pgTAP/SQL em
  supabase/tests para regras do banco); fluxo de receita marca @receita.
- DoD: build verde + todo CA-N coberto por teste que passa + (se UI) usa design system + local verde
  + doc gate + PR merge na main
```

## Regras comuns a todas as tasks
- **Migrations aditivas** (RNF-7): `create or replace` / colunas novas com default; nada de `drop`
  que quebre as versões 11 e 16 já publicadas. Uma migration por task, com timestamp próprio
  (`2026121212NNNN_*.sql`, sem colidir com outra task). **Nunca aplicar em produção dentro da
  task** — a aplicação é na task de release, com `supabase db push --remote --dry-run` antes.
- **Local privado nunca vaza** (RNF-4): nem no feed/ranking de outros, nem no card, nem em mapa
  alheio.
- **Textos novos em pt/es/en** (`src/shared/i18n/messages.ts`); avisos com `showAlert`/
  `confirmAction` de `@/shared/device` (BUG-001), nunca `Alert` direto.

---

## Milestone M0 — Walking skeleton
Já existe: app em produção (versões 11 e 16), Supabase com RLS, site na Vercel (T-01..T-11 do
PRD-V1-01). Nenhuma task nova.

## Milestone M1 — Fase A: só banco e site (vale para os apps já publicados, sem build)

### [T-12] Visibilidade aberta: Free no feed, ranking, ranking do pesqueiro e perfil
- estado: done (2026-12-09 — em produção pelo DEPLOY-001)
- camada: DB
- estimativa: M
- depende_de: []
- branch: feature/free-visivel · PR: #51 (mergeado) · follow-up `feature/free-visivel-followup`
  PR #57 (mergeado; índices do feed/ranking/seguidores + testes de bloqueio "o autor me bloqueou")
  — migrations `20261212120000_free_visivel.sql` e `20261212120500_indices_feed.sql`
- decisões: D-15, D-17 · RF-1
- criterios_de_aceite:
  - [x] CA-1: Dado um autor Free com captura válida (foto, não privada, sem denúncias acima do
    limite), quando outro usuário chama `get_feed`, então a captura aparece.
  - [x] CA-2: Idem em `get_ranking` (todos os recortes) e em `get_fishery_ranking` do pesqueiro
    marcado.
  - [x] CA-3: `get_public_profile` e a lista de capturas do perfil público mostram as capturas do
    Free (antes só Pro).
  - [x] CA-4: Captura com local privado continua sem local e sem pesqueiro para os outros; autor
    banido e captura oculta por denúncia continuam fora.
  - [x] CA-5: As RPCs de feed e ranking devolvem o `plan` do autor (para o selo Pro, T-22) sem
    quebrar as colunas que os apps 11/16 já leem.
  - [x] CA-6: `notify_ranking` deixa de exigir `plan = 'pro'` do autor (push segue desligado, mas a
    regra fica coerente).
- teste: SQL em `supabase/tests/09_free_visivel.sql` (CA-1..CA-6), rodando com os testes existentes.
- DoD: build verde + CA-1..CA-6 com teste passando + PR merge na main (sem aplicar em produção)

### [T-13] Captura sem cota no servidor + anti-spam de 20 por dia
- estado: done (2026-12-09 — em produção pelo DEPLOY-001)
- camada: DB
- estimativa: P
- depende_de: []
- branch: feature/captura-sem-cota · PR: #54 (mergeado) — migration
  `20261212120100_captura_sem_cota.sql`
- decisões: D-16, D-25, D-26 · RF-2 · RNF-1 · CA-2 definido (D-25): **últimas 24 h em janela
  móvel** (não o dia do servidor), pela data da captura, que é sempre a do servidor
- criterios_de_aceite:
  - [x] CA-1: Dado um usuário Free com 3 ou mais capturas no mês, quando registra outra, então o
    servidor aceita (sem `free_limit_reached`).
  - [x] CA-2: Dado qualquer usuário (Free ou Pro) com 20 capturas nas últimas 24 h (janela móvel,
    D-25), quando registra a 21ª, então recebe `daily_limit_reached`.
  - [x] CA-3: `claim_ad_reward` segue funcionando para os apps 11/16, que travam a cota no aparelho
    (Free: grava em `ad_rewards`, até 3 por mês, um a cada 30 s; Pro: devolve 0 sem erro), sem efeito
    na validação do servidor (`validate_catch` ignora `ad_rewards`); some do app na 1.2.0 (T-17).
    *(Ajustado na revisão do PR #54: antes dizia "ad_rewards fica sem uso", o que fazia o vídeo dos
    apps 11/16 prometer +1 sem entregar — registrado como D-26.)*
  - [x] CA-4: As demais validações de `validate_catch` (tetos por espécie D-13, banido, foto)
    seguem iguais.
- teste: SQL em `supabase/tests/10_captura_sem_cota.sql`.
- DoD: build verde + CA-1..CA-4 com teste passando + PR merge na main (sem aplicar em produção)

### [T-14] Painel de tração (servidor) + contagem de compartilhamentos
- estado: done (2026-12-09 — em produção pelo DEPLOY-001; 4 contas internas marcadas)
- camada: DB
- estimativa: M
- depende_de: []
- branch: feature/tracao-servidor
- pr: #52 (mergeado; https://github.com/SchulzeEdi/fishingdex/pull/52) — migration
  `20261212120200_tracao.sql`; formato de `admin_traction` e janelas documentados no PR
- decisões: D-22 · RF-4 (contagem) · RF-9 · RNF-4
- criterios_de_aceite:
  - [x] CA-1: Coluna `users.is_internal` (default false) que só admin altera
    (`admin_set_user_internal`); as 4 contas internas são marcadas depois, à mão, na release (sem
    e-mail no repositório).
  - [x] CA-2: `log_catch_share(p_catch_id)` grava 1 linha por toque (tabela nova com RLS: o usuário
    só insere as próprias, ninguém lê exceto admin) para captura visível ao usuário.
  - [x] CA-3: `admin_traction()` (só `is_admin()`) devolve, sem contas internas: contas (total e com
    2+ capturas, total e por país), capturas por semana e % marcadas em pesqueiro, pesqueiros
    aprovados, toques em compartilhar, assinantes Pro e Parceiros ativos.
  - [x] CA-4: Não-admin que chama `admin_traction` ou `admin_set_user_internal` recebe erro.
- teste: SQL em `supabase/tests/11_tracao.sql`.
- DoD: build verde + CA-1..CA-4 com teste passando + PR merge na main (sem aplicar em produção)

### [T-15] Termos e Privacidade: captura do Free passa a ser pública (pt/es/en)
- estado: done (2026-12-09 — mergeado junto da release da Fase A; no ar no site, "a partir da
  versão 1.2.0", data 11/12/2026)
- camada: Site
- estimativa: P
- depende_de: []
- branch: docs/termos-free-visivel
- pr: #50 (mergeado; https://github.com/SchulzeEdi/fishingdex/pull/50)
- decisões: D-15, D-16, D-20 · RF-10
- criterios_de_aceite:
  - [x] CA-1: `public/privacy.html`, `public/terms.html` e `docs/legal/*` dizem, nos 3 idiomas, que
    toda captura com foto (Free ou Pro) aparece no feed, nos rankings e no perfil público; local
    privado continua oculto; compartilhar gera imagem no aparelho e conta o toque.
  - [x] CA-2: Some a menção a "3 capturas por mês"/vídeo recompensado nesses textos; data de
    atualização nova.
- teste: teste de conteúdo (Vitest lendo os HTML) verificando CA-1/CA-2 nos 3 idiomas —
  `scripts/legal/legal-pages.test.ts` (HTML + Markdown, pt/en/es).
- DoD: build verde + testes + PR merge na main — **publicar só junto com a release da Fase A (T-16)**

### [T-16] Release da Fase A (banco em produção + site)
- estado: done (2026-12-09 — **DEPLOY-001**, commit da main `507b566`)
- camada: Ops
- estimativa: P
- depende_de: [T-12, T-13, T-14, T-15] (+ BUG-002: limpeza do EXIF no servidor, PR #61 e #64,
  pré-requisito por abrir as fotos de todos)
- branch: — (sem código; registro em
  [`spec/deploys/DEPLOY-001-release-fase-a.md`](../deploys/DEPLOY-001-release-fase-a.md))
- criterios_de_aceite:
  - [x] CA-1: `supabase db push --remote --dry-run` revisado e **aprovado pelo fundador** antes de
    aplicar; depois `db push --remote`. → 9 migrations aplicadas (`20261212120000`..`120900`);
    gatilho `objects_strip_exif` ativo e as 5 RPCs novas presentes.
  - [x] CA-2: Site com Termos/Privacidade novos no ar no mesmo dia (deploy da Vercel a partir da
    main). → no ar ("a partir da versão 1.2.0", data 11/12/2026).
  - [x] CA-3: Contas internas marcadas (`admin_set_user_internal`); smoke em produção: captura de
    conta Free aparece para outra conta; 4ª captura do mês aceita. → 4 contas internas (todas as
    existentes); feed visto por conta interna Free mostra 4 capturas, 3 de outras contas Free
    (antes invisíveis); ranking com 1 (só 1 captura com foto em produção). A 4ª captura do mês não
    foi registrada no smoke; fica coberta pelo `supabase/tests/10_captura_sem_cota.sql` (T-13).
  - [x] CA-4: `DEPLOY-NNN` registrado no STATUS/state.json. → DEPLOY-001.
- teste: smoke manual registrado no DEPLOY-001.
- DoD: CA-1..CA-4 + STATUS atualizado

## Milestone M2 — Fase B: app 1.2.0

### [T-17] Fim da cota e do vídeo recompensado no app
- estado: done (2026-12-09 — mergeado na main; chega às lojas no app 1.2.0, T-26)
- camada: Front
- estimativa: M
- depende_de: [T-13]
- branch: feature/app-sem-cota · PR: #60 (mergeado depois da release da Fase A;
  https://github.com/SchulzeEdi/fishingdex/pull/60)
- decisões: D-16 · RF-2
- criterios_de_aceite:
  - [x] CA-1: Registro e Perfil não mostram mais `QuotaMeter`, tela de limite nem `RewardButton`;
    `plan-limits` deixa de limitar o Free.
  - [x] CA-2: Erro `daily_limit_reached` vira mensagem clara (pt/es/en) no registro.
  - [x] CA-3: Anúncios do Free continuam (nativo no feed/ranking, banner na Dex e no Perfil); o Pro
    continua sem anúncios.
- teste: Vitest em `plan-limits` e no mapeamento de erro (CA-1, CA-2); CA-3 por teste de `showsAds`.
- DoD: build verde + CA com teste + design system + PR merge na main

### [T-18] Ranking do mês na ficha de todo pesqueiro aprovado
- estado: done (2026-12-09 — mergeado; migration em produção pelo DEPLOY-001; tela no app 1.2.0)
- camada: Full
- estimativa: M
- depende_de: [T-12]
- branch: feature/ranking-pesqueiro-aberto · PR: #58 (mergeado) — migration
  `20261212120700_ranking_pesqueiro_periodo.sql` (`p_period` opcional, default sempre)
- decisões: D-17 · RF-3
- criterios_de_aceite:
  - [x] CA-1: Ficha de qualquer pesqueiro aprovado (Básico ou Parceiro) mostra o ranking para
    qualquer usuário logado (sai a condição `isPartner || isMine`).
  - [x] CA-2: Recortes mês (padrão), ano e sempre; se a RPC não tiver período, entra parâmetro novo
    opcional em `get_fishery_ranking` (migration aditiva; apps antigos seguem chamando sem ele).
  - [x] CA-3: "Maior do mês" em destaque no topo; lista vazia com convite para registrar.
  - [x] CA-4: Textos de venda do Parceiro deixam de citar o ranking como benefício.
- teste: SQL do período (CA-2) + Vitest do modelo/seletor de recorte (CA-1, CA-3).
- DoD: build verde + CA com teste + design system + PR merge na main

### [T-19] Compartilhar captura como imagem (WhatsApp/Instagram)
- estado: done (2026-12-09 — mergeado; dependências nativas → entra no build 1.2.0, T-26)
- camada: Full
- estimativa: G
- depende_de: [T-14]
- branch: feature/compartilhar-captura
- pr: #62 (mergeado; https://github.com/SchulzeEdi/fishingdex/pull/62) — deps nativas novas
  (`react-native-view-shot`, `expo-sharing`) → build 1.2.0. Posição do mês via `get_ranking`
  existente (sem migration)
- pendente de registro: o roteiro manual do **CA-1/CA-4 no nativo** (botão nas duas telas, card
  gerado no aparelho, folha de compartilhar do Android) roda no **APK preview da 1.2.0** (T-26),
  antes do AAB ir para a Play
- decisões: D-20 · RF-4 · RNF-3 · RNF-4
- criterios_de_aceite:
  - [x] CA-1: Botão "Compartilhar" na tela da captura e na confirmação logo depois de registrar.
  - [x] CA-2: O card tem foto, espécie, tamanho/peso, nome do pescador, marca fishingdex e
    `fishingdex.app`; pesqueiro só se marcado **e** o local não for privado; posição no ranking do
    mês só se estiver no top 10.
  - [x] CA-3: Captura com local privado nunca mostra local nem pesqueiro no card.
  - [x] CA-4: O card é gerado no aparelho (sem servidor extra) e abre a folha de compartilhar do
    sistema; no site, Web Share com arquivo ou download da imagem.
  - [x] CA-5: Cada toque chama `log_catch_share` (falha na contagem não impede compartilhar).
- teste: Vitest no modelo do card (CA-2, CA-3 — função pura que decide os campos) e na chamada de
  contagem (CA-5); CA-1/CA-4 por teste de componente/manual registrado.
- DoD: build verde + CA com teste + design system + PR merge na main (dependências nativas novas →
  entra no build 1.2.0)

### [T-20] Estatísticas do pescador (Pro)  ← valor novo do Pro (@receita: leva ao /pro)
- estado: done (2026-12-09 — mergeado; RPC em produção pelo DEPLOY-001; tela no app 1.2.0)
- camada: Full
- estimativa: G
- depende_de: []
- branch: feature/estatisticas-pro
- pr: #56 (mergeado; https://github.com/SchulzeEdi/fishingdex/pull/56) — migration
  `20261212120300_estatisticas.sql`
- decisões: D-19 · RF-5 · RNF-4
- criterios_de_aceite:
  - [x] CA-1: RPC `my_catch_stats()` só com as capturas de `auth.uid()`: por espécie, isca, vara,
    molinete/carretilha, linha, faixa de horário e pesqueiro (quantidade e maior peixe) + evolução
    por mês.
  - [x] CA-2: Um usuário nunca recebe dados de outro (teste de isolamento A ≠ B).
  - [x] CA-3: Só mostra com 5 ou mais capturas; abaixo disso, mensagem de quantas faltam.
  - [x] CA-4: Free vê prévia borrada com exemplo e o convite para o Pro (@receita); Pro vê os
    números.
- teste: SQL (CA-1, CA-2) + Vitest do modelo/gate de plano (CA-3, CA-4).
- DoD: build verde + CA com teste + design system + PR merge na main

### [T-21] Mapa dos meus pontos (Pro)
- estado: done (2026-12-09 — mergeado; RPC em produção pelo DEPLOY-001; tela no app 1.2.0)
- camada: Full
- estimativa: M
- depende_de: []
- branch: feature/mapa-meus-pontos
- pr: #55 (mergeado) — migration `20261212120400_meus_pontos.sql`
- decisões: D-19 · RF-6 · ADR-0009 · RNF-4
- criterios_de_aceite:
  - [x] CA-1: RPC `my_catch_points()` devolve só as capturas do próprio usuário com local, inclusive
    as de local privado.
  - [x] CA-2: Ninguém vê os pontos de outro (teste de isolamento A ≠ B).
  - [x] CA-3: Tela com o mapa (`shared/map`, MapLibre + OpenFreeMap) e filtro por espécie e isca.
  - [x] CA-4: Free vê o convite para o Pro no lugar do mapa (@receita).
- teste: SQL (CA-1, CA-2) + Vitest do filtro e do gate (CA-3, CA-4).
- DoD: build verde + CA com teste + design system + PR merge na main

### [T-22] Selo Pro no feed, no ranking e no perfil
- estado: done (2026-12-09 — mergeado depois do #58; chega às lojas no app 1.2.0)
- camada: Front
- estimativa: P
- depende_de: [T-12]
- branch: feature/selo-pro · PR: #63 (mergeado) — empilhado sobre o T-18 (#58, selo nas linhas e
  no destaque do ranking do pesqueiro)
- decisões: D-19 · RF-7
- criterios_de_aceite:
  - [x] CA-1: `PlanBadge` ao lado do nome no card do feed, nas linhas do ranking geral e do pesqueiro
    e no perfil (já existe no perfil); Free não mostra nada.
  - [x] CA-2: Rótulo de acessibilidade inclui "Pro".
- teste: Vitest do mapeamento `plan` das RPCs (CA-1) e do label (CA-2).
- DoD: build verde + CA com teste + design system + PR merge na main

### [T-23] Tela /pro e paywall com os 4 benefícios novos
- estado: done (2026-12-09 — mergeado depois de T-20 e T-21 na main)
- camada: Front
- estimativa: P
- depende_de: [T-20, T-21]
  - motivo: o site publica a main na hora; se o `/pro` for para a main antes, ele vende
    estatísticas e mapa dos meus pontos que ainda não existem (T-20 = PR #56, T-21 = PR #55).
    O código da T-23 não depende deles — a dependência é de publicação.
- branch: feature/pro-novo-valor
- pr: #53 (mergeado; https://github.com/SchulzeEdi/fishingdex/pull/53)
- decisões: D-19, D-23 · RF-8
- criterios_de_aceite:
  - [x] CA-1: `/pro` lista sem anúncios, estatísticas, mapa dos meus pontos e selo (pt/es/en); saem
    "capturas ilimitadas" e "aparecer no ranking".
  - [x] CA-2: Preços e produtos da loja inalterados (D-23).
- teste: Vitest da lista de benefícios (CA-1) e dos preços exibidos (CA-2) —
  `src/features/subscribe-pro/model/pro-benefits.test.ts`.
- DoD: build verde + CA com teste + design system + PR merge na main

### [T-24] Tela do painel de tração (admin)
- estado: done (2026-12-09 — mergeado depois da release da Fase A)
- camada: Front
- estimativa: M
- depende_de: [T-14]
- branch: feature/painel-tracao
- pr: #59 (mergeado; https://github.com/SchulzeEdi/fishingdex/pull/59) — rota `/admin-traction`
- decisões: D-22 · RF-9
- criterios_de_aceite:
  - [x] CA-1: Rota só para admin (mesmo padrão de `admin-catches`/`admin-fisheries`), consumindo
    `admin_traction`, com as metas do D-22 lado a lado (10 pesqueiros, 50 pescadores 2+, 30 toques,
    30% em pesqueiro) e recorte por país.
  - [x] CA-2: Não-admin não vê a entrada nem abre a rota.
- teste: Vitest do modelo que compara valor x meta (CA-1) e do gate de admin (CA-2).
- DoD: build verde + CA com teste + design system + PR merge na main

### [T-25] Landing, ficha da Play e notas da versão (pt/es/en)
- estado: doing
- camada: Site
- estimativa: P
- depende_de: [T-23]
- branch: docs/landing-tracao
- decisões: RF-10
- criterios_de_aceite:
  - [ ] CA-1: `public/landing.html` (e `public/landing/`) sem "3 capturas por mês"; mostra Free sem
    limite e visível + o novo Pro, nos 3 idiomas.
  - [ ] CA-2: Textos da ficha da Play e notas da 1.2.0 nos 3 idiomas em `docs/release/`.
- teste: teste de conteúdo (Vitest lendo os HTML/MD).
- DoD: build verde + testes + PR merge na main

### [T-28] Localização opcional da captura + vara/molinete/linha no registro e na edição
- estado: doing
- camada: Full
- estimativa: M
- depende_de: [T-20, T-21]
- branch: feature/local-e-equipamento
- decisões: D-28 (aprovada pelo fundador durante a SPRINT-008) · RF-5 · RF-6 · RNF-4
  - motivo: `my_catch_stats` (T-20) já agrupa por vara/molinete/linha e `my_catch_points` (T-21)
    usa o lat/lng da captura (ou o do pesqueiro marcado); a T-28 leva esses campos para o registro
    e a edição. Entra no build 1.2.0 (T-26).
- criterios_de_aceite:
  - [ ] CA-1: Registro e edição da captura têm localização **opcional** (o pescador pode registrar
    sem local).
  - [ ] CA-2: Registro e edição têm vara, molinete/carretilha e linha (opcionais).
  - [ ] CA-3: Se a edição precisar de colunas novas no grant de update por coluna (CHG-010), migration
    aditiva com timestamp próprio (`2026121212NNNN_*`), aplicada só na release.
  - [ ] CA-4: lat/lng da captura **nunca** vão para outros usuários (feed, rankings, perfil público,
    card de compartilhar); só o dono vê (mapa dos meus pontos).
  - [ ] CA-5: Estatísticas (T-20) mostram os cards de equipamento (vara, molinete/carretilha, linha).
  - [ ] CA-6: Política de Privacidade atualizada (pt/es/en) para a localização opcional e o
    equipamento da captura.
- teste: SQL (CA-3, CA-4 — isolamento A ≠ B) + Vitest do formulário/modelo (CA-1, CA-2, CA-5) +
  teste de conteúdo das páginas legais (CA-6).
- DoD: build verde + CA com teste + design system + PR merge na main

### [T-29] Autocompletar a cidade no "Local" da captura (BR/AR/US)
- estado: done
- camada: Front + dados do site
- estimativa: M
- depende_de: [T-28]
- branch: feature/autocompletar-cidade
- decisões: D-29 (CHG-019, exceção do fundador ao D-24) · RF-5 · D-21
- criterios_de_aceite:
  - [x] CA-1: digitar 2+ letras no "Local" sugere até 5 cidades do país do pescador, sem acento e
    sem diferença de maiúscula; "cidade, UF" filtra o estado.
  - [x] CA-2: tocar numa sugestão preenche "Cidade, UF"; texto livre continua valendo.
  - [x] CA-3: listas BR (IBGE), AR (Georef) e US (Census) geradas por script, servidas pelo site,
    sem repetidos e com créditos das fontes.
  - [x] CA-4: sem rede, o campo funciona como antes (sem sugestões, sem erro na tela).
- teste: Vitest da busca e do arquivo (`entities/place/model`), do carregamento com cache
  (`entities/place/api`) e dos dados gerados (`scripts/places/places-data.test.ts`).
- DoD: build verde + CA com teste + design system + PR merge na main

### [T-26] Release do app 1.2.0
- estado: todo
- camada: Ops
- estimativa: P
- depende_de: [T-17, T-18, T-19, T-20, T-21, T-22, T-23, T-24, T-25, T-28]
- branch: chore/release-1-2-0
- criterios_de_aceite:
  - [ ] CA-1: Antes do build, `npx expo install --fix` (react-native 0.88.1 → 0.88.2 e outros
    desalinhados com o SDK — DT-23); versão 1.2.0 / novo versionCode; APK preview no emulador com o
    roteiro manual do T-19 (CA-1/CA-4 nativo); build EAS de produção; envio à Play com as notas.
  - [ ] CA-2: Site (web) publicado com as mesmas telas; landing nova no ar.
  - [ ] CA-3: Dia 0 da meta registrado (data da publicação) no STATUS.
- teste: smoke no aparelho registrado no DEPLOY.
- DoD: CA-1..CA-3 + STATUS atualizado

## Milestone M3 — Fase C: operação (sem código)

### [T-27] 60 dias de pesqueiros e pescadores + leitura semanal
- estado: todo
- camada: Ops
- estimativa: G (60 dias)
- depende_de: [T-26]
- branch: —
- decisões: D-21, D-22, D-24
- criterios_de_aceite:
  - [ ] CA-1: Leitura semanal do painel registrada (por país); no dia 30, concentrar onde houver
    tração (R-3).
  - [ ] CA-2: Leitura do dia 60 contra as metas (§6 do PRD) e decisão do próximo PRD.
- teste: — (registro em `spec/logbook/`)
- DoD: leitura do dia 60 registrada

---

## Ordem e paralelismo
- **Onda 1 (paralelo):** T-12, T-13, T-14, T-15 → **T-16** (release da Fase A, com aprovação do
  fundador). ✅ concluída em 2026-12-09 — DEPLOY-001 (`507b566`).
- **Onda 2 (paralelo, pode começar junto da onda 1):** T-20, T-21, T-23 (não dependem da Fase A).
  ✅ mergeadas em 2026-12-09.
- **Onda 3:** T-17 (após T-13), T-18 e T-22 (após T-12), T-19 e T-24 (após T-14), T-25 (após T-23).
  ✅ T-17/T-18/T-19/T-22/T-24 mergeadas em 2026-12-09 · 🔄 T-25 em andamento (`docs/landing-tracao`).
- **Onda 4 (acréscimo D-28):** T-28 (após T-20 e T-21) · 🔄 em andamento
  (`feature/local-e-equipamento`).
- **Fecha:** T-26 (após T-25 e T-28; `npx expo install --fix` antes do build, APK preview no
  emulador antes do AAB) → T-27 (dia 0 da meta = publicação da 1.2.0).

## Receita
Nenhuma task nova de checkout: o Pro (T-08, RevenueCat) e o Parceiro (CHG-015, Stripe) seguem como
estão. A **primeira task que mexe na receita** é a **T-20** (estatísticas Pro com convite ao `/pro`),
seguida da T-21 e da T-23.

---
**Gate:** M0 já existente ✅ · bloco de metadados completo em todas ✅ · DB → Back → Front dentro de
cada fatia ✅ · primeira task de receita marcada (T-20) ✅
