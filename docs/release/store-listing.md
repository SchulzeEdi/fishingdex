# Ficha da loja (Google Play) — textos

Pronto para colar no Play Console › Presença na loja › Ficha principal. Idioma padrão:
**português (Brasil)**; adicionar traduções **es-419** e **en-US**.

Limites da Play: título ≤ 30 caracteres · descrição curta ≤ 80 · descrição completa ≤ 4000.

## pt-BR

**Título:** fishingdex: diário de pesca

**Descrição curta:** Registre capturas, colecione espécies e dispute o ranking do maior peixe.

**Descrição completa:**

O fishingdex é a Pokédex do pescador esportivo.

Registre cada captura com foto, espécie e tamanho e monte o seu diário de pesca. Cada espécie
nova que você pega é desbloqueada na sua Coleção — com número, raridade e progresso. As que
faltam aparecem como silhueta misteriosa, esperando a próxima pescaria.

• Diário de capturas: foto, espécie, tamanho, peso, isca e local
• Coleção de espécies (Dex) de água doce e salgada, com o catálogo da sua região
• Raridade: comum, incomum, rara e lendária
• Ranking do maior peixe por mês, ano ou de todos os tempos, por país
• Feed das capturas da comunidade
• Local privado: ninguém vê onde foi a pescaria
• Anti "mentira de pescador": tamanhos acima do plausível para a espécie não passam
• Em português, espanhol e inglês, com tema claro e escuro

Plano Free (com anúncios): feed, ranking e 3 capturas por mês — assista a um vídeo e ganhe
capturas extras. Plano Pro: sem anúncios, capturas ilimitadas e suas capturas no feed e no ranking.

## es-419

**Título:** fishingdex: diario de pesca

**Descripción breve:** Registra capturas, colecciona especies y pelea el ranking del pez más grande.

**Descripción completa:**

fishingdex es la Pokédex del pescador deportivo.

Registra cada captura con foto, especie y tamaño y arma tu diario de pesca. Cada especie nueva
que pescas se desbloquea en tu Colección, con número, rareza y progreso. Las que faltan
aparecen como silueta misteriosa, esperando la próxima salida.

• Diario de capturas: foto, especie, tamaño, peso, señuelo y lugar
• Colección de especies (Dex) de agua dulce y salada, con el catálogo de tu región
• Rareza: común, poco común, rara y legendaria
• Ranking del pez más grande por mes, año o de siempre, por país
• Feed con las capturas de la comunidad
• Lugar privado: nadie ve dónde fue la pesca
• Sin "mentiras de pescador": tamaños por encima de lo plausible para la especie no pasan
• En español, portugués e inglés, con tema claro y oscuro

Plan Free (con anuncios): feed, ranking y 3 capturas por mes — mira un video y gana capturas
extra. Plan Pro: sin anuncios, capturas ilimitadas y tus capturas en el feed y el ranking.

## en-US

**Title:** fishingdex: fishing log

**Short description:** Log catches, collect species and compete for the biggest fish ranking.

**Full description:**

fishingdex is the Pokédex for sport anglers.

Log every catch with a photo, species and size to build your fishing log. Every new species
you land unlocks in your Collection — with a number, rarity and progress. The ones you're
missing show up as a mystery silhouette, waiting for your next trip.

• Catch log: photo, species, size, weight, lure and spot
• Species collection (Dex) for freshwater and saltwater, using your region's catalog
• Rarity: common, uncommon, rare and legendary
• Biggest-fish ranking by month, year or all time, by country
• Community catch feed
• Private spot: no one sees where you fished
• No "fish tales": sizes above what's plausible for the species are rejected
• In English, Portuguese and Spanish, with light and dark themes

Free plan (with ads): feed, ranking and 3 catches a month — watch a video for extra catches.
Pro plan: no ads, unlimited catches and your catches in the feed and ranking.

## Classificação e categoria

- **Categoria:** Esportes (alternativa: Estilo de vida)
- **Tags sugeridas:** pesca, pesca esportiva, diário
- **Público-alvo:** 18+ (evita os requisitos da política "Famílias")
- **Anúncios:** **contém anúncios** (AdMob, só no plano Free)
- **Classificação de conteúdo (IARC):** sem violência, sem conteúdo sexual, sem apostas;
  **há interação entre usuários** (fotos e curtidas visíveis a outros) e conteúdo gerado pelo
  usuário → marcar no questionário. Esperado "Livre" com aviso de interação.

