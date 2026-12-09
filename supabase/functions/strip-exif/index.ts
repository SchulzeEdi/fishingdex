// BUG-002: tira o GPS (EXIF/XMP...) das fotos públicas logo depois do envio, para qualquer cliente
// (inclusive os apps já publicados, que mandam a foto com o EXIF da câmera).
// Chamada pelo banco: gatilho em storage.objects (INSERT em catch-photos/fishery-photos) via pg_net
// — migration 20261212120600_exif_limpeza.sql. Também aceita o corpo de um Database Webhook do
// painel. Autenticada pelo segredo EXIF_STRIP_SECRET (Authorization: Bearer ...); publicar com
// --no-verify-jwt. Baixa com a service role, limpa (_shared/exif.ts) e regrava no mesmo caminho.
//
// Sem loop: a regravação é um upsert sobre a linha que já existe (UPDATE em storage.objects), e o
// gatilho é só de INSERT. E se fosse chamada de novo, a segunda passada dá `clean` e não regrava.
//
// Troca de segredo sem janela de 401: EXIF_STRIP_SECRET_PREVIOUS (opcional) também vale enquanto
// o Vault ainda manda o segredo antigo (passo a passo em docs/release/exif-limpeza.md).
import { adminClient, json } from '../_shared/admin.ts';
import { contentTypeFor, parseStripRequest, stripImageMetadata } from '../_shared/exif.ts';

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function authorized(header: string): boolean {
  const secrets = [Deno.env.get('EXIF_STRIP_SECRET'), Deno.env.get('EXIF_STRIP_SECRET_PREVIOUS')];
  return secrets.some((secret) => !!secret && timingSafeEqual(header, `Bearer ${secret}`));
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  if (!authorized(req.headers.get('Authorization') ?? '')) {
    return json({ error: 'unauthorized' }, 401);
  }

  let target;
  try {
    target = parseStripRequest(await req.json());
  } catch {
    target = null;
  }
  if (!target) return json({ error: 'bad_request' }, 400);
  const where = `${target.bucket}/${target.name}`;

  const bucket = adminClient().storage.from(target.bucket);
  const { data: file, error: downloadError } = await bucket.download(target.name);
  if (downloadError || !file) {
    // Apagada antes da limpeza (captura desfeita, conta excluída...): nada a limpar.
    // O Storage responde "Object not found" com HTTP 404 ou com 400 + statusCode "404".
    const err = downloadError as { status?: number; statusCode?: string } | null;
    if (err?.status === 404 || err?.statusCode === '404') {
      return json({ ok: true, status: 'not_found' });
    }
    console.error('strip-exif: download', where, downloadError?.message);
    return json({ error: 'download_failed' }, 502);
  }

  const result = stripImageMetadata(new Uint8Array(await file.arrayBuffer()));
  if (result.status === 'unsupported') {
    // Fica como está; o script scripts/storage/strip-exif-existing.mjs lista estes para revisão.
    console.warn('strip-exif: unsupported', where, result.reason);
    return json({ ok: true, status: 'unsupported', reason: result.reason });
  }
  if (result.status === 'clean') return json({ ok: true, status: 'clean' });

  const { error: uploadError } = await bucket.upload(target.name, result.bytes, {
    upsert: true,
    contentType: file.type || contentTypeFor(result.format),
    cacheControl: '3600',
  });
  if (uploadError) {
    console.error('strip-exif: upload', where, uploadError.message);
    return json({ error: 'save_failed' }, 500);
  }
  console.log('strip-exif: stripped', where, result.removed.join(','));
  return json({ ok: true, status: 'stripped', removed: result.removed });
});
