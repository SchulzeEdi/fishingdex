import type { ShareOutcome } from '../model/share-flow';

/** O que o navegador oferece (injetado para testar fora dele). */
export interface WebShareEnv {
  /** `navigator.canShare` — diz se aceita compartilhar arquivo. */
  canShare?: (data: { files: File[] }) => boolean;
  /** `navigator.share` (Web Share API nível 2, com arquivos). */
  share?: (data: { files: File[]; title?: string }) => Promise<void>;
  /** Baixa a imagem (link `download`). */
  download: (file: File) => void;
}

const errorName = (e: unknown): string =>
  typeof e === 'object' && e !== null && 'name' in e ? String((e as { name: unknown }).name) : '';

/**
 * Site (T-19 CA-4): abre a folha de compartilhar do sistema com a imagem quando o navegador aceita
 * arquivo (Chrome no Android/Windows, Safari no iPhone/Mac); senão baixa a imagem. Fechar a folha
 * não baixa nada. Se o navegador recusar (ex.: o gesto do toque expirou enquanto o card era
 * gerado), cai no download para o pescador não ficar sem a imagem.
 */
export async function deliverWebImage(
  file: File,
  env: WebShareEnv,
  title?: string,
): Promise<ShareOutcome> {
  let supportsFiles = false;
  try {
    supportsFiles = !!env.share && !!env.canShare?.({ files: [file] });
  } catch {
    supportsFiles = false;
  }
  if (supportsFiles && env.share) {
    try {
      await env.share({ files: [file], title });
      return 'shared';
    } catch (e) {
      if (errorName(e) === 'AbortError') return 'cancelled';
    }
  }
  env.download(file);
  return 'downloaded';
}
