# ADR-0009: Mapa com MapLibre GL num WebView + estilo OpenFreeMap (sem Google Maps)

- **Status:** aceito
- **Data:** 2026-12-02
- **Origem:** CHG-008 (aba Pesqueiros com mapa)

## Contexto
A aba Pesqueiros precisa mostrar no mapa onde fica cada pesqueiro, no app Android e no site
(Expo web), com pinos tocáveis e a posição do pescador. O app já sai pelo EAS (build nativo).

## Opções consideradas
1. **react-native-maps (Google Maps SDK)** — exige chave do Google Maps Platform, que só funciona
   com conta de faturamento (cartão) no Google Cloud; no web precisa de outra biblioteca.
2. **@maplibre/maplibre-react-native** — nativo e sem chave, mas é mais um módulo nativo pesado,
   com risco de compatibilidade com RN 0.88/nova arquitetura, e não roda no web.
3. **MapLibre GL JS numa página HTML** (WebView no app, iframe no site) com o estilo vetorial
   gratuito do **OpenFreeMap** (sem chave, sem limite, uso comercial permitido, atribuição
   OpenStreetMap exibida pelo próprio mapa).

## Decisão
Opção 3. A página do mapa é gerada por `shared/map/map-html.ts` (só pinos, sem regra de negócio);
`MapView` (WebView) e `MapView.web` (iframe) conversam com ela por mensagens (`ready`, `select`,
`tap`) e mandam os pinos como JSON. Nomes nunca viram HTML (só `aria-label`); cores do tema passam
por filtro; o WebView só navega no próprio documento e abre links (atribuição) fora do app.

## Consequências
- Sem chave, sem custo e o mesmo código no app e no site; uma dependência nativa leve e estável
  (`react-native-webview`).
- O mapa depende de dois serviços externos: MapLibre GL JS via jsDelivr (CDN) e os tiles do
  OpenFreeMap. Se caírem, a aba continua funcionando em **Lista** e a ficha mantém "Como chegar".
  Os dois recebem o IP de quem abre o mapa (Política de Privacidade atualizada).
- Desempenho de WebView é menor que mapa nativo; para dezenas/centenas de pinos (limite de 100 da
  busca) é suficiente. Se o volume crescer, migrar para MapLibre nativo mantendo a mesma interface
  `MapView`.
