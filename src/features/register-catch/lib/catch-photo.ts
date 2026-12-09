import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

export type PhotoSource = 'camera' | 'library';
export type PhotoResult =
  | { status: 'ok'; uri: string }
  | { status: 'cancelled' }
  | { status: 'denied' }
  | { status: 'unsupported' };

const OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  allowsEditing: true,
  aspect: [4, 3],
  // App: foto comprimida pelo seletor (sobe rápido no 4G e cabe nos 5 MB do Storage). No site o
  // seletor ignora `quality`/`allowsEditing`: a redução é feita antes do envio (shared/storage).
  quality: 0.7,
};

/** Abre a câmera ou a galeria (Photo Picker do Android, sem permissão de armazenamento). */
export async function pickCatchPhoto(source: PhotoSource): Promise<PhotoResult> {
  if (source === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return { status: 'denied' };
  }
  const result =
    source === 'camera'
      ? await ImagePicker.launchCameraAsync(OPTIONS)
      : await ImagePicker.launchImageLibraryAsync(OPTIONS);
  const asset = result.canceled ? null : result.assets[0];
  if (!asset) return { status: 'cancelled' };
  // Site: o navegador não conseguiu abrir a foto (ex.: HEIC no Chrome) e o seletor devolve 0 x 0.
  if (Platform.OS === 'web' && (!asset.width || !asset.height)) return { status: 'unsupported' };
  return { status: 'ok', uri: asset.uri };
}
