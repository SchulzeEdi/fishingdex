import { describe, expect, it, vi } from 'vitest';

import { deliverWebImage, type WebShareEnv } from './web-share';

const file = new File([new Uint8Array([1, 2, 3])], 'fishingdex-c1.jpg', { type: 'image/jpeg' });

const domError = (name: string) => Object.assign(new Error(name), { name });

function env(over: Partial<WebShareEnv> = {}) {
  return {
    canShare: vi.fn(() => true),
    share: vi.fn(async () => undefined),
    download: vi.fn(),
    ...over,
  };
}

describe('deliverWebImage', () => {
  it('CA-4: navegador que compartilha arquivo abre a folha do sistema com a imagem', async () => {
    const e = env();
    await expect(deliverWebImage(file, e, 'Compartilhar captura')).resolves.toBe('shared');
    expect(e.share).toHaveBeenCalledWith({ files: [file], title: 'Compartilhar captura' });
    expect(e.download).not.toHaveBeenCalled();
  });

  it('CA-4: sem Web Share de arquivo (ex.: Firefox no PC), baixa a imagem', async () => {
    const noFiles = env({ canShare: vi.fn(() => false) });
    await expect(deliverWebImage(file, noFiles)).resolves.toBe('downloaded');
    expect(noFiles.share).not.toHaveBeenCalled();
    expect(noFiles.download).toHaveBeenCalledWith(file);

    const noApi = env({ canShare: undefined, share: undefined });
    await expect(deliverWebImage(file, noApi)).resolves.toBe('downloaded');
    expect(noApi.download).toHaveBeenCalledWith(file);
  });

  it('CA-4: fechar a folha de compartilhar não baixa nada', async () => {
    const e = env({ share: vi.fn(async () => Promise.reject(domError('AbortError'))) });
    await expect(deliverWebImage(file, e)).resolves.toBe('cancelled');
    expect(e.download).not.toHaveBeenCalled();
  });

  it('CA-4: navegador recusa (gesto expirou, erro) → baixa a imagem', async () => {
    const e = env({ share: vi.fn(async () => Promise.reject(domError('NotAllowedError'))) });
    await expect(deliverWebImage(file, e)).resolves.toBe('downloaded');
    expect(e.download).toHaveBeenCalledWith(file);
  });

  it('CA-4: canShare que lança é tratado como "não compartilha"', async () => {
    const e = env({
      canShare: vi.fn(() => {
        throw new TypeError('bad');
      }),
    });
    await expect(deliverWebImage(file, e)).resolves.toBe('downloaded');
  });
});
