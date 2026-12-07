import {
  catchActions,
  deleteCatch,
  updateCatch,
  type Catch,
  type CatchPatch,
} from '@/entities/catch';
import { getSupabase } from '@/shared/api';
import { storagePathFromPublicUrl } from '@/shared/storage';

import type { PhotoEdit } from '../model/catch-edit';
import { uploadCatchPhoto } from './register.api';

const BUCKET = 'catch-photos';

/** Apaga o arquivo da foto no Storage (melhor esforço: a captura é o que importa). */
async function removeCatchPhoto(url: string | null | undefined): Promise<void> {
  const path = url ? storagePathFromPublicUrl(BUCKET, url) : null;
  if (!path) return;
  await getSupabase()
    .storage.from(BUCKET)
    .remove([path])
    .catch(() => undefined);
}

/**
 * Salva a edição (CHG-010): sobe a foto nova antes, atualiza a captura e só então apaga a foto
 * antiga. Se o servidor recusar, a foto nova que subiu é apagada.
 */
export async function editCatch(
  original: Catch,
  input: Omit<CatchPatch, 'photoUrl'> & { photo: PhotoEdit },
): Promise<Catch> {
  const { photo, ...fields } = input;
  const photoUrl =
    photo.kind === 'new'
      ? await uploadCatchPhoto(photo.localUri)
      : photo.kind === 'remove'
        ? null
        : (original.photoUrl ?? null);
  let updated: Catch;
  try {
    updated = await updateCatch(original.id, { ...fields, photoUrl });
  } catch (e) {
    if (photo.kind === 'new') await removeCatchPhoto(photoUrl);
    throw e;
  }
  catchActions.update(updated);
  if (original.photoUrl && original.photoUrl !== updated.photoUrl)
    await removeCatchPhoto(original.photoUrl);
  return updated;
}

/** Exclui a captura e a foto dela. */
export async function deleteMyCatch(entry: Catch): Promise<void> {
  await deleteCatch(entry.id);
  catchActions.remove(entry.id);
  await removeCatchPhoto(entry.photoUrl);
}
