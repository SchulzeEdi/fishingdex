import { File } from 'expo-file-system';

import { imageContentType, type UploadImage } from './image-type';

/**
 * App (Android/iOS): a foto já vem recortada e comprimida pelo seletor (`quality` 0.7), então só
 * lê os bytes do arquivo. No site vale read-image.web.ts (o seletor web ignora `quality`).
 */
export async function readImageForUpload(uri: string): Promise<UploadImage> {
  return { body: await new File(uri).arrayBuffer(), contentType: imageContentType(uri) };
}
