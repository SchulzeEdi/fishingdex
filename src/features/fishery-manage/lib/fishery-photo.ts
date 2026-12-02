import * as ImagePicker from 'expo-image-picker';

export type FisheryPhotoResult = { status: 'ok'; uri: string } | { status: 'cancelled' } | { status: 'denied' };

const OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  allowsEditing: true,
  aspect: [16, 9],
  // Comprimida: cabe no limite de 5 MB do Storage e carrega rápido na lista.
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
  return asset ? { status: 'ok', uri: asset.uri } : { status: 'cancelled' };
}
