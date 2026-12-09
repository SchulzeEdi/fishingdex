import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { confirmAction } from './confirm';

type AlertButton = { text: string; style: string; onPress: () => void };
type AlertOptions = { cancelable: boolean; onDismiss: () => void };

const rn = vi.hoisted(() => ({ Platform: { OS: 'web' as string }, Alert: { alert: vi.fn() } }));

vi.mock('react-native', () => rn);

const g = globalThis as { confirm?: (text: string) => boolean };

const OPTIONS = {
  title: 'Excluir captura',
  message: 'Não dá para desfazer.',
  confirmLabel: 'Excluir',
  cancelLabel: 'Cancelar',
};

/** Último Alert.alert do app: botões e opções. */
function lastAlert(): {
  title: string;
  message: string;
  buttons: AlertButton[];
  options: AlertOptions;
} {
  const [title, message, buttons, options] = rn.Alert.alert.mock.calls.at(-1)!;
  return { title, message, buttons, options };
}

beforeEach(() => {
  rn.Alert.alert.mockReset();
});

afterEach(() => {
  delete g.confirm;
});

describe('confirmAction no site', () => {
  beforeEach(() => {
    rn.Platform.OS = 'web';
  });

  it('usa o confirm() do navegador e devolve "sim"', async () => {
    const ask = vi.fn(() => true);
    g.confirm = ask;

    await expect(confirmAction({ ...OPTIONS, destructive: true })).resolves.toBe(true);
    expect(ask).toHaveBeenCalledWith('Excluir captura\n\nNão dá para desfazer.');
    expect(rn.Alert.alert).not.toHaveBeenCalled();
  });

  it('devolve "não" quando o usuário cancela no confirm()', async () => {
    g.confirm = vi.fn(() => false);

    await expect(confirmAction({ ...OPTIONS, destructive: true })).resolves.toBe(false);
  });

  it('sem confirm() disponível, ação destrutiva NÃO é confirmada sozinha', async () => {
    delete g.confirm;

    await expect(confirmAction({ ...OPTIONS, destructive: true })).resolves.toBe(false);
  });

  it('sem confirm() disponível, ação não destrutiva segue', async () => {
    delete g.confirm;

    await expect(confirmAction(OPTIONS)).resolves.toBe(true);
  });
});

describe('confirmAction no app', () => {
  beforeEach(() => {
    rn.Platform.OS = 'android';
  });

  it('abre o Alert com cancelar e confirmar destrutivo; confirmar devolve "sim"', async () => {
    const answer = confirmAction({ ...OPTIONS, destructive: true });
    const { title, message, buttons, options } = lastAlert();

    expect(title).toBe('Excluir captura');
    expect(message).toBe('Não dá para desfazer.');
    expect(buttons.map((b) => [b.text, b.style])).toEqual([
      ['Cancelar', 'cancel'],
      ['Excluir', 'destructive'],
    ]);
    expect(options.cancelable).toBe(true);

    buttons[1]!.onPress();
    await expect(answer).resolves.toBe(true);
  });

  it('cancelar devolve "não"', async () => {
    const answer = confirmAction({ ...OPTIONS, destructive: true });

    lastAlert().buttons[0]!.onPress();
    await expect(answer).resolves.toBe(false);
  });

  it('fechar o Alert (toque fora / voltar) devolve "não"', async () => {
    const answer = confirmAction({ ...OPTIONS, destructive: true });

    lastAlert().options.onDismiss();
    await expect(answer).resolves.toBe(false);
  });

  it('ação não destrutiva usa o estilo padrão no botão de confirmar', () => {
    void confirmAction(OPTIONS);

    expect(lastAlert().buttons[1]!.style).toBe('default');
  });
});
