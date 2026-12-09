import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { withTimeout } from './timeout';

const timeoutError = () => new Error('tempo esgotado');

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('withTimeout', () => {
  it('devolve o resultado quando a tarefa termina antes do prazo', async () => {
    await expect(withTimeout(Promise.resolve(42), 1000, timeoutError)).resolves.toBe(42);
  });

  it('repassa o erro da própria tarefa', async () => {
    await expect(
      withTimeout(Promise.reject(new Error('falhou')), 1000, timeoutError),
    ).rejects.toThrow('falhou');
  });

  it('rejeita com o erro de tempo esgotado quando a tarefa não responde', async () => {
    const settled = withTimeout(new Promise(() => undefined), 1000, timeoutError).catch(
      (e: unknown) => e,
    );

    await vi.advanceTimersByTimeAsync(999);
    expect(vi.getTimerCount()).toBe(1);
    await vi.advanceTimersByTimeAsync(1);

    expect(await settled).toEqual(new Error('tempo esgotado'));
  });

  it('limpa o relógio quando a tarefa termina (não deixa timer pendurado)', async () => {
    await withTimeout(Promise.resolve('ok'), 1000, timeoutError);
    expect(vi.getTimerCount()).toBe(0);
  });
});
