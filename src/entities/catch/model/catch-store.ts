import { createPersistedStore, useStore } from '@/shared/lib';

import type { Catch } from './catch';

export type CatchesStatus = 'idle' | 'loading' | 'ready' | 'error';

interface CatchState {
  status: CatchesStatus;
  /** Capturas do usuário logado (espelho do servidor nesta sessão). */
  mine: Catch[];
  /** Capa escolhida na Coleção: espécie → captura (sem entrada = foto da espécie; CHG-009). */
  covers: Record<string, string>;
}

const EMPTY: readonly Catch[] = [];
const NO_COVERS: Readonly<Record<string, string>> = {};

export const catchStore = createPersistedStore<CatchState>({
  key: 'fishingdex.catches',
  version: 2,
  initial: { status: 'idle', mine: [], covers: {} },
  persist: false,
});

export const catchActions = {
  loading() {
    catchStore.setState((s) => ({ ...s, status: 'loading' }));
  },
  loaded(list: Catch[]) {
    catchStore.setState((s) => ({ ...s, status: 'ready', mine: list }));
  },
  failed() {
    catchStore.setState((s) => ({ ...s, status: 'error' }));
  },
  add(entry: Catch) {
    catchStore.setState((s) => ({
      ...s,
      mine: [entry, ...s.mine.filter((c) => c.id !== entry.id)],
    }));
  },
  /** Troca pela versão editada; capa que deixou de valer (outra espécie ou sem foto) sai. */
  update(entry: Catch) {
    catchStore.setState((s) => ({
      ...s,
      mine: s.mine.map((c) => (c.id === entry.id ? entry : c)),
      covers: Object.fromEntries(
        Object.entries(s.covers ?? {}).filter(
          ([speciesId, catchId]) =>
            catchId !== entry.id || (speciesId === entry.speciesId && !!entry.photoUrl),
        ),
      ),
    }));
  },
  remove(id: string) {
    catchStore.setState((s) => ({
      ...s,
      mine: s.mine.filter((c) => c.id !== id),
      // Captura apagada deixa de ser capa (o banco faz o mesmo com on delete set null).
      covers: Object.fromEntries(
        Object.entries(s.covers ?? {}).filter(([, catchId]) => catchId !== id),
      ),
    }));
  },
  coversLoaded(covers: Record<string, string>) {
    catchStore.setState((s) => ({ ...s, covers }));
  },
  /** null = volta para a foto da espécie. */
  setCover(speciesId: string, catchId: string | null) {
    catchStore.setState((s) => {
      const covers = { ...(s.covers ?? {}) };
      if (catchId) covers[speciesId] = catchId;
      else delete covers[speciesId];
      return { ...s, covers };
    });
  },
  clear() {
    catchStore.setState(() => ({ status: 'idle', mine: [], covers: {} }));
  },
};

export function useMyCatches(): readonly Catch[] {
  return useStore(catchStore, (s) => s.mine ?? EMPTY);
}

/** Capas escolhidas na Coleção (espécie → id da captura). */
export function useDexCovers(): Readonly<Record<string, string>> {
  return useStore(catchStore, (s) => s.covers ?? NO_COVERS);
}

export function useMyCatchesStatus(): CatchesStatus {
  return useStore(catchStore, (s) => s.status);
}
