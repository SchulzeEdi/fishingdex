// BUG-002: tira os metadados com GPS (EXIF/XMP...) das fotos que JÁ estão nos buckets públicos
// catch-photos e fishery-photos — as antigas do site (arquivo original da câmera) e as do app
// Android. Usa a mesma limpeza da Edge Function strip-exif (supabase/functions/_shared/exif.ts):
// baixa, limpa e regrava no mesmo caminho (a URL não muda). Idempotente: foto já limpa não é
// regravada, então pode rodar quantas vezes precisar.
//
// Rodado pelo dono, com a chave de serviço num arquivo FORA do repositório (nunca no CI):
//   node --experimental-strip-types --env-file=<arquivo.env> scripts/storage/strip-exif-existing.mjs --dry-run
//   node --experimental-strip-types --env-file=<arquivo.env> scripts/storage/strip-exif-existing.mjs
// Opções:
//   --dry-run          só lista o que limparia (não grava nada)
//   --bucket=<id>      só catch-photos ou só fishery-photos (padrão: os dois)
//   --prefix=<pasta>   só uma pasta (ex.: o uid de uma conta de teste)
// Variáveis: SUPABASE_URL (ou EXPO_PUBLIC_SUPABASE_URL) e SUPABASE_SERVICE_ROLE_KEY.
// Passo a passo de produção: docs/release/exif-limpeza.md.
import { createClient } from '@supabase/supabase-js';

import {
  EXIF_BUCKETS,
  contentTypeFor,
  stripImageMetadata,
} from '../../supabase/functions/_shared/exif.ts';

const KNOWN = ['dry-run', 'bucket', 'prefix'];
const args = process.argv.slice(2);
const option = (name) => {
  const arg = args.find((a) => a === `--${name}` || a.startsWith(`--${name}=`));
  if (!arg) return null;
  return arg.includes('=') ? arg.slice(arg.indexOf('=') + 1) : true;
};
const unknown = args.filter((a) => !KNOWN.some((k) => a === `--${k}` || a.startsWith(`--${k}=`)));
if (unknown.length > 0) {
  console.error(`Opção desconhecida: ${unknown.join(' ')} (use --dry-run, --bucket=, --prefix=)`);
  process.exit(2);
}
const dryRun = option('dry-run') === true;
const onlyBucket = option('bucket');
const prefix = typeof option('prefix') === 'string' ? option('prefix').replace(/^\/+|\/+$/g, '') : '';
if (onlyBucket !== null && !EXIF_BUCKETS.includes(onlyBucket)) {
  console.error(`--bucket precisa ser ${EXIF_BUCKETS.join(' ou ')}`);
  process.exit(2);
}

const url = process.env.SUPABASE_URL ?? process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error('Defina SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY (arquivo .env fora do repositório).');
  process.exit(2);
}

const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const PAGE = 100;
const PLACEHOLDER = '.emptyFolderPlaceholder';

/** Todos os arquivos de uma pasta, descendo nas subpastas (no Storage, pasta = item sem id). */
async function* listFiles(bucket, folder) {
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await bucket.list(folder, {
      limit: PAGE,
      offset,
      sortBy: { column: 'name', order: 'asc' },
    });
    if (error) throw new Error(`listar "${folder || '/'}": ${error.message}`);
    for (const item of data) {
      const path = folder ? `${folder}/${item.name}` : item.name;
      if (item.id === null) yield* listFiles(bucket, path);
      else if (item.name !== PLACEHOLDER) yield { path, metadata: item.metadata ?? {} };
    }
    if (data.length < PAGE) return;
  }
}

/** "max-age=3600" → "3600" (o upload do supabase-js recebe só os segundos). */
const cacheSeconds = (cacheControl) => /max-age=(\d+)/.exec(cacheControl ?? '')?.[1] ?? '3600';

const counts = { total: 0, clean: 0, stripped: 0, unsupported: 0, failed: 0 };
const buckets = onlyBucket ? [onlyBucket] : [...EXIF_BUCKETS];
console.log(`${dryRun ? '[dry-run] ' : ''}limpando ${buckets.join(', ')}${prefix ? ` (pasta ${prefix})` : ''}`);

for (const id of buckets) {
  const bucket = supabase.storage.from(id);
  for await (const file of listFiles(bucket, prefix)) {
    counts.total++;
    const where = `${id}/${file.path}`;
    try {
      const { data, error } = await bucket.download(file.path);
      if (error) throw error;
      const result = stripImageMetadata(new Uint8Array(await data.arrayBuffer()));
      if (result.status === 'clean') {
        counts.clean++;
        continue;
      }
      if (result.status === 'unsupported') {
        counts.unsupported++;
        console.log(`ignorada  ${where} (${result.reason}) — revisar à mão`);
        continue;
      }
      counts.stripped++;
      const removed = result.removed.join(', ');
      if (dryRun) {
        console.log(`limparia  ${where} (${removed})`);
        continue;
      }
      const { error: uploadError } = await bucket.upload(file.path, result.bytes, {
        upsert: true,
        contentType: file.metadata.mimetype || contentTypeFor(result.format),
        cacheControl: cacheSeconds(file.metadata.cacheControl),
      });
      if (uploadError) throw uploadError;
      console.log(`limpa     ${where} (${removed})`);
    } catch (e) {
      counts.failed++;
      console.error(`erro      ${where}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
}

console.log(
  `\n${counts.total} foto(s): ${counts.clean} já limpa(s), ${counts.stripped} ${dryRun ? 'a limpar' : 'limpa(s)'}, ` +
    `${counts.unsupported} ignorada(s), ${counts.failed} com erro.`,
);
process.exitCode = counts.failed > 0 ? 1 : 0;
