# PRD-V1-02: Tração — abrir o app para a comunidade

- **Status:** aprovado (fundador, 2026-12-09 — "desenvolva"; D-24 a confirmar) · emenda **CHG-017**
- **Autor:** Ederson  · **Data:** 2026-12-09
- **Origem:** análise de viabilidade de 2026-12-09 · `spec/opportunity.md` · riscos do PRD-V1-01 (§7)
- **Altera:** PRD-V1-01 D-9 e RF-7 (Free/Pro) · CHG-007 (ranking do pesqueiro deixa de ser só do
  Parceiro). Emenda registrada como **CHG-017** (`spec/changes/CHG-017-tracao-free-visivel.md`).
- **Numeração das decisões:** continua a do índice global do STATUS (D-15 em diante).

## 1. Problema
O app está pronto tecnicamente e a versão 11 está em revisão na Play, mas o desenho atual trava a
adoção. É uma rede social em que quem não paga não produz conteúdo visível.

**Evidência (produção, 2026-12-09):** 4 contas (fundador, revisão da Play e 2 de teste do Google),
4 capturas, 0 pesqueiros, 0 pessoas seguindo alguém, 0 assinaturas. Nenhum pescador real usou o app.

**O que trava:**
- **Feed e ranking só mostram capturas de Pro** (`u.plan = 'pro'` em `get_feed`, `get_ranking` e
  `get_fishery_ranking`; ver `supabase/migrations/20261209120000_social_moderation.sql:113` e `:152`).
  Sem pagantes no começo, o feed e o ranking ficam vazios, ninguém vê motivo pra ficar e ninguém assina.
  O PRD-V1-01 (§7) já marcava isso como risco **Alto**, com o plano B de "afrouxar o Free".
- **O Free trava em 3 capturas por mês** (+3 por vídeo). Quem pesca todo fim de semana estoura o
  limite na 2ª saída, antes de criar o hábito do diário.
- **O Pro vende restrição, não valor:** hoje é "sem anúncio + ilimitado + aparecer". Nenhum dos três
  motivos de pagar do opportunity está entregue: IA por foto (fora da V1), ranking sério (vazio) e
  histórico do que funcionou (limitado).
- **O ranking do pesqueiro só aparece no Parceiro pago** (CHG-007). Ele é o melhor motivo para o dono
  divulgar o app aos clientes, mas assim não traz ninguém.
- **A captura não sai do app:** o pescador posta no grupo do WhatsApp e o fishingdex não aparece.

**Quem sofre:** o pescador que instala e encontra um app vazio, o dono de pesqueiro que não tem
motivo para indicar o app e o fundador, que fica sem tração.

## 2. Escopo
**In-scope (esta versão):**
- **Free visível:** toda captura válida aparece no feed, no ranking geral e no ranking do pesqueiro,
  pagando ou não.
- **Captura sem limite** para o Free. O vídeo recompensado acaba. Os anúncios do Free continuam
  (nativo no feed e no ranking, banner na Dex e no Perfil).
- **Ranking do pesqueiro aberto** em todo pesqueiro aprovado (Básico e Parceiro), mostrando por padrão
  os maiores do mês.
- **Pro reposicionado, com o mesmo preço:** sem anúncios, estatísticas do pescador, mapa dos meus
  pontos e selo Pro.
- **Compartilhar a captura** como imagem pronta para WhatsApp e Instagram, com a marca e o link.
- **Painel de tração** para o admin, que mede os critérios de sucesso.
- **Textos:** tela `/pro`, landing `fishingdex.app`, ficha da Play nos 3 idiomas, Termos/Privacidade
  (a captura de quem não paga passa a ser pública) e notas da versão.
- **Operação (não é código):** cadastrar e visitar pesqueiros e convidar pescadores durante 60 dias.

**Out-of-scope (explicitamente fora):**
- Olhar o app sem conta / modo visitante (D-18: o login continua obrigatório).
- Página pública da captura no site. O link do card leva para a landing e para a Play.
- IA de identificação por foto (continua para depois, D-2).
- Comentários (D-7), notificações push (o fundador decidiu ficar sem Firebase), ranking por
  estado/cidade, torneio com inscrição ou prêmio dentro do app, programa de indicação com recompensa.
- Qualquer recurso novo fora deste PRD até a leitura da meta (D-24).

## 3. Usuários e jornadas
- **Rafael / Mike (pescador, Free):** instala → entra com Google em 1 toque → o feed e o ranking já
  mostram capturas de outros → registra a captura sem limite e marca o pesqueiro → aparece no
  "ranking do mês" do pesqueiro → compartilha o card no grupo do WhatsApp → os amigos veem a marca e o
  link e instalam.
- **Pescador que vira Pro:** depois de umas 10 capturas quer saber qual isca mais deu tilápia → as
  estatísticas e o mapa dos pontos são Pro → assina para ver isso, tirar os anúncios e ganhar o selo.
