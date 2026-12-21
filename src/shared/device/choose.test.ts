import { beforeEach, describe, expect, it, vi } from 'vitest';

import { chooseOption } from './choose';

type AlertButton = { text: string; style?: string; onPress: () => void };
type AlertOptions = { cancelable: boolean; onDismiss: () => void };

const rn = vi.hoisted(() => ({ Platform: { OS: 'android' as string }, Alert: { alert: vi.fn() } }));

vi.mock('react-native', () => rn);

const OPTIONS = {
  title: 'Adicionar foto',
  options: [
    { value: 'camera' as const, label: 'Tirar foto' },
    { value: 'library' as const, label: 'Galeria' },
  ],
  cancelLabel: 'Cancelar',
  webDefault: 'library' as const,
};

function lastAlert(): { title: string; buttons: AlertButton[]; options: AlertOptions } {
  const [title, , buttons, options] = rn.Alert.alert.mock.calls.at(-1)!;
  return { title, buttons, options };
}

beforeEach(() => {
  rn.Alert.alert.mockReset();
  rn.Platform.OS = 'android';
});

describe('chooseOption no app', () => {
  it('mostra o cancelar e depois as opções (no Android o último é o principal)', () => {
    void chooseOption(OPTIONS);
    const { title, buttons } = lastAlert();
    expect(title).toBe('Adicionar foto');
    expect(buttons.map((b) => b.text)).toEqual(['Cancelar', 'Tirar foto', 'Galeria']);
    expect(buttons[0]!.style).toBe('cancel');
  });

  it('devolve o valor da opção tocada', async () => {
    const choice = chooseOption(OPTIONS);
    lastAlert().buttons[2]!.onPress();
    await expect(choice).resolves.toBe('library');
  });

  it('cancelar ou tocar fora devolve null', async () => {
    const cancel = chooseOption(OPTIONS);
    lastAlert().buttons[0]!.onPress();
    await expect(cancel).resolves.toBeNull();

    const outside = chooseOption(OPTIONS);
    lastAlert().options.onDismiss();
    await expect(outside).resolves.toBeNull();
  });

  it('nunca passa de duas opções (o Android só mostra três botões)', () => {
    void chooseOption({
      ...OPTIONS,
      options: [...OPTIONS.options, { value: 'camera', label: 'Extra' }],
    });
    expect(lastAlert().buttons).toHaveLength(3);
  });
});

describe('chooseOption no site', () => {
  it('segue direto com o valor padrão, sem Alert', async () => {
    rn.Platform.OS = 'web';
    await expect(chooseOption(OPTIONS)).resolves.toBe('library');
    expect(rn.Alert.alert).not.toHaveBeenCalled();
  });
});
