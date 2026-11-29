import type { Plan } from '@/entities/user';

/** Só quem é Free vê anúncios; o Pro é sem anúncios (modelo híbrido, CHG-005). */
export function showsAds(plan: Plan): boolean {
  return plan === 'free';
}

export type Slotted<T> = { kind: 'item'; item: T; key: string } | { kind: 'ad'; key: string };

/**
 * Intercala anúncios numa lista: o primeiro depois de `firstAt` itens e depois a cada `every`.
 * Nunca termina a lista com anúncio e nunca põe anúncio numa lista curta demais.
 */
export function withAdSlots<T>(
  items: readonly T[],
  keyOf: (item: T) => string,
  opts: { every: number; firstAt: number; enabled: boolean },
): Slotted<T>[] {
  const out: Slotted<T>[] = [];
  items.forEach((item, i) => {
    out.push({ kind: 'item', item, key: keyOf(item) });
    const position = i + 1;
    const isAdSpot = position >= opts.firstAt && (position - opts.firstAt) % opts.every === 0;
    if (opts.enabled && isAdSpot && position < items.length) out.push({ kind: 'ad', key: `ad-${position}` });
  });
  return out;
}
