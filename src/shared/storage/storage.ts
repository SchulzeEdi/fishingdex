import { AppError, getSupabase, toAppError } from '@/shared/api';
import { withTimeout } from '@/shared/lib';

import { imageExtension } from './image-type';
// read-image.ts no app, read-image.web.ts no site (o Metro escolhe pela plataforma).
import { readImageForUpload } from './read-image';

/** Tempo máximo para preparar e enviar uma foto: o botão "salvando" nunca gira para sempre. */
export const UPLOAD_TIMEOUT_MS = 90_000;

/**
 * Envia uma imagem local para um bucket público e devolve a URL pública. `basePath` vem SEM
 * extensão: ela sai do tipo real da imagem preparada (no site a foto é reduzida e recodificada
 * antes, e a URI `blob:` não tem extensão).
 */
export async function uploadPublicImage(
  bucketId: string,
  basePath: string,
  localUri: string,
): Promise<string> {
  const bucket = getSupabase().storage.from(bucketId);
  const send = async (): Promise<string> => {
    const image = await readImageForUpload(localUri);
    const path = `${basePath}.${imageExtension(image.contentType)}`;
    const { error } = await bucket.upload(path, image.body, {
      contentType: image.contentType,
      upsert: false,
    });
    if (error) throw error;
    return path;
  };
  let path: string;
  try {
    path = await withTimeout(
      send(),
      UPLOAD_TIMEOUT_MS,
      () => new AppError('network', 'upload_timeout'),
    );
  } catch (e) {
    throw toAppError(e);
  }
  return bucket.getPublicUrl(path).data.publicUrl;
}

/** Caminho dentro do bucket a partir da URL pública (null se não for deste bucket). */
export function storagePathFromPublicUrl(bucketId: string, url: string): string | null {
  const marker = `/storage/v1/object/public/${bucketId}/`;
  const at = url.indexOf(marker);
  return at < 0 ? null : decodeURIComponent(url.slice(at + marker.length).split('?')[0] ?? '');
}
