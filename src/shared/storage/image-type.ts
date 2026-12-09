/** Limite de tamanho dos buckets de foto (`file_size_limit` de catch-photos e fishery-photos). */
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

/** Imagem pronta para subir: os bytes e o tipo real deles. */
export interface UploadImage {
  body: ArrayBuffer | Blob;
  contentType: string;
}

/**
 * Tipo pela extensão do arquivo. Só serve para URI de arquivo do app (`file://...jpg`); no site a
 * URI é `blob:` (sem extensão) e o tipo vem da imagem preparada (ver read-image.web.ts).
 */
export function imageContentType(uri: string): string {
  const ext = uri.split('?')[0]?.split('.').pop()?.toLowerCase();
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  if (ext === 'heic') return 'image/heic';
  return 'image/jpeg';
}

/** Extensão do arquivo para o tipo (jpg para jpeg). */
export function imageExtension(contentType: string): string {
  const sub = contentType.split(';')[0]?.split('/')[1] ?? 'jpeg';
  return sub === 'jpeg' ? 'jpg' : sub;
}
