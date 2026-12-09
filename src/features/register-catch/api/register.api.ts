import { catchActions, insertCatch, type Catch, type NewCatch } from '@/entities/catch';
import { sessionStore } from '@/entities/user';
import { AppError } from '@/shared/api';
import { createId, withTimeout } from '@/shared/lib';
import { uploadPublicImage } from '@/shared/storage';

const BUCKET = 'catch-photos';

/**
 * Tempo máximo para gravar a captura depois da foto: o botão "salvando" sempre volta (BUG-001).
 * Estourou = `save_timeout`: o insert não é cancelado e pode ter gravado (a tela pede para conferir
 * o diário antes de tentar de novo — idempotência de verdade é o DT-14).
 */
export const SAVE_TIMEOUT_MS = 30_000;

/** Envia a foto para o Storage (pasta do usuário) e devolve a URL pública. */
export async function uploadCatchPhoto(localUri: string): Promise<string> {
  const uid = sessionStore.getState().profile?.id;
  if (!uid) throw new AppError('not_authenticated');
  // A extensão sai do tipo real da foto preparada (no site a URI é blob:, sem extensão).
  return uploadPublicImage(BUCKET, `${uid}/${createId('p')}`, localUri);
}

/** Registra no servidor (foto antes, se houver) e já coloca no diário local. */
export async function registerCatch(input: Omit<NewCatch, 'photoUrl'> & { photoUri?: string | null }): Promise<Catch> {
  const photoUrl = input.photoUri ? await uploadCatchPhoto(input.photoUri) : null;
  const created = await withTimeout(
    insertCatch({ ...input, photoUrl }),
    SAVE_TIMEOUT_MS,
    () => new AppError('save_timeout'),
  );
  catchActions.add(created);
  return created;
}
