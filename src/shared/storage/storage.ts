import { File } from 'expo-file-system';
import { Platform } from 'react-native';

import { getSupabase, toAppError } from '@/shared/api';

export function imageContentType(uri: string): string {
  const ext = uri.split('?')[0]?.split('.').pop()?.toLowerCase();
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  if (ext === 'heic') return 'image/heic';
  return 'image/jpeg';
}

/** Extensão do arquivo para o tipo (jpg para jpeg). */
export function imageExtension(contentType: string): string {
  const sub = contentType.split('/')[1] ?? 'jpeg';
  return sub === 'jpeg' ? 'jpg' : sub;
}

async function readBytes(uri: string): Promise<ArrayBuffer | Blob> {
  if (Platform.OS === 'web') return (await fetch(uri)).blob();
  return new File(uri).arrayBuffer();
}

/** Envia uma imagem local para um bucket público e devolve a URL pública. */
export async function uploadPublicImage(bucketId: string, path: string, localUri: string): Promise<string> {
  const bucket = getSupabase().storage.from(bucketId);
  try {
    const { error } = await bucket.upload(path, await readBytes(localUri), {
      contentType: imageContentType(localUri),
      upsert: false,
    });
    if (error) throw error;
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
