# BUG-002: Fotos no bucket público podem levar o GPS do EXIF (vaza o local da pesca)

- **Estado:** aberto
- **Severidade:** alta
- **Reportado em:** 2026-12-09 (achado na correção do BUG-001 / revisão do PR #48)
- **Origem (rastreavel):** SPRINT-007 / CHG-004 — foto enviada direto para os buckets públicos
  `catch-photos` e `fishery-photos` sem limpar metadados; no Android, o `expo-image-picker` copia o
  EXIF do original para a foto comprimida.

## Descricao
A foto da captura fica num bucket público (qualquer pessoa com a URL baixa o arquivo). Se ela leva
os metadados EXIF da câmera, leva junto latitude/longitude de onde foi tirada. Isso fura a regra de
privacidade do produto: "local privado" não pode revelar a localização exata (constitution /
arquitetura — escopo do dono, lagoa privada).

Dois caminhos:
1. **Fotos antigas enviadas pelo site** (antes do PR #48): subiam o arquivo original da câmera, com
   EXIF. As maiores que 5 MB eram recusadas, mas as menores entraram.
2. **App Android (todas as fotos):** o `expo-image-picker` 58 recomprime a foto (`quality` 0.7) e
   depois **copia o EXIF do original** para o arquivo novo, incluindo as tags GPS
   (`ImagePickerConstants.EXIF_TAGS` tem `TAG_GPS_*`; só são omitidas dimensões e orientação):
   - `node_modules/expo-image-picker/android/src/main/java/expo/modules/imagepicker/ImagePickerUtils.kt:202-227`
     — `copyExifData` copia as tags de `EXIF_TAGS` da origem para o arquivo de saída.
   - `.../imagepicker/exporters/CompressionImageExporter.kt:38` — chamado depois de comprimir.
   - `.../imagepicker/contracts/CropImageContract.kt:68` — chamado depois do recorte
     (`allowsEditing: true`, que o app usa).
   iOS não foi verificado (não há app iOS publicado).

## Passos para reproduzir
1. No Android, com a localização da câmera ligada, tirar uma foto e registrar uma captura com ela
   (marcando ou não "Local privado").
2. Abrir a URL pública da foto (`.../storage/v1/object/public/catch-photos/<uid>/<arquivo>.jpg`).
3. Ler os metadados (ex.: `exiftool arquivo.jpg`) → aparecem `GPSLatitude`/`GPSLongitude`.

## Esperado x Atual
- Esperado: nenhuma foto pública tem GPS (nem outros metadados da câmera).
- Atual: fotos do app Android (e as antigas do site) podem ter GPS.

> Conferido no código das dependências instaladas; ainda não reproduzido com um arquivo real
> baixado do bucket.

## Correcao
_A fazer em outro PR (fora do escopo do BUG-001)._ Caminho sugerido:
- **Novos envios:** remover os segmentos EXIF (APP1) do JPEG antes do upload no app — função pura
  em `shared/storage`, testável em Node — ou recodificar sem metadados.
- **Fotos já no bucket:** script de limpeza (baixa, remove EXIF, regrava no mesmo caminho) para
  `catch-photos` e `fishery-photos`; rodar com a chave de serviço, fora do app.
- Teste: foto com GPS → arquivo enviado sem `GPS*`.

- **Branch:** _a definir_
- **Teste que cobre o bug:** _a preencher pelo fix_
- **PR / commit:** _a preencher_
- **Corrigido em:** _a definir_

---
**Gate para fechar:** teste que reproduzia o bug passa; origem registrada; STATUS atualizado.
