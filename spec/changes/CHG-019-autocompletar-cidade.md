# CHG-019 — Autocompletar a cidade no "Local" da captura

- **Data:** 2026-12-21
- **Artefato afetado:** PRD-V1-02 (D-24, congelamento de recursos) + registro de captura (RF-5)
- **Tipo:** emenda
- **Origem da mudança:** retorno do primeiro pescador externo (18/12, áudio por WhatsApp): "quando
  vai escrevendo ele já completa — escrevi Lábrea, já deveria aparecer Amazonas, Lábrea". O fundador
  escolheu este item entre as sugestões (cidade, IA na foto, mapa em tela cheia) em 2026-12-21.

## O que muda
- **D-29:** o campo "Local" do registro e da edição sugere cidades do país do pescador enquanto ele
  digita ("labrea" → "Lábrea, AM"), sem acento e sem diferença de maiúscula; tocar preenche
  "Cidade, UF". Continua aceitando texto livre (rio, lago, pesqueiro).
- **Dados:** listas oficiais e abertas, geradas por `scripts/places/gen-places.mjs` e servidas pelo
  site como as fotos das espécies (ADR-0010): `public/places/BR.json` (IBGE, 5.571 municípios),
  `AR.json` (Georef/datos.gob.ar, CC BY 4.0, localidades + municípios) e `US.json` (U.S. Census
  Gazetteer 2024, domínio público). Créditos em `public/creditos-fotos.html`.
- **App:** entidade `entities/place` (busca, leitura do arquivo, cache no aparelho) e
  `PlaceField` em `features/register-catch`. O app baixa só a lista do país do pescador
  (32 KB comprimido no BR; 149 KB nos EUA), uma vez, e busca no aparelho.
- **Site:** `vercel.json` com CORS e cache para `/places/*`.
- **Atualização da lista no aparelho:** baixa de novo a cada 30 dias (se falhar, segue com a
  salva); mudança de formato exige subir a versão do cache (`places:<país>`, hoje 2) num build.
- **Atribuição no app:** a lista de sugestões termina com "Fontes: IBGE · Georef · Census", que abre
  a página de créditos (Georef é CC BY 4.0).

## Impacto
- **D-24 (congelamento até ler a meta):** exceção decidida pelo fundador para este item; os outros
  pedidos (IA na foto, mapa em tela cheia) seguem congelados.
- **Tasks:** nova T-29 (SPRINT-008). Nenhuma reaberta.
- **Banco e servidor:** nenhuma mudança (sem migration, sem Edge Function).
- **Privacidade:** nenhuma mudança — o "Local" já era texto livre; baixar a lista não envia dado
  pessoal.
- **Entrega:** o site (fishingdex.app) recebe no merge; o app, no próximo build.

## Aprovação
- Decidido por: Ederson (fundador) — 2026-12-21
