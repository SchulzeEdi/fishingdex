import * as Location from 'expo-location';

export type LocationResult =
  | { status: 'ok'; lat: number; lng: number }
  | { status: 'denied' }
  | { status: 'unavailable' };

/** Quem ignora o pedido de permissão (comum no navegador) não fica esperando para sempre. */
const TIMEOUT_MS = 12_000;

async function locate(accuracy: 'approximate' | 'precise'): Promise<LocationResult> {
  const perm = await Location.requestForegroundPermissionsAsync();
  if (!perm.granted) return { status: 'denied' };
  if (accuracy === 'approximate') {
    const last = await Location.getLastKnownPositionAsync({ maxAge: 30 * 60_000 });
    if (last) return { status: 'ok', lat: last.coords.latitude, lng: last.coords.longitude };
  }
  const current = await Location.getCurrentPositionAsync({
    accuracy: accuracy === 'precise' ? Location.Accuracy.High : Location.Accuracy.Balanced,
  });
  return { status: 'ok', lat: current.coords.latitude, lng: current.coords.longitude };
}

/**
 * Posição do aparelho só enquanto o app está aberto (sem segundo plano). `approximate` serve para
 * "perto de mim"; `precise` para marcar um ponto (o dono no próprio pesqueiro).
 */
export async function getDeviceLocation(accuracy: 'approximate' | 'precise' = 'approximate'): Promise<LocationResult> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<LocationResult>((resolve) => {
    timer = setTimeout(() => resolve({ status: 'unavailable' }), TIMEOUT_MS);
  });
  try {
    return await Promise.race([locate(accuracy), timeout]);
  } catch {
    return { status: 'unavailable' };
  } finally {
    clearTimeout(timer);
  }
}
