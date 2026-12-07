import { beforeEach, describe, expect, it } from 'vitest';

import { catchActions, catchStore } from './catch-store';

const entry = (id: string) => ({
  id,
  userId: 'u1',
  speciesId: 'tilapia',
  sizeCm: 30,
  caughtAt: '2026-11-27T10:00:00Z',
  isPrivate: false,
});

describe('catchActions', () => {
  beforeEach(async () => {
    await catchStore.reset();
  });

  it('carrega do servidor e marca o estado', () => {
    catchActions.loading();
    expect(catchStore.getState().status).toBe('loading');
    catchActions.loaded([entry('a')]);
    expect(catchStore.getState()).toMatchObject({ status: 'ready', mine: [{ id: 'a' }] });
    catchActions.failed();
    expect(catchStore.getState().status).toBe('error');
  });

  it('adiciona no topo sem duplicar, remove e limpa', () => {
    catchActions.add(entry('a'));
    catchActions.add(entry('b'));
    catchActions.add(entry('a'));
    expect(catchStore.getState().mine.map((c) => c.id)).toEqual(['a', 'b']);
    catchActions.remove('a');
    expect(catchStore.getState().mine.map((c) => c.id)).toEqual(['b']);
    catchActions.clear();
    expect(catchStore.getState()).toEqual({ status: 'idle', mine: [], covers: {} });
  });

  it('guarda a capa escolhida, volta para a foto da espécie e esquece capa apagada', () => {
    catchActions.loaded([entry('a'), entry('b')]);
    catchActions.coversLoaded({ tilapia: 'a' });
    catchActions.setCover('traira', 'b');
    expect(catchStore.getState().covers).toEqual({ tilapia: 'a', traira: 'b' });
    catchActions.setCover('traira', null);
    expect(catchStore.getState().covers).toEqual({ tilapia: 'a' });
    // recarregar as capturas não perde as capas
    catchActions.loaded([entry('a')]);
    expect(catchStore.getState().covers).toEqual({ tilapia: 'a' });
    catchActions.remove('a');
    expect(catchStore.getState().covers).toEqual({});
  });

  it('edição troca a captura e solta a capa que deixou de valer', () => {
    const withPhoto = { ...entry('a'), photoUrl: 'https://x/a.jpg' };
    catchActions.loaded([withPhoto, entry('b')]);
    catchActions.coversLoaded({ tilapia: 'a' });
    // mesma espécie, com foto: a capa continua
    catchActions.update({ ...withPhoto, sizeCm: 45 });
    expect(catchStore.getState().mine.find((c) => c.id === 'a')?.sizeCm).toBe(45);
    expect(catchStore.getState().covers).toEqual({ tilapia: 'a' });
    // tirou a foto: volta para a foto da espécie
    catchActions.update({ ...withPhoto, photoUrl: null });
    expect(catchStore.getState().covers).toEqual({});
    // trocou a espécie: a capa da antiga sai
    catchActions.coversLoaded({ tilapia: 'a' });
    catchActions.update({ ...withPhoto, speciesId: 'traira' });
    expect(catchStore.getState().covers).toEqual({});
    expect(catchStore.getState().mine.map((c) => c.id)).toEqual(['a', 'b']);
  });
});
