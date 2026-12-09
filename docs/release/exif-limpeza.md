# Fotos públicas sem GPS (BUG-002): passos de produção

O que entra (PR do BUG-002; decisão em `spec/adr/0011-limpeza-exif-no-servidor.md`):

- **Edge Function `strip-exif`** (`supabase/functions/strip-exif/`): recebe o aviso de foto nova,
  baixa com a service role, tira os metadados (EXIF/XMP com GPS) e regrava no mesmo caminho.
  A limpeza em si é `supabase/functions/_shared/exif.ts` (testada no vitest).
- **Gatilho** (`supabase/migrations/20261212120600_exif_limpeza.sql`): cada INSERT em
  `storage.objects` nos buckets `catch-photos` e `fishery-photos` chama a função via `pg_net`.
  Sem `pg_net`, sem Vault ou sem os segredos, não faz nada.
- **Script** `scripts/storage/strip-exif-existing.mjs`: aplica a mesma limpeza às fotos que já
  estão nos buckets. Idempotente; **sem `--apply` é só simulação** (não grava nada).

> **Ordem importa.** O `db push` aplica junto a migration do T-12 (`20261212120000_free_visivel`),
> que abre as fotos de todos no feed/rankings/perfil. Por isso a função e o script vêm **antes** do
> `db push`. O script roda de novo **depois**, para pegar o que entrou no intervalo.

## 1. Segredo da função

1. Gerar um segredo e guardar FORA do repositório (ex.: `C:/Users/edibo/.secrets/fishingdex/`):
   `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
2. `npx supabase secrets set EXIF_STRIP_SECRET=<segredo>`

## 2. Publicar a função

1. `npx supabase functions deploy strip-exif --no-verify-jwt`
   (quem chama é o banco, sem login; a segurança é o segredo no `Authorization`).
2. Conferir (não grava nada; PowerShell 7):
   ```powershell
   curl.exe -i -X POST https://mfikwhzvkwdthfraghad.supabase.co/functions/v1/strip-exif `
     -H "Authorization: Bearer <segredo>" -H "Content-Type: application/json" `
     -d '{"bucket":"catch-photos","name":"nao/existe.jpg"}'
   ```
   → `{"ok":true,"status":"not_found"}`. Sem o header → `401`.

## 3. Configurar o gatilho (Vault)

Em Database › Extensions, conferir que `pg_net` (já usado pelas notificações) e `supabase_vault`
estão ligados. No SQL Editor:

```sql
select vault.create_secret('https://mfikwhzvkwdthfraghad.supabase.co/functions/v1/strip-exif', 'exif_strip_url');
select vault.create_secret('<segredo do passo 1>', 'exif_strip_secret');
```

### Trocar o segredo depois (sem janela de 401)

A ordem importa: **primeiro a função passa a aceitar o novo, depois o Vault passa a mandá-lo.**
Trocar o Vault antes faria o banco mandar um segredo que a função ainda não conhece, e as fotos
enviadas nesse intervalo ficariam sem limpeza (o `pg_net` não tenta de novo).

1. `npx supabase secrets set EXIF_STRIP_SECRET=<novo> EXIF_STRIP_SECRET_PREVIOUS=<antigo>`
   (a função aceita os dois).
2. `select vault.update_secret(id, '<novo>') from vault.secrets where name = 'exif_strip_secret';`
3. `npx supabase secrets unset EXIF_STRIP_SECRET_PREVIOUS`
4. Repassar o script com `--since=<hora do passo 1>` (passo 4.3), por garantia.

## 4. Limpar as fotos que já existem (antes do `db push`)

1. Criar um arquivo FORA do repositório, ex.: `C:/Users/edibo/.secrets/fishingdex/service.env`:
   ```
   SUPABASE_URL=https://mfikwhzvkwdthfraghad.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=<chave service_role / secret — Project Settings › API Keys>
   ```
2. Simular (padrão, não grava nada):
   `node --experimental-strip-types --env-file=C:/Users/edibo/.secrets/fishingdex/service.env scripts/storage/strip-exif-existing.mjs`
   (opcional: `--prefix=<uid de uma conta de teste>` para testar só uma pasta; `--bucket=catch-photos`).
   Anotar a hora em que começou (ISO, UTC): é o `--since` do repasse no passo 6.3.
3. Conferir a lista e gravar: o mesmo comando com `--apply`.
4. Linhas `ignorada` = arquivo que a limpeza não entende com segurança (corrompido, formato
   desconhecido, HEIC com o Exif guardado por referência ou com metadados fora do normal). Abrir
   cada um e decidir (apagar ou reenviar convertido). O resumo no fim mostra quantas.

## 5. Migration

1. `npx supabase db push --remote --dry-run` → deve listar `20261212120600_exif_limpeza.sql`
   (junto das outras pendentes, como a do T-12).
2. `npx supabase db push --remote`. Se aparecer o aviso
   `BUG-002: sem permissão para criar o gatilho objects_strip_exif` → ir para o **plano B**.
3. Conferir que o gatilho existe:
   ```sql
   select tgname from pg_trigger
   where tgrelid = 'storage.objects'::regclass and tgname = 'objects_strip_exif';
   ```

