/**
 * Corre `task` contra um relógio: se não terminar em `ms`, rejeita com o erro de `onTimeout`.
 * Garante que quem espera (ex.: um botão "carregando") sempre é liberado. A tarefa em si não é
 * cancelada — uma requisição lenta pode terminar depois, em segundo plano.
 */
export function withTimeout<T>(task: Promise<T>, ms: number, onTimeout: () => Error): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(onTimeout()), ms);
  });
  return Promise.race([task, deadline]).finally(() => clearTimeout(timer));
}
