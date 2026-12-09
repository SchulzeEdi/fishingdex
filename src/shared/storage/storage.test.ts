import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AppError } from '@/shared/api';

import { uploadPublicImage } from './storage';
import { UPLOAD_TIMEOUT_MS as APP_UPLOAD_TIMEOUT_MS } from './upload-timeout';
import { UPLOAD_TIMEOUT_MS as WEB_UPLOAD_TIMEOUT_MS } from './upload-timeout.web';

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

  it('prazo por plataforma: 300 s no app (foto de 1,5–3,5 MB, sinal fraco), 90 s no site', () => {
    expect(APP_UPLOAD_TIMEOUT_MS).toBe(300_000);
    expect(WEB_UPLOAD_TIMEOUT_MS).toBe(90_000);
  });

  it('no app, envio lento passando de 90 s não é derrubado; só falha no prazo do app', async () => {
    vi.useFakeTimers();
    mocks.upload.mockReturnValue(new Promise(() => undefined));

    let outcome: unknown = 'pendente';
    const done = uploadPublicImage('catch-photos', 'u1/p_abc', 'file:///cache/p.jpg').then(
      () => (outcome = 'ok'),
      (e: unknown) => (outcome = e),
    );
    await vi.advanceTimersByTimeAsync(WEB_UPLOAD_TIMEOUT_MS);
    expect(outcome).toBe('pendente');

    await vi.advanceTimersByTimeAsync(APP_UPLOAD_TIMEOUT_MS - WEB_UPLOAD_TIMEOUT_MS);
    await done;
    expect(outcome).toBeInstanceOf(AppError);
    expect((outcome as AppError).code).toBe('network');
  });

  it('no site não fica preso: se o envio não responder, falha com erro de rede em 90 s', async () => {
    // Carrega o storage como o Metro faz no site (upload-timeout.web.ts no lugar de upload-timeout.ts).
    vi.resetModules();
    vi.doMock('./upload-timeout', () => import('./upload-timeout.web'));
    const web = await import('./storage');
    vi.useFakeTimers();
    mocks.upload.mockReturnValue(new Promise(() => undefined));

    const settled = web
      .uploadPublicImage('catch-photos', 'u1/p_abc', BLOB_URI)
      .catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(WEB_UPLOAD_TIMEOUT_MS);

    expect(await settled).toMatchObject({ code: 'network' });
    vi.doUnmock('./upload-timeout');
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