## 6. Testar ponta a ponta, medir a janela da CDN e repassar o script

1. No app Android publicado, com a localização da câmera ligada, registrar uma captura com foto
   marcando "Local privado". Abrir a captura no app logo em seguida (é o que acontece de verdade:
   o app busca a foto pela URL pública segundos depois do envio).
2. Uns 10 s depois, comparar a URL normal (a que a CDN pode ter guardado) com a mesma URL com
   `?nocache=<ts>` (passa direto pela CDN e mostra o arquivo atual). No PowerShell:
   ```powershell
   $url = "<url pública da foto>"; $ts = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
   curl.exe -s -D normal.txt -o normal.jpg $url
   curl.exe -s -D direto.txt -o direto.jpg "${url}?nocache=$ts"
   Select-String -Pattern '^(cf-cache-status|age):' normal.txt, direto.txt
   exiftool normal.jpg | Select-String GPS
   exiftool direto.jpg | Select-String GPS
   ```
   - `direto.jpg` sem `GPS` → a limpeza no servidor funcionou.
   - `normal.jpg` sem `GPS` → sem janela da CDN neste teste.
   - `normal.jpg` **com** `GPS` e `cf-cache-status: HIT` → a janela é real: a CDN guardou a versão
     anterior à limpeza; o `age` diz há quantos segundos, e ela dura até o `max-age` do
     `cache-control` (3600 s nos envios do app). Repetir a cada ~15 min até sumir para medir a
     janela e, se for real, aplicar a **mitigação de reserva** abaixo.
3. Ver as respostas da função:
   `select status_code, content::text from net._http_response order by created desc limit 5;`
   e Dashboard › Edge Functions › strip-exif › Logs.
4. Repassar o script só no que entrou desde o passo 4.2:
   `... scripts/storage/strip-exif-existing.mjs --since=<hora anotada no 4.2> --apply`.

## Mitigação de reserva (se a janela da CDN for real) — implementada no PR #64

> **Situação (2026-12-09, DEPLOY-001):** a janela foi medida e é real (a CDN serviu a cópia com
> EXIF até em download autenticado sem anti-cache). Adotada no **PR #64** (D-27): só o `get_feed`
> precisou mudar (rankings já excluem capturas privadas; o perfil público usa o `get_feed`), e a
> hora conta pela **criação do objeto** no Storage (65 min), não pelo `caught_at` — migration
> `20261212120900_foto_privada_primeira_hora.sql`, teste `supabase/tests/16_*`. O texto abaixo é a
> proposta original.

Esconder dos **outros** usuários o `photo_url` de capturas com "Local privado" na primeira hora
depois do registro (`caught_at`, carimbado no servidor), tempo maior que o `max-age` da CDN. Nas RPCs
que devolvem a foto para terceiros (`get_feed`, rankings, perfil público):
`case when c.is_private and c.user_id <> auth.uid() and c.caught_at > now() - interval '1 hour' then null else c.photo_url end`.
O dono continua vendo a foto. Pontos a resolver se for adotada: o ranking exige foto (tratar como
"foto chegando", sem tirar a captura da lista) e, se a edição da captura permitir trocar a foto,
contar a hora pelo objeto no Storage, não pelo `caught_at`. Some de vez com o app 1.2.0 limpando a
foto no aparelho.

## Plano B (sem permissão para o gatilho)

Database › Webhooks › Create: tabela `storage.objects`, evento **Insert**, HTTP POST para
`https://mfikwhzvkwdthfraghad.supabase.co/functions/v1/strip-exif`, header
`Authorization: Bearer <segredo>`. A função aceita o corpo do webhook (`record.bucket_id`,
`record.name`) e recusa outros buckets (400, sem efeito). Se nem isso der: rodar o script do
passo 4 periodicamente (com `--since`) até o app 1.2.0.

## Desligar

- Na hora: `delete from vault.secrets where name = 'exif_strip_url';` → o gatilho para de chamar.
- De vez: nova migration com `drop trigger objects_strip_exif on storage.objects;`.

## Limites conhecidos

- **CDN:** a URL não muda. Se alguém abrir a foto nos segundos entre o envio e a limpeza (o
  próprio app costuma abrir logo), a CDN pode servir a versão com EXIF até o `max-age` (3600 s nos
  envios do app). Com Smart CDN (plano Pro) a regravação invalida o cache em cerca de 1 min. Medir
  no passo 6.2; fecha de vez com a limpeza no aparelho (app 1.2.0).
- **Sem nova tentativa:** o `pg_net` não repete a chamada. Se a função falhar (fora do ar, tempo
  esgotado), a foto fica com EXIF até a próxima rodada do script; repassar com `--since` depois de
  cada release.
- **HEIC:** os bytes do Exif e do XMP são zerados no lugar (nenhum offset muda). Exif guardado por
  referência a outro item ou fora do arquivo não é mexido e aparece como `ignorada`. Arquivo com
  metadados fora do normal (mais de 64 trechos, ou trechos que somam mais que o arquivo) também é
  recusado, para a limpeza nunca prender a CPU.
- **Corrida rara:** foto apagada exatamente entre o download e a regravação da função pode voltar
  (a regravação é um upsert). Sobra só o arquivo, sem captura apontando para ele.