## Segurança dos dados (Data safety) — versão online (Supabase)

| Pergunta | Resposta |
|---|---|
| O app coleta ou compartilha dados do usuário? | **Coleta: sim. Compartilha: sim** — com o Google (AdMob) para publicidade. O Supabase e o RevenueCat são operadores. |
| Dados criptografados em trânsito? | **Sim** (HTTPS) |
| O usuário pode pedir exclusão? | **Sim** — no app (Perfil › Excluir conta) e por e-mail |
| URL de exclusão de conta (exigida pela Play) | https://fishingdex.app/privacy.html#5-seus-direitos-e-exclusao-da-conta |
| Política de privacidade | https://fishingdex.app/privacy.html (Termos: https://fishingdex.app/terms.html). Geradas de `docs/legal/*.md` por `scripts/legal/render-legal-pages.mjs` — o GitHub devolveu 503 ao verificador da Play. |

Tipos de dados a marcar (todos **coletados**, **obrigatórios** salvo indicação, finalidade
**Funcionalidade do app** + **Gerenciamento da conta**):

| Categoria da Play | Item | Observação |
|---|---|---|
| Informações pessoais | Nome | Exibido no perfil/feed/ranking |
| Informações pessoais | Endereço de e-mail | Login |
| Fotos e vídeos | Fotos | Opcional (foto da captura) |
| Atividade no app | Outro conteúdo gerado pelo usuário | Capturas, curtidas |
| Local | Local aproximado | **Sim, coletado e compartilhado pelo SDK do AdMob** (estimado pelo IP) para publicidade. O local da captura é texto livre (sem GPS). |
| Identificadores do dispositivo ou outros | ID de publicidade | Coletado e **compartilhado** (AdMob) — finalidade: publicidade e marketing, prevenção de fraudes |
| Atividade no app | Interações no app | Coletado e compartilhado (AdMob) — publicidade, análise |
| Informações e desempenho do app | Registros de falhas, diagnósticos | Coletado e compartilhado (AdMob) — análise |

## Recursos gráficos

| Recurso | Arquivo | Exigência da Play |
|---|---|---|
| Ícone | `docs/release/store-assets/play-icon-512.png` | 512×512 PNG |
| Arte de destaque | `docs/release/store-assets/feature-graphic-{pt-BR,es,en}.png` | 1024×500 PNG/JPG |
| Capturas de tela (pt-BR) | `docs/release/store-assets/screenshots/pt-BR/1..6-*.png` | 2 a 8; lado maior ≤ 2× o menor (1200×2400, com margem na cor de fundo) |
| Ícone do desenvolvedor | `docs/release/store-assets/developer-icon-512.png` | 512×512 PNG |
| Cabeçalho da página de desenvolvedor | `docs/release/store-assets/developer-header-4096x2304.png` | 4096×2304 PNG/JPG, até 1 MB |

Os dois da página de desenvolvedor saem de `scripts/brand/render-developer-page.mjs` (mesma marca
e fontes do design system).

Capturas tiradas no emulador com a conta de demonstração `capturas.demo@fishingdex.app` (Pro, 4 espécies). Sugestão de ordem: Dex com uma espécie "Nova" · momento "Nova
espécie desbloqueada!" · Ranking com pódio · Feed · Registrar captura · Perfil.

## Estado no Play Console (01/12/2026)

- Ficha principal **pt-BR + en-US + es-419** salva e "Pronta para revisão" (textos desta página; imagens do idioma padrão).
- Categoria **Esportes**; contato `contato@fishingdex.app`; site `https://fishingdex.app`.
- Conteúdo do app completo: política (`fishingdex.app/privacy.html`), anúncios, ID de publicidade,
  classificação (14 anos BR / Livre EUA), público-alvo 18+, segurança dos dados, detalhes do login
  (conta `revisao.play@fishingdex.app`; senha fora do repositório).
- Teste interno com a versão 9 (1.0.0) e a lista `fishingdex-testadores`.
