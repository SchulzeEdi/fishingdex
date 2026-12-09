import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

export type FisheryPhotoResult =
  | { status: 'ok'; uri: string }
  | { status: 'cancelled' }
  | { status: 'denied' }
  | { status: 'unsupported' };

const OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  allowsEditing: true,
  aspect: [16, 9],
  // App: comprimida pelo seletor (cabe nos 5 MB do Storage e carrega rápido na lista). No site o
  // seletor ignora `quality`/`allowsEditing`: a redução é feita antes do envio (shared/storage).
  quality: 0.7,
};

/** Foto do pesqueiro pela câmera ou galeria (Photo Picker do Android, sem permissão de arquivos). */
export async function pickFisheryPhoto(source: 'camera' | 'library'): Promise<FisheryPhotoResult> {
  if (source === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return { status: 'denied' };
  }
  const result =
    source === 'camera' ? await ImagePicker.launchCameraAsync(OPTIONS) : await ImagePicker.launchImageLibraryAsync(OPTIONS);
  const asset = result.canceled ? null : result.assets[0];
  if (!asset) return { status: 'cancelled' };
  // Site: o navegador não conseguiu abrir a foto (ex.: HEIC no Chrome) e o seletor devolve 0 x 0.
  if (Platform.OS === 'web' && (!asset.width || !asset.height)) return { status: 'unsupported' };
  return { status: 'ok', uri: asset.uri };
}
