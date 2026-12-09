import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Catch } from '@/entities/catch';
import { AppError } from '@/shared/api';

import { SAVE_TIMEOUT_MS, registerCatch } from './register.api';

const mocks = vi.hoisted(() => ({
  insertCatch: vi.fn(),
  add: vi.fn(),
  upload: vi.fn(),
  profile: { id: 'u1' } as { id: string } | null,
}));

vi.mock('@/entities/catch', () => ({
  insertCatch: (...args: unknown[]) => mocks.insertCatch(...args),
  catchActions: { add: (...args: unknown[]) => mocks.add(...args) },
}));
vi.mock('@/entities/user', () => ({
  sessionStore: { getState: () => ({ profile: mocks.profile }) },
}));
vi.mock('@/shared/storage', () => ({
  uploadPublicImage: (...args: unknown[]) => mocks.upload(...args),
}));

const INPUT = { speciesId: 'traira', sizeCm: 42, isPrivate: false };
const CREATED = { id: 'c1', speciesId: 'traira', sizeCm: 42 } as Catch;

beforeEach(() => {
  mocks.insertCatch.mockReset();
  mocks.add.mockReset();
  mocks.upload.mockReset();
  mocks.profile = { id: 'u1' };
  mocks.insertCatch.mockResolvedValue(CREATED);
  mocks.upload.mockResolvedValue(
    'https://cdn.test/storage/v1/object/public/catch-photos/u1/p_x.jpg',
  );
});

afterEach(() => {
  vi.useRealTimers();
});

describe('registerCatch', () => {
  it('sobe a foto antes (pasta do usuário, caminho sem extensão) e grava com a URL pública', async () => {
    const created = await registerCatch({ ...INPUT, photoUri: 'blob:https://fishingdex.app/x' });

    const [bucket, basePath, uri] = mocks.upload.mock.calls[0]!;
    expect(bucket).toBe('catch-photos');
    expect(basePath).toMatch(/^u1\/p_[a-z0-9]+$/);
    expect(uri).toBe('blob:https://fishingdex.app/x');
    expect(mocks.insertCatch).toHaveBeenCalledWith(
      expect.objectContaining({ photoUrl: expect.stringContaining('/catch-photos/u1/') }),
    );
    expect(mocks.add).toHaveBeenCalledWith(CREATED);
    expect(created).toBe(CREATED);
  });

  it('sem foto não chama o Storage', async () => {
    await registerCatch({ ...INPUT, photoUri: null });

    expect(mocks.upload).not.toHaveBeenCalled();
    expect(mocks.insertCatch).toHaveBeenCalledWith(expect.objectContaining({ photoUrl: null }));
  });

  it('gravação que não responde falha em 30 s com save_timeout e não entra no diário (BUG-001)', async () => {
    vi.useFakeTimers();
    mocks.insertCatch.mockReturnValue(new Promise(() => undefined));

    let outcome: unknown = 'pendente';
    const done = registerCatch(INPUT).then(
      () => (outcome = 'ok'),
      (e: unknown) => (outcome = e),
    );
    await vi.advanceTimersByTimeAsync(SAVE_TIMEOUT_MS - 1);
    expect(outcome).toBe('pendente');

    await vi.advanceTimersByTimeAsync(1);
    await done;
    expect(SAVE_TIMEOUT_MS).toBe(30_000);
    expect(outcome).toBeInstanceOf(AppError);
    expect((outcome as AppError).code).toBe('save_timeout');
    expect(mocks.add).not.toHaveBeenCalled();
  });

  it('sem sessão não sobe a foto', async () => {
    mocks.profile = null;

    await expect(registerCatch({ ...INPUT, photoUri: 'blob:x' })).rejects.toMatchObject({
      code: 'not_authenticated',
    });
    expect(mocks.insertCatch).not.toHaveBeenCalled();
  });
});
