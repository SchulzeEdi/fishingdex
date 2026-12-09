/** Uma captura registrada por um usuário (D-2: espécie escolhida manualmente). */
export interface Catch {
  id: string;
  userId: string;
  speciesId: string;
  /** Tamanho em cm — obrigatório para valer no ranking (D-6). */
  sizeCm: number;
  weightKg?: number;
  /** ISO 8601. */
  caughtAt: string;
  /** Local privado não expõe localização aos outros. */
  isPrivate: boolean;
  /** Foto da captura — obrigatória para o ranking (comprovação, D-6). */
  photoUrl?: string | null;
  /** Setup: isca usada. */
  bait?: string;
  /** Nome do local (nunca exibido se privado). */
  place?: string;
  /** Pesqueiro marcado (ranking do local). O servidor tira de captura com local privado. */
  fisheryId?: string;
  /**
   * Ponto da captura (T-28, opcional, "Usar minha localização"). Só o dono recebe: vai para o mapa
   * dos meus pontos e nunca sai nas RPCs da comunidade nem no card de compartilhar.
   */
  lat?: number;
  lng?: number;
  /** Equipamento (T-28, opcional): vara, molinete/carretilha e linha. Só o dono vê. */
  rod?: string;
  reel?: string;
  line?: string;
}

/** Plano do autor para o selo Pro (T-22); o mesmo 'free' | 'pro' de `entities/user`. */
export type AuthorPlan = 'free' | 'pro';

/**
 * Plano do autor vindo das RPCs (`user_plan`). Qualquer coisa que não seja 'pro' é Free,
 * inclusive a coluna ausente (servidor ainda sem a migration do T-12): sem selo, sem quebrar.
 */
export function toAuthorPlan(value: unknown): AuthorPlan {
  return value === 'pro' ? 'pro' : 'free';
}

/** Captura de outro pescador como aparece no feed/ranking. */
export interface CommunityCatch extends Catch {
  authorName: string;
  authorCountry: string;
  authorPlan: AuthorPlan;
  likes: number;
}
