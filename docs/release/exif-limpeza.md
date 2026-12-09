# Fotos públicas sem GPS (BUG-002): passos de produção

O que entra (PR do BUG-002):

- **Edge Function `strip-exif`** (`supabase/functions/strip-exif/`): recebe o aviso de foto nova,
  baixa com a service role, tira os metadados (EXIF/XMP com GPS) e regrava no mesmo caminho.
  A limpeza em si é `supabase/functions/_shared/exif.ts` (testada no vitest).
- **Gatilho** (`supabase/migrations/20261212120600_exif_limpeza.sql`): cada INSERT em
  `storage.objects` nos buckets `catch-photos` e `fishery-photos` chama a função via `pg_net`.
  Sem `pg_net`, sem Vault ou sem os segredos, não faz nada.
- **Script** `scripts/storage/strip-exif-existing.mjs`: aplica a mesma limpeza às fotos que já
  estão nos buckets. Idempotente, com `--dry-run`.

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
2. Conferir (não grava nada):
   `curl -i -X POST https://mfikwhzvkwdthfraghad.supabase.co/functions/v1/strip-exif -H "Authorization: Bearer <segredo>" -H "Content-Type: application/json" -d "{\"bucket\":\"catch-photos\",\"name\":\"nao/existe.jpg\"}"`
   → `{"ok":true,"status":"not_found"}`. Sem o header → `401`.

## 3. Configurar o gatilho (Vault)

Em Database › Extensions, conferir que `pg_net` (já usado pelas notificações) e `supabase_vault`
estão ligados. No SQL Editor:

```sql
select vault.create_secret('https://mfikwhzvkwdthfraghad.supabase.co/functions/v1/strip-exif', 'exif_strip_url');
select vault.create_secret('<segredo do passo 1>', 'exif_strip_secret');
```

Trocar o segredo depois: `select vault.update_secret(id, '<novo>') from vault.secrets where name = 'exif_strip_secret';`
e `npx supabase secrets set EXIF_STRIP_SECRET=<novo>`.

## 4. Limpar as fotos que já existem (antes do `db push`)

1. Criar um arquivo FORA do repositório, ex.: `C:/Users/edibo/.secrets/fishingdex/service.env`:
   ```
   SUPABASE_URL=https://mfikwhzvkwdthfraghad.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=<chave service_role / secret — Project Settings › API Keys>
   ```
2. Simular: `node --experimental-strip-types --env-file=C:/Users/edibo/.secrets/fishingdex/service.env scripts/storage/strip-exif-existing.mjs --dry-run`
   (opcional: `--prefix=<uid de uma conta de teste>` para testar só uma pasta; `--bucket=catch-photos`).
3. Conferir a lista e rodar de verdade: o mesmo comando sem `--dry-run`.
4. Linhas `ignorada` = arquivo que a limpeza não entende com segurança (corrompido, formato
   desconhecido, HEIC com o Exif guardado por referência). Abrir cada um e decidir (apagar ou
   reenviar convertido). O resumo no fim mostra quantas.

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

## 6. Testar ponta a ponta e repassar o script

1. No app Android publicado, com a localização da câmera ligada, registrar uma captura com foto.
2. Uns 10 s depois, baixar a URL pública da foto e rodar `exiftool <arquivo>.jpg` → nenhuma linha
   `GPS`. Ver as respostas da função:
   `select status_code, content::text from net._http_response order by created desc limit 5;`
   e Dashboard › Edge Functions › strip-exif › Logs.
3. Rodar o passo 4.3 de novo (sem `--dry-run`) para limpar o que foi enviado entre o passo 4 e o 5.

## Plano B (sem permissão para o gatilho)

Database › Webhooks › Create: tabela `storage.objects`, evento **Insert**, HTTP POST para
`https://mfikwhzvkwdthfraghad.supabase.co/functions/v1/strip-exif`, header
`Authorization: Bearer <segredo>`. A função aceita o corpo do webhook (`record.bucket_id`,
`record.name`) e recusa outros buckets (400, sem efeito). Se nem isso der: rodar o script do
passo 4 periodicamente até o app 1.2.0.

## Desligar

- Na hora: `delete from vault.secrets where name = 'exif_strip_url';` → o gatilho para de chamar.
- De vez: nova migration com `drop trigger objects_strip_exif on storage.objects;`.

## Limites conhecidos

- **CDN:** a URL não muda. Se alguém abrir a foto nos segundos entre o envio e a limpeza (o
  próprio app costuma abrir logo), a CDN pode servir a versão com EXIF até o `max-age` (3600 s nos
  envios do app). Com Smart CDN (plano Pro) a regravação invalida o cache em cerca de 1 min. Fecha
  de vez com a limpeza no aparelho (app 1.2.0).
- **Sem nova tentativa:** o `pg_net` não repete a chamada. Se a função falhar (fora do ar, tempo
  esgotado), a foto fica com EXIF até a próxima rodada do script; rodar o script depois de cada
  release.
- **HEIC:** os bytes do Exif e do XMP são zerados no lugar (nenhum offset muda). Exif guardado por
  referência a outro item ou fora do arquivo não é mexido e aparece como `ignorada`.
- **Corrida rara:** foto apagada exatamente entre o download e a regravação da função pode voltar
  (a regravação é um upsert). Sobra só o arquivo, sem captura apontando para ele.
