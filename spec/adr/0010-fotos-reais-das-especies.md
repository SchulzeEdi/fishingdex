# ADR-0010: Fotos reais das espécies (iNaturalist/Wikimedia, licença livre) servidas pelo site

- **Status:** aceito
- **Data:** 2026-12-07
- **Origem:** CHG-009 (Coleção com fotos reais e capa à escolha)

## Contexto
A Coleção passa a mostrar a foto real de cada uma das 113 espécies: em cinza enquanto bloqueada,
colorida depois da primeira captura. O app é comercial (anúncios + Pro), então a foto precisa de
licença que permita uso comercial, e o crédito do autor tem de aparecer.

## Opções consideradas
1. **Bancos pagos / FishBase** — FishBase não libera as fotos para uso comercial; banco pago custa
   por imagem e não tem boa parte das espécies sul-americanas.
2. **Ilustrações próprias** — consistentes, mas não são "foto do peixe na vida real" (o pedido) e
   custam caro para 113 espécies.
3. **Fotos com licença livre do iNaturalist e do Wikimedia Commons** — só **CC0, CC BY, CC BY-SA
   ou domínio público** (nada NC/ND), escolhidas uma a uma, com autor, licença e link guardados.

## Decisão
Opção 3. `scripts/species/fetch_photos.py` busca candidatas, a curadoria escolhe uma por espécie
(`scripts/species/photo-choices.json`) e o script gera:
- `public/species-photos/<id>.webp` (colorida) e `<id>-gray.webp` (cinza), no máximo 640 px;
- `species-photos.data.ts` (autor, licença, fonte, página) e a página `creditos-fotos.html`.

As fotos são servidas pelo próprio site (`https://fishingdex.app/species-photos/…`, CDN da
Vercel), não entram no pacote do app. O cinza é **pré-gerado** porque o filtro de cor do React
Native no Android só existe a partir do Android 12 (o app roda do 7 em diante).

## Consequências
- Sem custo; troca de foto = rodar o script e publicar o site, sem novo build do app.
- Crédito obrigatório: a ficha da espécie mostra "Foto: autor · licença · fonte" (toque abre a
  origem) e o site lista todas em `/creditos-fotos.html`, indicando a adaptação (redução e cinza).
  CC BY-SA vale só para a própria foto, não para o app.
- Sem rede, a célula mostra o fundo neutro (o resto da Coleção funciona). Espécie sem foto livre
  continua com a silhueta.
