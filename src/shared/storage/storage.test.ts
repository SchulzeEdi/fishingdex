import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AppError } from '@/shared/api';

import { UPLOAD_TIMEOUT_MS, uploadPublicImage } from './storage';

// BUG-001: no site a URI da foto é `blob:` (sem extensão) e o arquivo é o original da câmera.
const BLOB_URI = 'blob:https://fishingdex.app/6f1c2d9e-traira';

const mocks = vi.hoisted(() => ({
  order: [] as string[],
  readImageForUpload: vi.fn(),
  upload: vi.fn(),
  getPublicUrl: vi.fn((path: string) => ({
    data: { publicUrl: `https://cdn.test/storage/v1/object/public/catch-photos/${path}` },
  })),
}));

vi.mock('./read-image', () => ({
  readImageForUpload: (uri: string) => {
    mocks.order.push('prepare');
    return mocks.readImageForUpload(uri);
  },
}));

vi.mock('@/shared/api', async () => {
  const errors = await vi.importActual<typeof import('@/shared/api/errors')>('@/shared/api/errors');
  return {
    ...errors,
    getSupabase: () => ({
      storage: {
        from: () => ({
          upload: (...args: unknown[]) => {
            mocks.order.push('upload');
            return mocks.upload(...args);
          },
          getPublicUrl: mocks.getPublicUrl,
        }),
      },
    }),
  };
});

const compressed = new Blob([new Uint8Array(300 * 1024)], { type: 'image/jpeg' });

beforeEach(() => {
  mocks.order.length = 0;
  mocks.readImageForUpload.mockReset();
  mocks.upload.mockReset();
  mocks.readImageForUpload.mockResolvedValue({ body: compressed, contentType: 'image/jpeg' });
  mocks.upload.mockResolvedValue({ data: { path: 'x' }, error: null });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('uploadPublicImage (BUG-001)', () => {
  it('prepara (comprime) a foto antes de enviar e envia a versão preparada, não o original', async () => {
    const url = await uploadPublicImage('catch-photos', 'u1/p_abc', BLOB_URI);

    expect(mocks.order).toEqual(['prepare', 'upload']);
    expect(mocks.readImageForUpload).toHaveBeenCalledWith(BLOB_URI);
    const [path, body, options] = mocks.upload.mock.calls[0]!;
    expect(path).toBe('u1/p_abc.jpg');
    expect(body).toBe(compressed);
    expect(options).toMatchObject({ contentType: 'image/jpeg', upsert: false });
    expect(url).toBe('https://cdn.test/storage/v1/object/public/catch-photos/u1/p_abc.jpg');
  });

  it('para URI blob: o tipo e a extensão vêm da imagem preparada, não do fim da URI', async () => {
    mocks.readImageForUpload.mockResolvedValue({
      body: new Blob([new Uint8Array(10)], { type: 'image/png' }),
      contentType: 'image/png',
    });

    await uploadPublicImage('catch-photos', 'u1/p_abc', BLOB_URI);

    const [path, , options] = mocks.upload.mock.calls[0]!;
    expect(path).toBe('u1/p_abc.png');
    expect(options).toMatchObject({ contentType: 'image/png' });
  });

  it('não fica preso: se o envio não responder, falha com erro de rede no tempo limite', async () => {
    vi.useFakeTimers();
    mocks.upload.mockReturnValue(new Promise(() => undefined));

    const pending = uploadPublicImage('catch-photos', 'u1/p_abc', BLOB_URI);
    const settled = pending.catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(UPLOAD_TIMEOUT_MS);

    const error = await settled;
    expect(error).toBeInstanceOf(AppError);
    expect((error as AppError).code).toBe('network');
  });

  it('foto acima do limite do bucket (413) vira "foto grande demais", não erro genérico', async () => {
    mocks.upload.mockResolvedValue({
      data: null,
      error: {
        message: 'The object exceeded the maximum allowed size',
        status: 413,
        statusCode: '413',
      },
    });

    await expect(uploadPublicImage('catch-photos', 'u1/p_abc', BLOB_URI)).rejects.toMatchObject({
      code: 'photo_too_large',
    });
  });

  it('foto que o navegador não lê (HEIC no Chrome) chega como erro claro, sem enviar nada', async () => {
    mocks.readImageForUpload.mockRejectedValue(new AppError('photo_unsupported'));

    await expect(uploadPublicImage('catch-photos', 'u1/p_abc', BLOB_URI)).rejects.toMatchObject({
      code: 'photo_unsupported',
    });
    expect(mocks.upload).not.toHaveBeenCalled();
  });
});
