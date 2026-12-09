import { AppError } from '@/shared/api';
import { withTimeout } from '@/shared/lib';

import { MAX_UPLOAD_BYTES, type UploadImage } from './image-type';

// Site (BUG-001): o expo-image-picker no navegador IGNORA `quality` e `allowsEditing` e devolve o
// arquivo original da câmera (vários MB, às vezes HEIC) numa URI `blob:`. Aqui a foto é reduzida e
// recodificada em JPEG no canvas antes de subir — cabe com folga nos 5 MB do bucket e, de quebra,
// sai sem os metadados EXIF (inclusive GPS) do original.

/** Lado maior da foto enviada pelo site: nítida nas telas do app, leve no 4G (~200–600 KB). */
export const WEB_MAX_SIDE = 1600;
export const WEB_JPEG_QUALITY = 0.7;
/** Formato que o navegador não conhece não pode deixar o envio esperando para sempre. */
export const DECODE_TIMEOUT_MS = 20_000;

export interface DecodedImage {
  width: number;
  height: number;
  /** Imagem decodificada pelo navegador (desenhada no canvas). */
  source?: CanvasImageSource;
}

/** Decodificar e recodificar a imagem (injetável para testar fora do navegador). */
export interface WebImageCodec {
  decode(uri: string): Promise<DecodedImage>;
  encode(
    image: DecodedImage,
    width: number,
    height: number,
    type: string,
    quality: number,
  ): Promise<Blob | null>;
}

/** Tamanho que cabe em `maxSide` pelo lado maior, mantendo a proporção (nunca amplia). */
export function fitWithin(
  width: number,
  height: number,
  maxSide: number,
): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (longest <= maxSide) return { width, height };
  const scale = maxSide / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

const browserCodec: WebImageCodec = {
  decode: (uri) =>
    new Promise((resolve, reject) => {
      const img = new Image();
      // naturalWidth/Height e o drawImage já respeitam a orientação EXIF nos navegadores atuais.
      img.onload = () =>
        resolve({ width: img.naturalWidth, height: img.naturalHeight, source: img });
      img.onerror = () => reject(new Error('decode_failed'));
      img.src = uri;
    }),
  encode: (image, width, height, type, quality) =>
    new Promise((resolve) => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx || !image.source) {
        resolve(null);
        return;
      }
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(image.source, 0, 0, width, height);
      canvas.toBlob(resolve, type, quality);
    }),
};

/**
 * Site: decodifica a foto escolhida, reduz para no máximo {@link WEB_MAX_SIDE} px e recodifica em
 * JPEG. O tipo enviado é o do arquivo gerado (não o fim da URI `blob:`, que não tem extensão).
 * Foto que o navegador não lê (ex.: HEIC no Chrome) vira `photo_unsupported`, sem travar.
 */
export async function readImageForUpload(
  uri: string,
  codec: WebImageCodec = browserCodec,
): Promise<UploadImage> {
  let image: DecodedImage;
  try {
    image = await withTimeout(
      codec.decode(uri),
      DECODE_TIMEOUT_MS,
      () => new AppError('photo_unsupported', 'decode_timeout'),
    );
  } catch (e) {
    throw e instanceof AppError ? e : new AppError('photo_unsupported', 'decode_failed');
  }
  if (!image.width || !image.height) throw new AppError('photo_unsupported', 'decode_failed');

  const size = fitWithin(image.width, image.height, WEB_MAX_SIDE);
  let blob: Blob | null;
  try {
    blob = await codec.encode(image, size.width, size.height, 'image/jpeg', WEB_JPEG_QUALITY);
  } catch {
    blob = null;
  }
  if (!blob || blob.size === 0) throw new AppError('photo_unsupported', 'encode_failed');
  if (blob.size > MAX_UPLOAD_BYTES) throw new AppError('photo_too_large');
  return { body: blob, contentType: blob.type || 'image/jpeg' };
}