- **Seu Jorge (dono, Básico grátis):** cadastra o pesqueiro → vê os clientes no ranking do mês →
  divulga no grupo do pesqueiro ("quem pegar o maior do mês ganha uma diária") → mais clientes
  registram → quer o topo da busca, fotos e preços → assina o Parceiro.
- **Fundador (admin):** abre o painel de tração toda semana e acompanha a meta por país.

## 4. Requisitos
**Funcionais:**
- **RF-1** Feed, ranking geral, ranking do pesqueiro e perfil público incluem capturas de **todos** os
  usuários não banidos. Continuam valendo foto obrigatória, limite de denúncias (D-13) e local privado.
  Sai o filtro `u.plan = 'pro'` das RPCs `get_feed`, `get_ranking` e `get_fishery_ranking` e das
  listas derivadas.
- **RF-2** O registro de captura não tem mais cota mensal para o Free. O botão de vídeo recompensado
  sai do app. A RPC `claim_ad_reward` continua existindo e responde sem erro, para não quebrar as
  versões 1.0/1.1 instaladas. A tabela `ad_rewards` fica sem uso (migration aditiva).
- **RF-3** O ranking do pesqueiro aparece em todo pesqueiro aprovado para qualquer usuário logado.
  Padrão = mês corrente, com recortes mês, ano e sempre. O "maior do mês" fica em destaque no topo.
- **RF-4** Compartilhar captura: o botão "Compartilhar" fica na tela da captura e na confirmação logo
  depois de registrar. Ele gera uma imagem com:
  - foto, espécie, tamanho/peso e nome do pescador
  - pesqueiro, se a captura estiver marcada e o local não for privado
  - posição no ranking do mês, quando estiver no top 10
  - marca fishingdex e o link `fishingdex.app`

  Depois abre a folha de compartilhamento do sistema. **Local privado nunca aparece no card.** Cada
  toque em compartilhar é contado (RPC `log_catch_share`) para o painel.
- **RF-5** Estatísticas do pescador (Pro): por espécie, isca (`bait`), equipamento (`rod`, `reel`,
  `line`), horário (`caught_at`) e pesqueiro, com quantidade e maior peixe, mais a evolução por mês.
  Só aparecem a partir de 5 capturas. O Free vê uma prévia borrada com o convite para o Pro.
- **RF-6** Mapa dos meus pontos (Pro): mapa (MapLibre + OpenFreeMap, ADR-0009) com as capturas do
  próprio usuário que têm local, inclusive as de local privado (só o dono vê), com filtro por espécie e
  isca.
- **RF-7** Selo Pro ao lado do nome no feed, no ranking e no perfil.
- **RF-8** A tela `/pro` passa a mostrar os 4 benefícios (sem anúncios, estatísticas, mapa e selo).
  Saem "capturas ilimitadas" e "aparecer no ranking".
- **RF-9** Painel de tração (admin, RPC restrita a `is_admin()`):
  - contas: total e quantas têm 2 ou mais capturas (total e por país)
  - capturas por semana e quantas foram marcadas em pesqueiro
  - pesqueiros aprovados e toques em compartilhar
  - assinantes Pro e Parceiros ativos
  - exclui contas internas (fundador, revisão da Play e teste)
- **RF-10** Textos atualizados: landing (pt/es/en; hoje fala em "3 capturas por mês" em
  `public/landing.html`), ficha da Play nos 3 idiomas, Termos/Privacidade (a captura de quem não paga
  passa a ser pública) e notas da versão.

**Não-funcionais:**
- **RNF-1** Anti-spam, que não é cota de monetização: no máximo 20 capturas por usuário por dia,
  validado no servidor.
- **RNF-2** p95 do feed e do ranking ≤ 2 s com o volume maior (índices revistos, paginação mantida).
- **RNF-3** O card de compartilhar é gerado no próprio aparelho em ≤ 3 s, sem subir imagem para
  servidor extra.
- **RNF-4** Segurança:
  - estatísticas e mapa dos pontos só do próprio usuário (RPC com `auth.uid()`)
  - local privado não vaza no card, no ranking do pesqueiro nem no mapa de outros
  - painel de tração só para admin
- **RNF-5** pt/es/en em todo texto novo. Os preços do Pro não mudam (R$ 19,90 / US$ 6,99 por mês;
  R$ 149 / US$ 49,99 por ano).
- **RNF-6** Cobertura de domínio ≥ 80%. Testes SQL da nova visibilidade e do isolamento das
  estatísticas e do mapa. FSD com lint de fronteiras.
- **RNF-7** Migrations aditivas, aplicadas com `--remote` e sempre com `--dry-run` antes.

### Entrega em fases
| Fase | O que entra | Precisa de build? |
|---|---|---|
| **A — só banco e site** | RF-1, RF-2 (servidor), RNF-1, RPC do RF-9, Termos/Privacidade do RF-10 | Não. Vale na hora para as versões 11 e 16 já publicadas |
| **B — app 1.2.0** | RF-3 (tela), RF-4, RF-5, RF-6, RF-7, RF-8, tela do painel, landing e ficha da Play | Sim |
| **C — operação** | 60 dias de pesqueiros e pescadores, leitura semanal no painel | Não |

