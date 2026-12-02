import { catchActions, insertCatch, type Catch, type NewCatch } from '@/entities/catch';
import { sessionStore } from '@/entities/user';
import { AppError } from '@/shared/api';
import { imageContentType, imageExtension, uploadPublicImage } from '@/shared/storage';
import { createId } from '@/shared/lib';

const BUCKET = 'catch-photos';

/** Envia a foto para o Storage (pasta do usuário) e devolve a URL pública. */
export async function uploadCatchPhoto(localUri: string): Promise<string> {
  const uid = sessionStore.getState().profile?.id;
  if (!uid) throw new AppError('not_authenticated');
  const path = `${uid}/${createId('p')}.${imageExtension(imageContentType(localUri))}`;
  return uploadPublicImage(BUCKET, path, localUri);
}

/** Registra no servidor (foto antes, se houver) e já coloca no diário local. */
export async function registerCatch(input: Omit<NewCatch, 'photoUrl'> & { photoUri?: string | null }): Promise<Catch> {
  const photoUrl = input.photoUri ? await uploadCatchPhoto(input.photoUri) : null;
  const created = await insertCatch({ ...input, photoUrl });
  catchActions.add(created);
  return created;
}
