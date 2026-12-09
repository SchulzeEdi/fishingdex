// BUG-002: tira os metadados com GPS (EXIF/XMP...) das fotos que JÁ estão nos buckets públicos
// catch-photos e fishery-photos — as antigas do site (arquivo original da câmera) e as do app
// Android. Usa a mesma limpeza da Edge Function strip-exif (supabase/functions/_shared/exif.ts):
// baixa, limpa e regrava no mesmo caminho (a URL não muda). Idempotente: foto já limpa não é
// regravada, então pode rodar quantas vezes precisar.
//
// Rodado pelo dono, com a chave de serviço num arquivo FORA do repositório (nunca no CI).
// Sem --apply é só simulação (lista o que limparia e não grava nada):
//   node --experimental-strip-types --env-file=<arquivo.env> scripts/storage/strip-exif-existing.mjs
//   node --experimental-strip-types --env-file=<arquivo.env> scripts/storage/strip-exif-existing.mjs --apply
// Opções:
//   --apply            grava as fotos limpas (sem ela, nada é gravado)
//   --dry-run          simulação explícita (o padrão); não combina com --apply
//   --bucket=<id>      só catch-photos ou só fishery-photos (padrão: os dois)
//   --prefix=<pasta>   só uma pasta (ex.: o uid de uma conta de teste)
//   --since=<ISO>      só fotos enviadas a partir desta data/hora (ex.: 2026-12-10T12:00:00Z),
//                      para a rodada de repasse não baixar tudo de novo
// Variáveis: SUPABASE_URL (ou EXPO_PUBLIC_SUPABASE_URL) e SUPABASE_SERVICE_ROLE_KEY.
// Passo a passo de produção: docs/release/exif-limpeza.md.
import { createClient } from '@supabase/supabase-js';

import {
  EXIF_BUCKETS,
  contentTypeFor,
  stripImageMetadata,
} from '../../supabase/functions/_shared/exif.ts';

const FLAGS = new Set(['apply', 'dry-run']);
const VALUES = new Set(['bucket', 'prefix', 'since']);

/** Lê as opções; erro claro (e sai) para opção desconhecida, repetida ou no formato errado. */
function parseArgs(argv) {
  const opts = {};
  for (const arg of argv) {
    const match = /^--([a-z-]+)(?:=(.*))?$/.exec(arg);
    const [, name, value] = match ?? [];
    if (!name || (!FLAGS.has(name) && !VALUES.has(name))) {
      usage(`opção desconhecida: ${arg}`);
    } else if (name in opts) {
      usage(`opção repetida: --${name}`);
    } else if (FLAGS.has(name) && value !== undefined) {
      usage(`--${name} não recebe valor (use só --${name})`);
    } else if (VALUES.has(name) && !value) {
      usage(`--${name} precisa de valor (--${name}=...)`);
    }
    opts[name] = value ?? true;
  }
  return opts;
}

function usage(message) {
  console.error(message);
  console.error('Uso: [--apply | --dry-run] [--bucket=<id>] [--prefix=<pasta>] [--since=<ISO>]');
  process.exit(2);
}

const opts = parseArgs(process.argv.slice(2));
if (opts.apply && opts['dry-run']) usage('--apply e --dry-run não combinam');
const apply = opts.apply === true;
const onlyBucket = opts.bucket ?? null;
const prefix = (opts.prefix ?? '').replace(/^\/+|\/+$/g, '');
const since = opts.since ? new Date(opts.since) : null;
if (onlyBucket !== null && !EXIF_BUCKETS.includes(onlyBucket)) {
  usage(`--bucket precisa ser ${EXIF_BUCKETS.join(' ou ')}`);
}
if (prefix.split('/').some((part) => part === '..')) usage('--prefix não pode ter ".."');
if (since && Number.isNaN(since.getTime())) {
  usage(`--since inválido: ${opts.since} (use ISO, ex.: 2026-12-10T12:00:00Z)`);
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
      else if (item.name !== PLACEHOLDER) {
        yield { path, metadata: item.metadata ?? {}, createdAt: item.created_at ?? null };
      }
    }
    if (data.length < PAGE) return;
  }
}

/** "max-age=3600" → "3600" (o upload do supabase-js recebe só os segundos). */
const cacheSeconds = (cacheControl) => /max-age=(\d+)/.exec(cacheControl ?? '')?.[1] ?? '3600';

const counts = { total: 0, older: 0, clean: 0, stripped: 0, unsupported: 0, failed: 0 };
/** Antes de --since? (sem data no Storage, entra: melhor baixar à toa que pular foto com GPS). */
const isOlder = (createdAt) => since !== null && createdAt !== null && new Date(createdAt) < since;
const buckets = onlyBucket ? [onlyBucket] : [...EXIF_BUCKETS];
console.log(
  `${apply ? '' : '[simulação — nada é gravado sem --apply] '}limpando ${buckets.join(', ')}` +
    `${prefix ? ` (pasta ${prefix})` : ''}${since ? ` (enviadas desde ${since.toISOString()})` : ''}`,
);

for (const id of buckets) {
  const bucket = supabase.storage.from(id);
  for await (const file of listFiles(bucket, prefix)) {
    if (isOlder(file.createdAt)) {
      counts.older++;
      continue;
    }
    counts.total++;
    const where = `${id}/${file.path}`;
    try {
      // Com parâmetro anti-cache: sem ele, a CDN do Storage devolve a cópia guardada (até 1 h),
      // inclusive no download autenticado, e uma foto já limpa apareceria como "a limpar".
      const res = await fetch(`${url}/storage/v1/object/${id}/${file.path}?t=${Date.now()}`, {
        headers: { Authorization: `Bearer ${key}`, apikey: key },
      });
      if (!res.ok) throw new Error(`download ${res.status}`);
      const result = stripImageMetadata(new Uint8Array(await res.arrayBuffer()));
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
      if (!apply) {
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
  `\n${counts.total} foto(s): ${counts.clean} já limpa(s), ` +
    `${counts.stripped} ${apply ? 'limpa(s)' : 'a limpar'}, ${counts.unsupported} ignorada(s), ` +
    `${counts.failed} com erro${since ? `; ${counts.older} anterior(es) a --since, não baixada(s)` : ''}.`,
);
process.exitCode = counts.failed > 0 ? 1 : 0;