Os Termos e a Privacidade **têm de ser publicados junto com a Fase A**, porque a captura do Free
passa a aparecer na hora. Até a 1.2.0 sair, o app antigo continua mostrando o texto de "3 capturas",
mas o servidor já não recusa.

## 5. Decisões (D-N)
| ID | Decisão | Opção escolhida | Motivo |
|----|---------|------------------|--------|
| D-15 | Visibilidade do Free | Todos aparecem no feed e no ranking | Sem pagantes no início, só o Free gera conteúdo. Feed vazio mata a rede (risco previsto no PRD-V1-01) |
| D-16 | Limite de captura do Free | Sem limite; fim do vídeo recompensado | O diário só vira hábito se tudo couber nele. O Pro passa a vender valor, não restrição |
| D-17 | Ranking do pesqueiro | Aberto em todo pesqueiro aprovado, padrão "do mês" | É o motivo do dono divulgar o app. O Parceiro fica com topo da busca, selo, fotos, preços e estrutura |
| D-18 | Acesso sem conta | Login continua obrigatório | Decisão do fundador. Mitigação: Google em 1 toque (ver R-4) |
| D-19 | Valor do Pro | Sem anúncios + estatísticas + mapa dos meus pontos + selo | Entrega o "histórico do que funcionou" prometido no opportunity |
| D-20 | Compartilhamento | Card de imagem para WhatsApp/Instagram com marca e link | O pescador já posta nos grupos. Cada captura vira divulgação gratuita |
| D-21 | Foco de mercado | BR, AR e EUA com o mesmo esforço | Decisão do fundador (ver R-3) |
| D-22 | Meta de validação | 60 dias: 10 pesqueiros e 50 pescadores com 2 ou mais capturas | Meta pequena e alcançável para responder "tem algo aqui?" |
| D-23 | Preços | Pro e Parceiro mantêm os preços atuais | Produtos da Play e do Stripe já publicados |
| D-24 | Congelamento *(proposta — confirmar na aprovação)* | Nenhum recurso novo fora deste PRD até a leitura da meta; só correção de bug | O código está à frente do mercado. O tempo vai para pesqueiros e pescadores |

## 6. Critérios de sucesso (com número)
Contados no painel (RF-9) a partir do dia em que a 1.2.0 for publicada (dia 0) até o dia 60:

| Métrica | Alvo |
|---|---|
| Pesqueiros aprovados no app | ≥ 10 |
| Pescadores reais com 2 ou mais capturas (sem contas internas) | ≥ 50 |
| Toques em compartilhar captura | ≥ 30 |
| Capturas marcadas em pesqueiro | ≥ 30% das capturas |
| Prazo de entrega das Fases A e B (código) | ≤ 3 semanas a partir da aprovação |
| p95 do feed e do ranking | ≤ 2 s |

**Leitura no dia 60:** se bater as duas primeiras metas, há sinal e o próximo PRD escolhe entre a IA
por foto e a venda do Parceiro. Se não bater, rever a proposta com pescadores e donos **antes** de
qualquer código novo.

## 7. Riscos e mitigações
| Risco | Impacto | Mitigação |
|---|---|---|
| R-1 Spam ou conteúdo impróprio com o Free visível | Alto | Moderação que já existe (denúncia, ocultar acima do limite, banimento — CHG-011), tetos por espécie (D-13) e anti-spam de 20 capturas por dia (RNF-1) |
| R-2 Menos motivo para assinar no curto prazo | Baixo | A receita hoje é zero. Os anúncios crescem com o volume e o Pro passa a vender estatísticas e mapa |
| R-3 Esforço dividido em 3 países com fundador solo (D-21) | Alto | Painel por país. Se no dia 30 algum país estiver perto de zero, concentrar onde houver tração |
| R-4 Login obrigatório faz desistir quem só queria espiar (D-18) | Médio | Google em 1 toque, capturas de tela na loja e o card compartilhado mostram o app antes da instalação. Comparar instalações (Play Console) com contas criadas (painel) e rever D-18 se a diferença for grande |
| R-5 Pesqueiros não aderem | Alto | O fundador cadastra e visita pessoalmente. O argumento é o ranking do mês grátis mais os números de capturas. O Parceiro só é oferecido depois de mostrar resultado |
| R-6 A mudança de visibilidade surpreende quem já usa | Baixo | A base atual é quase zero. Termos e Privacidade saem antes (Fase A) e o "local privado" continua escondendo o local |
| R-7 Estatísticas pouco úteis com poucos dados | Médio | Só a partir de 5 capturas, com prévia de exemplo |
| R-8 Apps 1.0/1.1 com texto antigo depois da Fase A | Baixo | `claim_ad_reward` continua respondendo sem erro. A 1.2.0 sai logo depois |

---
**Gate:** problema + escopo (in/out) + critérios (com número) + riscos preenchidos; decisões-chave como D-N com motivo. ✅ (entrevista em 2 lotes de 4 perguntas)
