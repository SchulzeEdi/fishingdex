# BUG-002: Fotos no bucket público podem levar o GPS do EXIF (vaza o local da pesca)

- **Estado:** resolvido no servidor (PR #61 + PR #64, em produção pelo
  [DEPLOY-001](../deploys/DEPLOY-001-release-fase-a.md) em 2026-12-09). Pendente só a limpeza no
  aparelho no app 1.2.0 (DT-20), que fecha a janela da CDN de vez; retentativa da limpeza no
  servidor no DT-19.
- **Resolvido em:** 2026-12-09 · SPRINT-008 (pré-requisito da release da Fase A — T-16)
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

## Causa raiz
Os buckets `catch-photos` e `fishery-photos` são públicos e recebem o arquivo como o cliente manda,
sem nenhuma etapa no servidor que tire metadados. O app Android publicado (11/16) envia a foto
recomprimida pelo `expo-image-picker`, que copia o EXIF do original (com `GPS*`) para ela; o site,
antes do PR #48, enviava o arquivo original da câmera. Como os apps publicados vão continuar
mandando EXIF até a 1.2.0, a correção principal é no servidor, valendo para qualquer cliente.

## Correcao
- **Branch:** fix/exif-gps-servidor
- **O que mudou:**
  - Limpeza pura em `supabase/functions/_shared/exif.ts` (sem recodificar; formato pelos bytes):
    JPEG remove APP1 (Exif/XMP), APP2 que não é ICC (MPF), APP3–APP13/APP15 (IPTC, JUMBF/C2PA),
    comentários e o que vem depois do EOI (imagem secundária, vídeo de "foto com movimento"),
    mantendo JFIF/ICC/Adobe e os dados da imagem byte a byte; PNG remove `eXIf`, `tEXt`/`zTXt`/`iTXt`
    (XMP, "Raw profile type exif") e o que vem depois do IEND; WebP remove `EXIF`/`XMP ` e acerta
    VP8X/RIFF; HEIC zera no lugar os bytes dos itens Exif e XMP (nenhum offset muda). A orientação
    da câmera, quando não é a normal, fica num EXIF mínimo só com ela (sem isso fotos antigas
    apareceriam deitadas). Arquivo que não dá para entender com segurança (corrompido, formato
    desconhecido, HEIC com Exif por referência ou com metadados fora do normal) não é mexido e
    volta `unsupported`. Nunca lança, e o custo é linear e limitado (ver ajustes da revisão).
  - Edge Function `supabase/functions/strip-exif` (segredo `EXIF_STRIP_SECRET`, mais
    `EXIF_STRIP_SECRET_PREVIOUS` opcional para trocar sem janela de 401; `--no-verify-jwt`):
    baixa com a service role, limpa e regrava no mesmo caminho (upsert, mesmo Content-Type).
    Aceita também o corpo de um Database Webhook do painel (plano B).
  - Gatilho `objects_strip_exif` (migration `20261212120600_exif_limpeza.sql`): AFTER INSERT em
    `storage.objects` só nos dois buckets, chamando a função via `pg_net`; URL e segredo vêm do
    Vault (`exif_strip_url`, `exif_strip_secret`). Sem `pg_net`/Vault/segredos não faz nada; erro
    vira aviso e nunca barra o envio.
  - Sem loop: o gatilho é só de INSERT e a regravação é um upsert sobre a linha existente (UPDATE);
    além disso a segunda passada dá `clean` e a função não regrava.
  - Fotos que já existem: `scripts/storage/strip-exif-existing.mjs` (idempotente; simulação por
    padrão, `--apply` para gravar; `--bucket=`, `--prefix=`, `--since=<ISO>`), mesma limpeza.
  - Passos de produção, plano B, medição da janela da CDN, mitigação de reserva e limites
    conhecidos: `docs/release/exif-limpeza.md`. Decisão: `spec/adr/0011-limpeza-exif-no-servidor.md`.
  - **Ajustes da revisão do PR #61:**
    - HEIC hostil podia prender a CPU por minutos: (a) campos do `iloc` com tamanho 0 faziam cada
      item rodar até 65535 voltas sem avançar; (b) a checagem por trecho relia o arquivo inteiro
      para cada item Exif. Agora os tamanhos são validados em {0, 4, 8}, item que não é metadado é
      pulado sem ler os trechos, o laço fica preso ao tamanho do `iloc`, os metadados têm no máximo
      64 trechos (`heic_too_many_extents`) e a soma deles não passa do tamanho do arquivo
      (`heic_extents_too_large`); a zeragem é uma passada só. Os mesmos arquivos hostis não
      terminavam em 20 s na versão anterior; agora terminam em 17 ms e 3 ms.
    - Script: `--apply` obrigatório para gravar; opção booleana com valor (`--apply=false`),
      repetida, desconhecida ou sem valor é recusada; `--since=<ISO>` para o repasse não baixar tudo.
    - Teste SQL renomeado para `15_exif_limpeza.sql`; a regravação é testada pelo caminho real do
      storage-api (índice único temporário + `insert ... on conflict (bucket_id, name) do update`);
      confere `prosecdef`, `search_path` vazio e que o gatilho é só AFTER INSERT.
    - Guia: medir a janela da CDN (URL normal x `?nocache=`, `cf-cache-status`/`age`), ordem na
      troca de segredo (secrets set antes do Vault, com o anterior aceito durante a troca) e a
      mitigação de reserva (esconder dos outros, na primeira hora, a foto de captura com "Local
      privado" — implementada depois no PR #64, ver abaixo).
    - ADR-0011 registrado.
  - **PR #64 (fix/foto-privada-cdn) — mitigação da janela da CDN, medida na release:**
    - Medido no DEPLOY-001: depois da limpeza, a CDN do Storage serviu a cópia antiga (com EXIF)
      mesmo em download autenticado sem parâmetro anti-cache (até o `max-age` de 3600 s).
    - `get_feed` (migration `20261212120900_foto_privada_primeira_hora.sql`) devolve a foto nula
      para os **outros** quando a captura tem "Local privado" e o objeto no Storage tem menos de
      65 min (conta pela criação do objeto, então cobre a troca de foto na edição); o dono sempre
      vê. Rankings já excluem capturas privadas; o perfil público usa o `get_feed`. Decisão: D-27.
    - Script de limpeza baixa com parâmetro anti-cache (a cópia da CDN dava falso "a limpar").
    - Limite de 1 s nos testes de tempo do HEIC hostil (206 ms no CI com cobertura dava falso
      alarme; o caso hostil levava > 20 s).
    - Teste: `supabase/tests/16_foto_privada_primeira_hora.sql` (CA-1..CA-5).
- **Teste que cobre o bug:** `supabase/functions/_shared/exif.test.ts` — JPEG com GPS no EXIF
  (little e big-endian) sai sem APP1 e igual byte a byte ao JPEG sem metadados; XMP/MPF/IPTC/COM e
  imagem secundária depois do EOI saem; ICC/Adobe ficam; orientação 6 vira EXIF mínimo sem o IFD do
  GPS; segunda passada = `clean`; PNG/WebP/HEIC equivalentes; arquivo sem metadados passa igual;
  arquivo cortado em qualquer ponto ou com qualquer byte trocado não lança; HEIC hostil de 3–4 MB
  (iloc com tamanhos 0, milhares de itens Exif, trechos demais ou maiores que o arquivo) termina em
  menos de 1 s (limite do PR #64). Antes do fix falhavam (módulo inexistente). `supabase/tests/15_exif_limpeza.sql`
  (CI `integration`): gatilho instalado, só AFTER INSERT, `security definer` com `search_path` vazio
  e fora do alcance do app; sem pg_net/Vault/segredo não chama; foto de captura (via RLS) e de
  pesqueiro chamam com URL/segredo do Vault; outro bucket não chama; a regravação pelo upsert do
  storage-api (`on conflict do update`) não chama de novo, e o mesmo upsert num caminho novo chama;
  erro no pg_net não barra o envio. O script foi exercitado contra um mock local do Storage
  (simulação sem gravar, `--apply`, segunda rodada sem regravar, `--since`, opções inválidas).
- **PR / commit:** [PR #61](https://github.com/SchulzeEdi/fishingdex/pull/61) · commits `c87d464` (correção) e os ajustes da revisão (merge `cb40584`) ·
  [PR #64](https://github.com/SchulzeEdi/fishingdex/pull/64) (merge `d97a71f`)
- **Corrigido em:** SPRINT-008 — em produção pelo [DEPLOY-001](../deploys/DEPLOY-001-release-fase-a.md)
  (2026-12-09, main `507b566`):
  - segredo `EXIF_STRIP_SECRET` (fora do repositório), Edge Function `strip-exif` publicada com
    `--no-verify-jwt` (com segredo → `not_found`; sem segredo → 401), Vault `exif_strip_url` +
    `exif_strip_secret`;
  - fotos existentes: 1 foto; simulação → `--apply` → limpa (EXIF removido, sem GPS);
  - `db push --remote` com `20261212120600_exif_limpeza` e `20261212120900_foto_privada_primeira_hora`;
    gatilho `objects_strip_exif` ativo.
- **Próximos passos (débitos, não reabrem o bug):**
  - **DT-20** — app 1.2.0 tira o EXIF já no aparelho antes do envio (fecha a janela entre o envio e
    a limpeza no servidor, inclusive o cache da CDN, e o GPS de captura pública).
  - **DT-19** — retentativa da limpeza no servidor (o `pg_net` não repete): pg_cron horário ou
    script com `--since` depois de cada release.

---
**Gate para fechar:** teste que reproduzia o bug passa; origem registrada; STATUS atualizado.
