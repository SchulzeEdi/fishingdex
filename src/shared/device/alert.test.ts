import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { showAlert } from './alert';

// BUG-001: no site o erro do envio era mostrado com Alert.alert, que no react-native-web não faz
// nada (o usuário via o botão parar e nenhuma mensagem).
const rn = vi.hoisted(() => ({ Platform: { OS: 'web' as string }, Alert: { alert: vi.fn() } }));

vi.mock('react-native', () => rn);

const g = globalThis as { alert?: (text: string) => void };
let browserAlert: ReturnType<typeof vi.fn>;

beforeEach(() => {
  rn.Alert.alert.mockReset();
  browserAlert = vi.fn();
  g.alert = browserAlert;
});

afterEach(() => {
  delete g.alert;
});

describe('showAlert', () => {
  it('no site usa o alert() do navegador com título e mensagem', () => {
    rn.Platform.OS = 'web';

    showAlert('Sem conexão', 'Sem conexão. Confira a internet.');

    expect(browserAlert).toHaveBeenCalledWith('Sem conexão\n\nSem conexão. Confira a internet.');
    expect(rn.Alert.alert).not.toHaveBeenCalled();
  });

  it('no site, sem mensagem, mostra só o título', () => {
    rn.Platform.OS = 'web';

    showAlert('Salvo');

    expect(browserAlert).toHaveBeenCalledWith('Salvo');
  });

  it('no site sem window.alert (SSR) não quebra', () => {
    rn.Platform.OS = 'web';
    delete g.alert;

    expect(() => showAlert('Título', 'Mensagem')).not.toThrow();
  });

  it('no app continua usando o Alert nativo', () => {
    rn.Platform.OS = 'android';

    showAlert('Sem conexão', 'Sem conexão. Confira a internet.');

    expect(rn.Alert.alert).toHaveBeenCalledWith('Sem conexão', 'Sem conexão. Confira a internet.');
    expect(browserAlert).not.toHaveBeenCalled();
  });
});
