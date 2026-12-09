import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppError } from '@/shared/api';

import { MAX_UPLOAD_BYTES } from './image-type';
import {
  DECODE_TIMEOUT_MS,
  WEB_JPEG_QUALITY,
  WEB_MAX_SIDE,
  fitWithin,
  readImageForUpload,
  type DecodedImage,
  type WebImageCodec,
} from './read-image.web';

// BUG-001: no site o expo-image-picker ignora `quality`/`allowsEditing` e devolve o arquivo original
// da câmera (vários MB). A foto tem de ser reduzida no navegador antes de subir.
const BLOB_URI = 'blob:https://fishingdex.app/6f1c2d9e-traira';

const blobOf = (bytes: number, type: string) => new Blob([new Uint8Array(bytes)], { type });

function fakeCodec(
  image: DecodedImage = { width: 4032, height: 3024 },
  overrides: Partial<WebImageCodec> = {},
): WebImageCodec & { decode: ReturnType<typeof vi.fn>; encode: ReturnType<typeof vi.fn> } {
  return {
    decode: vi.fn(async () => image),
    encode: vi.fn(async (_img: DecodedImage, _w: number, _h: number, type: string) =>
      blobOf(420 * 1024, type),
    ),
    ...overrides,
  } as WebImageCodec & { decode: ReturnType<typeof vi.fn>; encode: ReturnType<typeof vi.fn> };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('fitWithin', () => {
  it('reduz pelo lado maior mantendo a proporção', () => {
    expect(fitWithin(4032, 3024, 1600)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(3024, 4032, 1600)).toEqual({ width: 1200, height: 1600 });
  });

  it('não amplia imagem que já cabe', () => {
    expect(fitWithin(800, 600, 1600)).toEqual({ width: 800, height: 600 });
  });
});

describe('readImageForUpload no site (BUG-001)', () => {
  it('reduz a foto da câmera (12 MP) e recodifica em JPEG antes de subir', async () => {
    const image = { width: 4032, height: 3024 };
    const codec = fakeCodec(image);

    const result = await readImageForUpload(BLOB_URI, codec);

    expect(codec.decode).toHaveBeenCalledWith(BLOB_URI);
    expect(codec.encode).toHaveBeenCalledWith(image, 1600, 1200, 'image/jpeg', WEB_JPEG_QUALITY);
    expect(WEB_MAX_SIDE).toBe(1600);
    expect(result.contentType).toBe('image/jpeg');
    expect(result.body).toBeInstanceOf(Blob);
    expect((result.body as Blob).size).toBeLessThan(MAX_UPLOAD_BYTES);
  });

  it('o tipo enviado é o do arquivo gerado (navegador sem JPEG no canvas devolve PNG)', async () => {
    const codec = fakeCodec(undefined, {
      encode: vi.fn(async () => blobOf(900 * 1024, 'image/png')),
    });

    const result = await readImageForUpload(BLOB_URI, codec);

    expect(result.contentType).toBe('image/png');
  });

  it('foto que o navegador não decodifica (HEIC no Chrome) dá erro claro', async () => {
    const codec = fakeCodec(undefined, {
      decode: vi.fn(async () => Promise.reject(new Error('decode'))),
    });

    await expect(readImageForUpload(BLOB_URI, codec)).rejects.toMatchObject({
      code: 'photo_unsupported',
    });
  });

  it('imagem decodificada sem tamanho (0 x 0) também é recusada', async () => {
    const codec = fakeCodec({ width: 0, height: 0 });

    await expect(readImageForUpload(BLOB_URI, codec)).rejects.toMatchObject({
      code: 'photo_unsupported',
    });
    expect(codec.encode).not.toHaveBeenCalled();
  });

  it('decodificação que nunca termina não trava: falha no tempo limite', async () => {
    vi.useFakeTimers();
    const codec = fakeCodec(undefined, {
      decode: vi.fn(() => new Promise<DecodedImage>(() => undefined)),
    });

    const settled = readImageForUpload(BLOB_URI, codec).catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(DECODE_TIMEOUT_MS);

    const error = await settled;
    expect(error).toBeInstanceOf(AppError);
    expect((error as AppError).code).toBe('photo_unsupported');
  });

  it('canvas que não gera arquivo dá erro claro', async () => {
    const codec = fakeCodec(undefined, { encode: vi.fn(async () => null) });

    await expect(readImageForUpload(BLOB_URI, codec)).rejects.toMatchObject({
      code: 'photo_unsupported',
    });
  });

  it('se mesmo reduzida passar do limite do bucket, avisa "foto grande demais"', async () => {
    const codec = fakeCodec(undefined, {
      encode: vi.fn(async () => blobOf(MAX_UPLOAD_BYTES + 1, 'image/jpeg')),
    });

    await expect(readImageForUpload(BLOB_URI, codec)).rejects.toMatchObject({
      code: 'photo_too_large',
    });
  });
});
