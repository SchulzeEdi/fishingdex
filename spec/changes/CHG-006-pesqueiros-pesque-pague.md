# CHG-006 — Pesqueiros: pesque-pague, pesca esportiva e camping (B2B)

- **Data:** 2026-12-02
- **Artefato afetado:** PRD-V1-01 (RF-6, D-8, D-9) + `spec/monetization.md` (listagem B2B) + ADR-0004
- **Tipo:** emenda in-place (entrega na versão 1.1 do app, depois da aprovação da V1 na Play)
- **Origem da mudança:** pedido do fundador — "adaptar o sistema para estabelecimento, tipo pesque
  e pague: onde fica, quanto custa, se é pesca esportiva ou para levar, camping com pesca, quais
  peixes tem... e cobrar do estabelecimento".

## O que muda

### Para o pescador
- Nova área **Pesqueiros** (atalho no Feed, na Coleção e na ficha de cada espécie):
  - lista de pesqueiros **perto de mim** (localização aproximada do aparelho, raio de 10 a 200 km),
    ordenada pela distância; sem localização, busca por nome/cidade no país do perfil;
  - filtros: **tipo** (pesca esportiva/pesque-solte, pesque-pague para levar ou os dois),
    **camping** e **espécie** do catálogo;
  - ficha do pesqueiro: tipo, cidade, distância, contato por **WhatsApp** (D-8 continua: sem
    reserva no app) e **Como chegar** (abre o app de mapas do aparelho);
  - na ficha da espécie, **"Onde pescar"** abre a busca já filtrada por aquela espécie.
- Páginas de pesqueiro abrem **sem login** (o dono pode divulgar o link `fishingdex.app/fisheries/<id>`).

