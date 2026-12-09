import type { Plan } from '@/entities/user';

/** map = Pro vê o mapa; locked = Free vê o convite para o Pro no lugar dele (@receita). */
export type MyMapAccess = 'map' | 'locked';

/** D-19: o mapa dos meus pontos é benefício do Pro. */
export function myMapAccess(plan: Plan): MyMapAccess {
  return plan === 'pro' ? 'map' : 'locked';
}

/** Só busca os pontos quando o mapa vai aparecer (o Free não chama a RPC). */
export function shouldLoadPoints(plan: Plan, signedIn: boolean): boolean {
  return signedIn && myMapAccess(plan) === 'map';
}