### Para o estabelecimento (dono)
- Em Perfil › **Meu pesqueiro**, o dono cadastra e edita: nome, tipo, localização (botão "usar
  minha localização" ou coordenadas coladas do Google Maps), cidade/estado, endereço, WhatsApp,
  Instagram, preços (entrada/diária, por kg, camping por pessoa/noite), estrutura (restaurante,
  lanchonete, banheiro, estacionamento, aluguel de equipamento, venda de iscas, hospedagem, pesca
  noturna, área kids, acessibilidade), horário, descrição, espécies do catálogo e até 6 fotos.
- Todo pesqueiro novo entra **em análise**; só aparece depois de aprovado (moderação contra
  cadastro falso/spam). Até 5 pesqueiros por conta.
- O dono vê, nos últimos 30 dias, quantas pessoas **abriram** a ficha, clicaram no **WhatsApp** e
  em **Como chegar** (contagem única por pessoa/dia, só usuários logados).

### Planos do estabelecimento (emenda de D-9: "listagem de pesqueiro paga")
| | Básico (grátis) | Parceiro (R$ 79/mês · US$ 29/mês) |
|---|---|---|
| Aparece na busca e no "perto de mim" | sim | sim, **no topo**, com selo **Parceiro** |
| Nome, tipo, cidade, distância, camping sim/não, WhatsApp, Como chegar | sim | sim |
| Fotos, preços, estrutura, horário, descrição, Instagram | não | sim |
| Espécies (e aparecer em "Onde pescar" de cada espécie) | não | sim |
| Números de visitas e cliques | sim | sim |

O dono preenche tudo desde o início; os campos do Parceiro passam a aparecer na hora em que o
plano é ativado. O corte é feito **no servidor** (as funções públicas não devolvem esses campos
para quem é Básico).

### Cobrança do Parceiro (emenda de ADR-0004 para o início)
- **Fora do app Android:** a regra de pagamentos da Google Play não isenta claramente serviço B2B
  dentro do app, e proíbe levar o usuário a pagamento externo. Por isso o app **não mostra preço,
  botão nem link de contratação**; mostra só o plano atual do pesqueiro.
- A venda é feita pelo fundador (contato direto/visita) e pela página pública
  `fishingdex.app/parceiros.html`. Pagamento por Pix/cartão fora da loja; o fundador **ativa o
  Parceiro por N meses** na tela de administração (o plano vence sozinho).
- Checkout automático (Stripe com Pix, como previsto em ADR-0004) fica para quando houver volume
  — **DT-12**.

### Administração
- Tabela `admins` (fora do alcance do app); quem é admin vê **Perfil › Moderar pesqueiros**:
  aprovar/recusar cadastros e ativar/encerrar o plano Parceiro.

## Por que
- O pesqueiro é o lado pagante do marketplace (PRD: "Seu Jorge"). Listagem básica grátis resolve o
  "marketplace vazio" do começo (risco já mapeado no PRD) e dá ao fundador um motivo para abordar
  os estabelecimentos; o Parceiro é o que se vende.
- Espécies ligadas ao catálogo da Dex conectam os dois lados: quem quer pegar um dourado descobre
  onde tem.

## Impacto
- **Banco** (migration aditiva `20261202120000_fisheries_marketplace.sql`):
  - `fisheries` ganha `kind`, cidade/estado/país/endereço, preços e moeda, camping, `amenities`,
    horário, Instagram, `status` (moderação), `partner_until`, `updated_at`; validações de
    tamanho/formato; espécies precisam existir no catálogo.
  - **Corrige falha de segurança:** a policy antiga deixava o dono mudar `listing_active` (ativar a
    listagem paga sem pagar). Agora o dono só grava os campos do cadastro (privilégio por coluna);
    `status`, `partner_until` e `listing_active` só mudam pelo servidor.
  - Leitura pública só pelas funções `search_fisheries` e `get_fishery` (aprovados; campos do
    Parceiro cortados no Básico). O dono lê os seus pela tabela (RLS).
  - `fishery_events` + `track_fishery_event`/`my_fishery_stats` (números para o dono).
  - `admins` + `admin_list_fisheries`/`admin_set_fishery_status`/`admin_set_fishery_partner`.
  - Storage `fishery-photos` (leitura pública, cada dono grava na sua pasta, 5 MB).
  - Testes: `supabase/tests/02_fisheries.sql` (RLS, corte de campos, moderação, admin).
- **App** (FSD): `entities/fishery` (tipos, regras, formatação, card), `features/fishery-search`
  (busca + localização), `features/fishery-manage` (cadastro/edição/fotos/números),
  `features/fishery-admin` (moderação); telas `fisheries`, `fisheries/[id]`, `my-fishery`,
  `admin-fisheries`; i18n pt/es/en.
- **Nova dependência nativa:** `expo-location` (localização "enquanto usa o app"). Exige build novo
  (versão 1.1) e atualizar a **Segurança dos dados** na Play: localização aproximada e precisa,
  usada para a funcionalidade do app, não armazenada para o pescador.
- **Web:** página `public/parceiros.html` (oferta para estabelecimentos).

## Segurança (auditoria do diff, 2026-12-02)
Sem achado crítico; corrigidos antes de ir para produção:
- **Alto:** pesqueiro aprovado que muda nome, localização, WhatsApp, Instagram, endereço, fotos ou
  descrição **volta para análise** (preço, horário, estrutura e espécies seguem no ar). Mudanças
  feitas pelo admin não disparam reanálise. A moderação mostra a data da última atualização.
- **Médio:** fotos só do Storage **deste** projeto (host em `app_settings.storage_host`, não qualquer
  `*.supabase.co`); o admin vê todos os campos (inclusive os do Parceiro) para revisar.
- **Baixo:** trava por dono no limite de 5 pesqueiros; foto nula recusada; eventos de visita com
  mais de 31 dias apagados; exclusão de conta não apaga a conta se as fotos não saírem do Storage.

Riscos aceitos (baixos, revisitar com volume): números do dono podem ser inflados com contas falsas
enquanto o cadastro não confirma e-mail (DT-09); o dono pode trocar os bytes de uma foto mantendo o
nome do arquivo; o bucket aceita fotos de qualquer usuário logado na própria pasta (limite por pasta
com policy causou recursão no RLS do Storage — ficaria para uma função de upload).

## Fora do escopo (próximos passos)
- **Ranking por pesqueiro** (captura marcada no pesqueiro + "maiores peixes do Pesqueiro X") —
  próximo CHG; é o principal argumento de venda do Parceiro depois do lançamento.
- Mapa visual (exige chave do Google Maps) — por ora lista + "Como chegar" no app de mapas.
- Reserva/agendamento dentro do app (D-8 continua).
- Checkout automático do Parceiro (DT-12).

## Aprovação
- Decidido por: Ederson (fundador) — 2026-12-02 ("pode escrever o CHG-006 e já desenvolve")
